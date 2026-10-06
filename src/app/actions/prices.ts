"use server";

import { revalidatePath } from "next/cache";
import type { Prices } from "@/lib/pricing";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { updatePrices } from "@/server/settings";

export type PricesFormState = {
  message?: string;
  field?: keyof Prices;
  saved?: number;
  /** What was typed, so a rejected form keeps its values. */
  values?: Record<keyof Prices, string>;
};

const FIELDS: (keyof Prices)[] = ["washPerKg", "ironPerKg", "washIronPerKg", "deliveryStarter", "deliveryPerKm"];

/** "10.000", "Rp 10.000" and "10000" all mean ten thousand. A comma is kept so "10,5" is rejected as a fraction. */
function parseRupiah(text: string): number {
  const cleaned = text.replace(/rp/gi, "").replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  return cleaned === "" ? NaN : Number(cleaned);
}

export async function savePricesAction(prev: PricesFormState, formData: FormData): Promise<PricesFormState> {
  const user = await requireStaff("/internal/harga", ["admin"]);

  const typed = Object.fromEntries(FIELDS.map((field) => [field, String(formData.get(field) ?? "")])) as Record<keyof Prices, string>;
  const input = Object.fromEntries(FIELDS.map((field) => [field, parseRupiah(typed[field])]));

  const result = await updatePrices(await getDb(), user, input);
  if (!result.ok) return { ...prev, message: result.message, field: result.field, values: typed };

  revalidatePath("/internal/harga");
  revalidatePath("/pesan");
  return { saved: (prev.saved ?? 0) + 1 };
}
