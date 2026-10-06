import type { Db } from "mongodb";
import { DEFAULT_PRICES, type Prices } from "@/lib/pricing";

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
