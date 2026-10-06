import type { Db } from "mongodb";
import { DEFAULT_PRICES, type Prices } from "@/lib/pricing";
import { pricesSchema } from "@/lib/staff";
import type { SessionUser } from "./auth";

type PricesDoc = Prices & { _id: "prices"; updatedAt: Date };

/** Admin-set prices, falling back to defaults for anything not stored yet. */
export async function getPrices(db: Db): Promise<Prices> {
  const doc = await db.collection<PricesDoc>("settings").findOne({ _id: "prices" });
  return {
    washPerKg: doc?.washPerKg ?? DEFAULT_PRICES.washPerKg,
    ironPerKg: doc?.ironPerKg ?? DEFAULT_PRICES.ironPerKg,
    washIronPerKg: doc?.washIronPerKg ?? DEFAULT_PRICES.washIronPerKg,
    deliveryStarter: doc?.deliveryStarter ?? DEFAULT_PRICES.deliveryStarter,
    deliveryPerKm: doc?.deliveryPerKm ?? DEFAULT_PRICES.deliveryPerKm,
  };
}

/** Stores the defaults if no prices exist yet; never overwrites. Returns true if it stored them. */
export async function seedPrices(db: Db): Promise<boolean> {
  const result = await db
    .collection<PricesDoc>("settings")
    .updateOne({ _id: "prices" }, { $setOnInsert: { ...DEFAULT_PRICES, updatedAt: new Date() } }, { upsert: true });
  return result.upsertedCount === 1;
}

export type UpdatePricesResult =
  | { ok: true; prices: Prices }
  | { ok: false; error: "forbidden" | "validation"; message: string; field?: keyof Prices };

/** Admin only. Applies to new orders; existing orders keep the prices they were made with. */
export async function updatePrices(db: Db, actor: SessionUser, input: unknown): Promise<UpdatePricesResult> {
  if (actor.role !== "admin") {
    return { ok: false, error: "forbidden", message: "Hanya admin yang boleh mengubah harga." };
  }

  const parsed = pricesSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "validation", message: issue.message, field: issue.path[0] as keyof Prices };
  }

  await db
    .collection<PricesDoc & { updatedBy?: string }>("settings")
    .updateOne({ _id: "prices" }, { $set: { ...parsed.data, updatedAt: new Date(), updatedBy: actor.id } }, { upsert: true });
  return { ok: true, prices: parsed.data };
}
