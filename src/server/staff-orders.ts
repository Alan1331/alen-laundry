import type { Db } from "mongodb";
import { isStaff } from "@/lib/roles";
import { finalWeightSchema } from "@/lib/staff";
import type { OrderStatus } from "@/lib/status";
import { WEIGH_STATUSES, canWeigh, findMove, mayDo } from "@/lib/workflow";
import type { SessionUser } from "./auth";
import type { OrderDoc } from "./orders";

export type StaffError =
  | "forbidden"
  | "not_found"
  | "invalid_move"
  | "not_weighed"
  | "already_moved"
  | "wrong_status"
  | "invalid_weight"
  | "already_paid"
  | "cancelled";

export type StaffResult = { ok: true } | { ok: false; error: StaffError; message: string };

const MESSAGES: Record<Exclude<StaffError, "invalid_weight">, string> = {
  forbidden: "Kamu tidak punya izin untuk tindakan ini.",
  not_found: "Pesanan tidak ditemukan.",
  invalid_move: "Status pesanan tidak bisa diubah ke sana.",
  not_weighed: "Timbang cucian dulu sebelum mulai dikerjakan.",
  already_moved: "Pesanan ini baru saja diubah orang lain. Muat ulang halaman.",
  wrong_status: "Cucian hanya bisa ditimbang saat antre atau sedang dikerjakan.",
  already_paid: "Pesanan ini sudah ditandai lunas.",
  cancelled: "Pesanan dibatalkan, tidak bisa ditandai lunas.",
};

function fail(error: Exclude<StaffError, "invalid_weight">): StaffResult {
  return { ok: false, error, message: MESSAGES[error] };
}

function orders(db: Db) {
  return db.collection<OrderDoc>("orders");
}

/** Moves an order one step. Drivers and employees may make only their own steps; the admin may make all. */
export async function advanceOrder(
  db: Db,
  actor: SessionUser,
  code: string,
  to: OrderStatus,
  now: Date = new Date(),
): Promise<StaffResult> {
  if (!isStaff(actor.role)) return fail("forbidden");

  const order = await orders(db).findOne({ code });
  if (!order) return fail("not_found");

  const move = findMove(order.status, to);
  if (!move) return fail("invalid_move");
  if (!mayDo(actor.role, move)) return fail("forbidden");
  if (move.to === "diproses" && order.finalWeightKg === null) return fail("not_weighed");

  // The expected current status is part of the filter, so only one of two simultaneous taps wins.
  const result = await orders(db).updateOne(
    { code, status: move.from, ...(move.to === "diproses" ? { finalWeightKg: { $ne: null } } : {}) },
    {
      $set: { status: move.to, updatedAt: now },
      $push: { statusHistory: { status: move.to, at: now, by: actor.id } },
    },
  );
  return result.modifiedCount === 1 ? { ok: true } : fail("already_moved");
}

/** Records the scale weight and recomputes the price from the order's own snapshot. The delivery fee stays as quoted. */
export async function weighOrder(
  db: Db,
  actor: SessionUser,
  code: string,
  weightKg: unknown,
  now: Date = new Date(),
): Promise<StaffResult> {
  if (!canWeigh(actor.role)) return fail("forbidden");

  const parsed = finalWeightSchema.safeParse(weightKg);
  if (!parsed.success) return { ok: false, error: "invalid_weight", message: parsed.error.issues[0].message };
  const weight = Math.round(parsed.data * 100) / 100;

  const order = await orders(db).findOne({ code });
  if (!order) return fail("not_found");
  if (!WEIGH_STATUSES.includes(order.status)) return fail("wrong_status");

  const subtotal = Math.round(weight * order.pricePerKg);
  const result = await orders(db).updateOne(
    { code, status: { $in: WEIGH_STATUSES } },
    {
      $set: {
        finalWeightKg: weight,
        subtotal,
        total: subtotal + order.deliveryFee,
        weighedBy: actor.id,
        weighedAt: now,
        updatedAt: now,
      },
    },
  );
  return result.modifiedCount === 1 ? { ok: true } : fail("already_moved");
}

/** Any staff member can record that the customer paid. Once only. */
export async function markPaid(db: Db, actor: SessionUser, code: string, now: Date = new Date()): Promise<StaffResult> {
  if (!isStaff(actor.role)) return fail("forbidden");

  const result = await orders(db).updateOne(
    { code, paid: false, status: { $ne: "dibatalkan" } },
    { $set: { paid: true, paidAt: now, paidBy: actor.id, updatedAt: now } },
  );
  if (result.modifiedCount === 1) return { ok: true };

  const order = await orders(db).findOne({ code }, { projection: { status: 1, paid: 1 } });
  if (!order) return fail("not_found");
  return fail(order.status === "dibatalkan" ? "cancelled" : "already_paid");
}

export type StaffOrderQuery = { statuses?: OrderStatus[]; limit?: number; oldestFirst?: boolean };

export async function listOrdersForStaff(db: Db, actor: SessionUser, query: StaffOrderQuery = {}): Promise<OrderDoc[]> {
  if (!isStaff(actor.role)) return [];
  const { statuses, limit = 100, oldestFirst = false } = query;
  return orders(db)
    .find(statuses ? { status: { $in: statuses } } : {})
    .sort({ createdAt: oldestFirst ? 1 : -1 })
    .limit(limit)
    .toArray();
}

export async function getOrderForStaff(db: Db, actor: SessionUser, code: string): Promise<OrderDoc | null> {
  if (!isStaff(actor.role)) return null;
  return orders(db).findOne({ code });
}
