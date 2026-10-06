"use server";

import { revalidatePath } from "next/cache";
import { addAddress, deleteAddress } from "@/server/addresses";
import { getDb } from "@/server/db";
import { requireCustomer } from "@/server/session";

export type AddressFormState = {
  message?: string;
  field?: "label" | "detail";
  /** Bumped on every successful save so the form knows to clear itself. */
  saved?: number;
  values?: { label?: string; detail?: string };
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function addAddressAction(prev: AddressFormState, formData: FormData): Promise<AddressFormState> {
  const user = await requireCustomer("/profil");
  const label = text(formData, "label");
  const detail = text(formData, "detail");

  const result = await addAddress(await getDb(), user.id, { label, detail });
  if (!result.ok) return { ...prev, message: result.message, field: result.field, values: { label, detail } };

  revalidatePath("/profil");
  return { saved: (prev.saved ?? 0) + 1 };
}

export async function deleteAddressAction(formData: FormData): Promise<void> {
  const user = await requireCustomer("/profil");
  await deleteAddress(await getDb(), user.id, text(formData, "id"));
  revalidatePath("/profil");
}
