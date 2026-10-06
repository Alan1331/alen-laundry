import { ObjectId, type Db } from "mongodb";
import { distanceMeters, LAUNDRY_LOCATION } from "@/lib/geo";
import { formatKm } from "@/lib/format";
import {
  MAX_ACCURACY_M,
  ORDER_MESSAGES,
  orderInputSchema,
  type OrderError,
  type OrderInput,
} from "@/lib/order";
import type { Service } from "@/lib/pricing";
import { quote } from "@/lib/pricing";
import type { OrderStatus } from "@/lib/status";
import { addAddress, listAddresses } from "./addresses";
import type { SessionUser } from "./auth";
import { getPrices } from "./settings";

export type OrderDoc = {
  _id: ObjectId;
  code: string;
  source: "online" | "offline";
  customer: { userId?: ObjectId; name: string; phone: string };
  service: Service;
  estimatedWeightKg: number;
  finalWeightKg: number | null;
  pricePerKg: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  distanceM: number;
  location?: { lat: number; lng: number; accuracyM: number };
  address: { label: string; detail: string };
  notes: string;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: Date; by: string }[];
  /** Offline orders only: the number written on the paper nota, and the total written on it. */
  notaRef?: string;
  paperTotal?: number;
  weighedBy?: string;
  weighedAt?: Date;
  paid: boolean;
  paidAt?: Date;
  paidBy?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateOrderResult =
  | { ok: true; code: string }
  | { ok: false; error: OrderError; message: string; field?: string };

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

/** "AL-261008-003": the date is the Jakarta calendar day, the number restarts each day. */
export async function nextOrderCode(db: Db, now: Date): Promise<string> {
  const day = new Date(now.getTime() + JAKARTA_OFFSET_MS).toISOString().slice(2, 10).replaceAll("-", "");
  const counter = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate({ _id: `order-${day}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  return `AL-${day}-${String(counter!.seq).padStart(3, "0")}`;
}

export async function createOrder(
  db: Db,
  user: SessionUser,
  rawInput: unknown,
  now: Date = new Date(),
): Promise<CreateOrderResult> {
  if (user.role !== "customer") {
    return { ok: false, error: "not_allowed", message: ORDER_MESSAGES.not_allowed };
  }

  const parsed = orderInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "validation", message: issue.message, field: String(issue.path[0] ?? "") };
  }
  const input = parsed.data;

  const { location } = input;
  if (!location) {
    return { ok: false, error: "location_required", message: ORDER_MESSAGES.location_required };
  }
  if (location.accuracyM > MAX_ACCURACY_M) {
    return {
      ok: false,
      error: "location_inaccurate",
      message: ORDER_MESSAGES.location_inaccurate(location.accuracyM),
    };
  }

  const distanceM = Math.round(distanceMeters(LAUNDRY_LOCATION, location));
  const price = quote({ service: input.service, weightKg: input.weightKg, distanceM }, await getPrices(db));
  if (price.zone === "out") {
    return { ok: false, error: "out_of_range", message: ORDER_MESSAGES.out_of_range(formatKm(distanceM)) };
  }

  const address = await resolveAddress(db, user, input.address);
  if (!address) {
    return { ok: false, error: "address_not_found", message: ORDER_MESSAGES.address_not_found };
  }

  const code = await nextOrderCode(db, now);
  await db.collection<OrderDoc>("orders").insertOne({
    _id: new ObjectId(),
    code,
    source: "online",
    customer: { userId: new ObjectId(user.id), name: user.name, phone: user.phone },
    service: input.service,
    estimatedWeightKg: input.weightKg,
    finalWeightKg: null,
    pricePerKg: price.pricePerKg,
    subtotal: price.subtotal,
    deliveryFee: price.deliveryFee,
    total: price.total,
    distanceM,
    location: { lat: location.lat, lng: location.lng, accuracyM: Math.round(location.accuracyM) },
    address: { label: address.label, detail: address.detail },
    notes: input.notes,
    status: "menunggu_jemput",
    statusHistory: [{ status: "menunggu_jemput", at: now, by: user.id }],
    paid: false,
    createdAt: now,
    updatedAt: now,
  });

  // Saving the address is a convenience; a full address book must not lose the order.
  if (address.saveToProfile) await addAddress(db, user.id, address);

  return { ok: true, code };
}

async function resolveAddress(
  db: Db,
  user: SessionUser,
  input: OrderInput["address"],
): Promise<{ label: string; detail: string; saveToProfile: boolean } | null> {
  if (input.kind === "saved") {
    const saved = (await listAddresses(db, user.id)).find((address) => address.id === input.savedId);
    return saved ? { label: saved.label, detail: saved.detail, saveToProfile: false } : null;
  }
  return { label: input.label.trim(), detail: input.detail.trim(), saveToProfile: input.save };
}

const ORDER_LIST_LIMIT = 50;

/** The customer's own orders, newest first. */
export async function listOrders(db: Db, userId: string): Promise<OrderDoc[]> {
  if (!ObjectId.isValid(userId)) return [];
  return db
    .collection<OrderDoc>("orders")
    .find({ "customer.userId": new ObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(ORDER_LIST_LIMIT)
    .toArray();
}

/** One of the customer's own orders, or null. Someone else's order looks the same as a missing one. */
export async function getOrder(db: Db, userId: string, code: string): Promise<OrderDoc | null> {
  if (!ObjectId.isValid(userId)) return null;
  return db.collection<OrderDoc>("orders").findOne({ code, "customer.userId": new ObjectId(userId) });
}

export type CancelResult = { ok: true } | { ok: false; error: "not_found" | "not_cancellable"; message: string };

/** A customer can cancel only while the order still waits for pickup. The status check is part of the update. */
export async function cancelOrder(db: Db, userId: string, code: string, now: Date = new Date()): Promise<CancelResult> {
  if (!ObjectId.isValid(userId)) return { ok: false, error: "not_found", message: "Pesanan tidak ditemukan." };

  const owner = new ObjectId(userId);
  const orders = db.collection<OrderDoc>("orders");
  const result = await orders.updateOne(
    { code, "customer.userId": owner, status: "menunggu_jemput" },
    {
      $set: { status: "dibatalkan", updatedAt: now },
      $push: { statusHistory: { status: "dibatalkan", at: now, by: userId } },
    },
  );
  if (result.modifiedCount === 1) return { ok: true };

  const exists = await orders.countDocuments({ code, "customer.userId": owner });
  return exists
    ? { ok: false, error: "not_cancellable", message: "Pesanan sudah diproses, jadi tidak bisa dibatalkan di sini. Hubungi kami lewat WhatsApp." }
    : { ok: false, error: "not_found", message: "Pesanan tidak ditemukan." };
}
