import { randomUUID } from "node:crypto";
import { ObjectId, type Db } from "mongodb";
import { z } from "zod";
import type { Address, UserDoc } from "./auth";

export const MAX_ADDRESSES = 10;

export const addressSchema = z.object({
  label: z.string().trim().min(1, "Isi nama alamat, misalnya Rumah").max(40, "Nama alamat maksimal 40 huruf"),
  detail: z.string().trim().min(5, "Tulis alamat lengkap agar driver mudah menemukan").max(300, "Alamat maksimal 300 huruf"),
});

export type AddressInput = z.infer<typeof addressSchema>;

export type AddAddressResult =
  | { ok: true; address: Address }
  | { ok: false; message: string; field?: "label" | "detail" };

function toObjectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export async function listAddresses(db: Db, userId: string): Promise<Address[]> {
  const _id = toObjectId(userId);
  if (!_id) return [];
  const user = await db.collection<UserDoc>("users").findOne({ _id }, { projection: { addresses: 1 } });
  return user?.addresses ?? [];
}

/** Customers only. The cap is enforced in the update filter, so concurrent adds can't exceed it. */
export async function addAddress(db: Db, userId: string, input: AddressInput): Promise<AddAddressResult> {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue.message, field: issue.path[0] as "label" | "detail" };
  }

  const _id = toObjectId(userId);
  const address: Address = { id: randomUUID(), ...parsed.data };
  const result = _id
    ? await db
        .collection<UserDoc>("users")
        .updateOne(
          { _id, role: "customer", [`addresses.${MAX_ADDRESSES - 1}`]: { $exists: false } },
          { $push: { addresses: address } },
        )
    : null;

  if (!result || result.modifiedCount === 0) {
    return { ok: false, message: `Alamat tersimpan maksimal ${MAX_ADDRESSES}. Hapus yang tidak dipakai dulu.` };
  }
  return { ok: true, address };
}

/** Removes one of the customer's own addresses. Returns false if nothing was removed. */
export async function deleteAddress(db: Db, userId: string, addressId: string): Promise<boolean> {
  const _id = toObjectId(userId);
  if (!_id) return false;
  const result = await db
    .collection<UserDoc>("users")
    .updateOne({ _id, role: "customer" }, { $pull: { addresses: { id: addressId } } });
  return result.modifiedCount === 1;
}
