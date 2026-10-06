"use server";

import { revalidatePath } from "next/cache";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/status";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { advanceOrder, markPaid, weighOrder, type StaffResult } from "@/server/staff-orders";

export type ActionState = { message?: string; done?: number };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function refresh(code: string) {
  revalidatePath("/internal");
  revalidatePath("/internal/pesanan");
  revalidatePath(`/internal/pesanan/${code}`);
  revalidatePath("/pesanan");
  revalidatePath(`/pesanan/${code}`);
}

function toState(result: StaffResult, prev: ActionState, code: string): ActionState {
  if (!result.ok) return { ...prev, message: result.message };
  refresh(code);
  return { done: (prev.done ?? 0) + 1 };
}

export async function advanceAction(prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = text(formData, "code");
  const user = await requireStaff(`/internal/pesanan/${code}`);
  const to = text(formData, "to") as OrderStatus;
  if (!ORDER_STATUSES.includes(to)) return { ...prev, message: "Status tujuan tidak dikenal." };
  return toState(await advanceOrder(await getDb(), user, code, to), prev, code);
}

export async function weighAction(prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = text(formData, "code");
  const user = await requireStaff(`/internal/pesanan/${code}`);
  const raw = text(formData, "weight").trim().replace(",", ".");
  const weight = raw === "" ? NaN : Number(raw);
  return toState(await weighOrder(await getDb(), user, code, weight), prev, code);
}

export async function markPaidAction(prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = text(formData, "code");
  const user = await requireStaff(`/internal/pesanan/${code}`);
  return toState(await markPaid(await getDb(), user, code), prev, code);
}
