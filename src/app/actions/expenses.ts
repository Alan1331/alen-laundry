"use server";

import { revalidatePath } from "next/cache";
import { parseRupiah } from "@/lib/format";
import { getDb } from "@/server/db";
import { createExpense, updateExpense, voidExpense } from "@/server/expenses";
import { requireStaff } from "@/server/session";

export type ExpenseFormState = {
  message?: string;
  field?: string;
  /** Bumped on each successful save so the form knows to clear itself. */
  saved?: number;
  values?: { date: string; category: string; amount: string; note: string };
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Creates a new expense, or changes one when the form carries an `id`. */
export async function saveExpenseAction(prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const user = await requireStaff("/internal/pengeluaran", ["admin"]);

  const values = { date: text(formData, "date"), category: text(formData, "category"), amount: text(formData, "amount"), note: text(formData, "note") };
  const input = { date: values.date, category: values.category, note: values.note, amount: parseRupiah(values.amount) };
  const id = text(formData, "id");

  const db = await getDb();
  const result = id ? await updateExpense(db, user, id, input) : await createExpense(db, user, input);
  if (!result.ok) return { ...prev, message: result.message, field: result.field, values };

  revalidatePath("/internal/pengeluaran");
  revalidatePath("/internal/dasbor");
  return { saved: (prev.saved ?? 0) + 1 };
}

export type VoidState = { message?: string };

export async function voidExpenseAction(_prev: VoidState, formData: FormData): Promise<VoidState> {
  const user = await requireStaff("/internal/pengeluaran", ["admin"]);
  const result = await voidExpense(await getDb(), user, text(formData, "id"));
  if (!result.ok) return { message: result.message };

  revalidatePath("/internal/pengeluaran");
  revalidatePath("/internal/dasbor");
  return {};
}
