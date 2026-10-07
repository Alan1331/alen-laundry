import { z } from "zod";
import { FREE_RADIUS_M, MAX_RADIUS_M } from "./geo";

export const SERVICES = ["cuci", "setrika", "cuci_setrika"] as const;
export type Service = (typeof SERVICES)[number];

export const SERVICE_LABELS: Record<Service, string> = {
  cuci: "Cuci",
  setrika: "Setrika",
  cuci_setrika: "Cuci & Setrika",
};

export type Prices = {
  washPerKg: number;
  ironPerKg: number;
  washIronPerKg: number;
  deliveryStarter: number;
  deliveryPerKm: number;
};

export const DEFAULT_PRICES: Prices = {
  washPerKg: 5000,
  ironPerKg: 5000,
  washIronPerKg: 7000,
  deliveryStarter: 10000,
  deliveryPerKm: 3000,
};

export const MIN_WEIGHT_KG = 2;
export const MAX_WEIGHT_KG = 50;
/** What the plus and minus buttons move the weight by. Typed weights are not limited to this step. */
export const WEIGHT_STEP_KG = 0.5;
/** An estimate can be typed to 10 g. */
export const MAX_WEIGHT_DECIMALS = 2;

/** True when a weight has at most 2 decimals (10 g). Tolerates floating-point leftovers. */
export function hasAllowedDecimals(kg: number): boolean {
  const scaled = kg * 10 ** MAX_WEIGHT_DECIMALS;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

export const DECIMALS_MESSAGE = `Berat paling banyak ${MAX_WEIGHT_DECIMALS} angka di belakang koma, misalnya 2,35`;

export const weightSchema = z
  .number({ error: "Isi berat cucian" })
  .min(MIN_WEIGHT_KG, `Berat minimal ${MIN_WEIGHT_KG} kg`)
  .max(MAX_WEIGHT_KG, `Berat maksimal ${MAX_WEIGHT_KG} kg`)
  .refine(hasAllowedDecimals, DECIMALS_MESSAGE);

export function pricePerKg(service: Service, prices: Prices): number {
  switch (service) {
    case "cuci":
      return prices.washPerKg;
    case "setrika":
      return prices.ironPerKg;
    case "cuci_setrika":
      return prices.washIronPerKg;
  }
}

export type Quote =
  | { zone: "out" }
  | {
      zone: "free" | "paid";
      pricePerKg: number;
      subtotal: number;
      deliveryFee: number;
      total: number;
    };

/**
 * Up to 5 km is free. Beyond that, one fee per order: starter + per-km for each
 * started km past 5 km. Beyond 10 km the order is refused.
 */
export function quote(
  input: { service: Service; weightKg: number; distanceM: number },
  prices: Prices,
): Quote {
  const { service, weightKg, distanceM } = input;
  if (distanceM > MAX_RADIUS_M) return { zone: "out" };

  const perKg = pricePerKg(service, prices);
  const subtotal = Math.round(weightKg * perKg);

  if (distanceM <= FREE_RADIUS_M) {
    return { zone: "free", pricePerKg: perKg, subtotal, deliveryFee: 0, total: subtotal };
  }
  const extraKm = Math.ceil((distanceM - FREE_RADIUS_M) / 1000);
  const deliveryFee = prices.deliveryStarter + prices.deliveryPerKm * extraKm;
  return { zone: "paid", pricePerKg: perKg, subtotal, deliveryFee, total: subtotal + deliveryFee };
}
