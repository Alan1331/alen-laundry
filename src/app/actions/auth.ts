"use server";

import { redirect } from "next/navigation";
import { homePathFor, safeNextPath } from "@/lib/roles";
import { loginWithPassword, registerCustomer } from "@/server/auth";
import { getDb } from "@/server/db";
import { clearSession, setSessionCookie } from "@/server/session";

export type AuthFormState = {
  message?: string;
  field?: "name" | "phone" | "password";
  /** Sent back so the form keeps what the person typed. Never the password. */
  values?: { name?: string; phone?: string };
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const name = text(formData, "name");
  const phone = text(formData, "phone");

  const result = await registerCustomer(await getDb(), { name, phone, password: text(formData, "password") });
  if (!result.ok) return { message: result.message, field: result.field, values: { name, phone } };

  await setSessionCookie(result.token);
  redirect("/pesan");
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const phone = text(formData, "phone");

  const result = await loginWithPassword(await getDb(), { phone, password: text(formData, "password") });
  if (!result.ok) return { message: result.message, values: { phone } };

  await setSessionCookie(result.token);
  redirect(safeNextPath(text(formData, "next")) ?? homePathFor(result.user.role));
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/");
}
