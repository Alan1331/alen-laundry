import { MongoServerError, ObjectId, type Db } from "mongodb";
import { MAX_NOTA_AGE_DAYS, offlineInputSchema } from "@/lib/offline";
import { pricePerKg } from "@/lib/pricing";
import { canRecordOffline } from "@/lib/workflow";
import type { SessionUser, UserDoc } from "./auth";
import { nextOrderCode, type OrderDoc } from "./orders";
import { getPrices } from "./settings";

export type OfflineOrderError = "forbidden" | "validation" | "duplicate_nota";

export type OfflineOrderResult =
  | { ok: true; code: string }
  | { ok: false; error: OfflineOrderError; message: string; field?: string; existingCode?: string };

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The calendar day in Jakarta, as yyyy-mm-dd. */
function jakartaDay(date: Date): string {
  return new Date(date.getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 10);
}

function validationError(message: string, field: string): OfflineOrderResult {
  return { ok: false, error: "validation", message, field };
}

/**
 * When the order happened. No date means now. A date of today also means now, so the time is real.
 * An earlier date means midday in Jakarta on that day. Dates in the future, in the past beyond a year,
 * or that don't exist are refused.
 */
function orderDate(notaDate: string, now: Date): { ok: true; at: Date } | { ok: false; message: string } {
  if (notaDate === "") return { ok: true, at: now };

  const today = jakartaDay(now);
  const noon = new Date(`${notaDate}T05:00:00Z`);
  if (Number.isNaN(noon.getTime()) || jakartaDay(noon) !== notaDate) {
    return { ok: false, message: "Tanggal nota tidak valid" };
  }
  if (notaDate > today) return { ok: false, message: "Tanggal nota tidak boleh di masa depan" };
  if (notaDate === today) return { ok: true, at: now };

  const daysAgo = Math.round((new Date(`${today}T05:00:00Z`).getTime() - noon.getTime()) / DAY_MS);
  if (daysAgo > MAX_NOTA_AGE_DAYS) {
    return { ok: false, message: `Tanggal nota lebih dari ${MAX_NOTA_AGE_DAYS} hari yang lalu` };
  }
  return { ok: true, at: noon };
}

/**
 * Records a walk-in order from a paper nota. Employees and admins only.
 * The order starts in the queue, already weighed, priced from the current settings, with no delivery.
 */
export async function createOfflineOrder(
  db: Db,
  actor: SessionUser,
  rawInput: unknown,
  now: Date = new Date(),
): Promise<OfflineOrderResult> {
  if (!canRecordOffline(actor.role)) {
    return { ok: false, error: "forbidden", message: "Hanya karyawan dan admin yang boleh mencatat nota." };
  }

  const parsed = offlineInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return validationError(issue.message, String(issue.path[0] ?? ""));
  }
  const input = parsed.data;

  const when = orderDate(input.notaDate, now);
  if (!when.ok) return validationError(when.message, "notaDate");

  const orders = db.collection<OrderDoc>("orders");
  if (input.notaRef !== "") {
    const existing = await orders.findOne({ notaRef: input.notaRef }, { projection: { code: 1 } });
    if (existing) return duplicate(existing.code);
  }

  const price = pricePerKg(input.service, await getPrices(db));
  const subtotal = Math.round(input.weightKg * price);

  const customerAccount = input.phone
    ? await db.collection<UserDoc>("users").findOne({ phone: input.phone, role: "customer" }, { projection: { _id: 1 } })
    : null;

  const code = await nextOrderCode(db, when.at);
  try {
    await orders.insertOne({
      _id: new ObjectId(),
      code,
      source: "offline",
      customer: { ...(customerAccount ? { userId: customerAccount._id } : {}), name: input.name, phone: input.phone },
      service: input.service,
      estimatedWeightKg: input.weightKg,
      finalWeightKg: input.weightKg,
      pricePerKg: price,
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      distanceM: 0,
      address: { label: "Di toko", detail: "Pesanan langsung di toko" },
      notes: input.notes,
      status: "antre",
      statusHistory: [{ status: "antre", at: when.at, by: actor.id }],
      ...(input.notaRef !== "" ? { notaRef: input.notaRef } : {}),
      ...(input.paperTotal !== null ? { paperTotal: input.paperTotal } : {}),
      weighedBy: actor.id,
      weighedAt: when.at,
      paid: input.paid,
      ...(input.paid ? { paidAt: when.at, paidBy: actor.id } : {}),
      createdAt: when.at,
      updatedAt: when.at,
    });
  } catch (error) {
    // Two people saving the same nota at once: the unique index catches the loser.
    if (error instanceof MongoServerError && error.code === 11000 && input.notaRef !== "") {
      const winner = await orders.findOne({ notaRef: input.notaRef }, { projection: { code: 1 } });
      return duplicate(winner?.code);
    }
    throw error;
  }

  return { ok: true, code };
}

function duplicate(existingCode: string | undefined): OfflineOrderResult {
  return {
    ok: false,
    error: "duplicate_nota",
    field: "notaRef",
    existingCode,
    message: existingCode ? `Nota ini sudah tercatat sebagai ${existingCode}.` : "Nota ini sudah tercatat.",
  };
}
