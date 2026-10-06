"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseRupiah } from "@/lib/format";
import { getDb } from "@/server/db";
import { createOfflineOrder } from "@/server/offline-orders";
import { requireStaff } from "@/server/session";

export type OfflineFormState = {
  message?: string;
  field?: string;
  /** Kept so a rejected form shows what was typed. */
  values?: Record<string, string | boolean>;
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** On success this redirects to the new order, so it only ever returns an error. */
export async function createOfflineOrderAction(_prev: OfflineFormState, formData: FormData): Promise<OfflineFormState> {
  const user = await requireStaff("/internal/nota-offline", ["employee"]);

  const values = {
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    service: text(formData, "service"),
    weight: text(formData, "weight"),
    notes: text(formData, "notes"),
    paperTotal: text(formData, "paperTotal"),
    notaRef: text(formData, "notaRef"),
    notaDate: text(formData, "notaDate"),
    paid: formData.get("paid") === "on",
  };

  const rawWeight = values.weight.trim().replace(",", ".");
  const result = await createOfflineOrder(await getDb(), user, {
    name: values.name,
    phone: values.phone,
    service: values.service,
    weightKg: rawWeight === "" ? NaN : Number(rawWeight),
    notes: values.notes,
    paperTotal: values.paperTotal.trim() === "" ? null : parseRupiah(values.paperTotal),
    notaRef: values.notaRef,
    notaDate: values.notaDate,
    paid: values.paid,
  });
  if (!result.ok) {
    // The form uses its own field names for two of these.
    const field = result.field === "weightKg" ? "weight" : result.field;
    return { message: result.message, field, values };
  }

  revalidatePath("/internal");
  revalidatePath("/internal/pesanan");
  redirect(`/internal/pesanan/${result.code}`);
}
