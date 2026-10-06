"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { OrderError } from "@/lib/order";
import { getDb } from "@/server/db";
import { createOrder } from "@/server/orders";
import { requireCustomer } from "@/server/session";

export type OrderActionError = { ok: false; error: OrderError; message: string; field?: string };

/** On success this redirects to the new order, so it only ever returns an error. */
export async function createOrderAction(input: unknown): Promise<OrderActionError> {
  const user = await requireCustomer("/pesan");
  const result = await createOrder(await getDb(), user, input);
  if (!result.ok) return result;

  revalidatePath("/pesanan");
  redirect(`/pesanan/${result.code}`);
}
