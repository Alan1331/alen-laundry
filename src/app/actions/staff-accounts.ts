"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { createStaff, setStaffActive } from "@/server/staff";

export type StaffFormState = {
  message?: string;
  field?: "name" | "phone" | "role" | "password";
  saved?: number;
  /** Kept when the form is rejected. The password is never sent back. */
  values?: { name?: string; phone?: string; role?: string };
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createStaffAction(prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const user = await requireStaff("/internal/staf", ["admin"]);
  const values = { name: text(formData, "name"), phone: text(formData, "phone"), role: text(formData, "role") };

  const result = await createStaff(await getDb(), user, { ...values, password: text(formData, "password") });
  if (!result.ok) return { ...prev, message: result.message, field: result.field, values };

  revalidatePath("/internal/staf");
  return { saved: (prev.saved ?? 0) + 1 };
}

export type ToggleState = { message?: string };

export async function setActiveAction(_prev: ToggleState, formData: FormData): Promise<ToggleState> {
  const user = await requireStaff("/internal/staf", ["admin"]);
  const result = await setStaffActive(await getDb(), user, text(formData, "id"), text(formData, "active") === "true");
  if (!result.ok) return { message: result.message };

  revalidatePath("/internal/staf");
  return {};
}
