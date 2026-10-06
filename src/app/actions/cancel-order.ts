"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db";
import { cancelOrder } from "@/server/orders";
import { requireCustomer } from "@/server/session";

export type CancelState = { message?: string };

export async function cancelOrderAction(_prev: CancelState, formData: FormData): Promise<CancelState> {
  const code = String(formData.get("code") ?? "");
  const user = await requireCustomer(`/pesanan/${code}`);

  const result = await cancelOrder(await getDb(), user.id, code);
  revalidatePath("/pesanan");
  revalidatePath(`/pesanan/${code}`);
  return result.ok ? {} : { message: result.message };
}
