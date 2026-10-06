"use server";

import { revalidatePath } from "next/cache";
import { parseRupiah } from "@/lib/format";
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
