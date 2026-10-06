import { MongoServerError, ObjectId, type Db } from "mongodb";
import { STAFF_ROLES, type Role } from "@/lib/roles";
import { staffInputSchema } from "@/lib/staff";
import type { SessionUser, UserDoc } from "./auth";
import { hashPassword } from "./password";

export type StaffMember = {
  id: string;
  name: string;
  phone: string;
  role: Role;
  active: boolean;
  createdAt: Date;
};

export type StaffAccountError = "forbidden" | "validation" | "phone_taken" | "not_found" | "self";
export type StaffAccountResult =
  | { ok: true }
  | { ok: false; error: StaffAccountError; message: string; field?: "name" | "phone" | "role" | "password" };

const FORBIDDEN: StaffAccountResult = { ok: false, error: "forbidden", message: "Hanya admin yang boleh mengelola staf." };

function users(db: Db) {
  return db.collection<UserDoc>("users");
}

/** Admin only. The admin chooses the first password and passes it on to the person. */
export async function createStaff(db: Db, actor: SessionUser, input: unknown): Promise<StaffAccountResult> {
  if (actor.role !== "admin") return FORBIDDEN;

  const parsed = staffInputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "validation", message: issue.message, field: issue.path[0] as "name" | "phone" | "role" | "password" };
  }

  const { name, phone, role, password } = parsed.data;
  try {
    await users(db).insertOne({
      _id: new ObjectId(),
      name,
      phone,
      passwordHash: await hashPassword(password),
      role,
      addresses: [],
      active: true,
      createdAt: new Date(),
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, error: "phone_taken", message: "Nomor ini sudah terdaftar", field: "phone" };
    }
    throw error;
  }
  return { ok: true };
}

/** Admin only. A deactivated person can't sign in, and their open sessions are ended. */
export async function setStaffActive(db: Db, actor: SessionUser, userId: string, active: boolean): Promise<StaffAccountResult> {
  if (actor.role !== "admin") return FORBIDDEN;
  if (!active && userId === actor.id) {
    return { ok: false, error: "self", message: "Kamu tidak bisa menonaktifkan akunmu sendiri." };
  }
  const notFound: StaffAccountResult = { ok: false, error: "not_found", message: "Akun staf tidak ditemukan." };
  if (!ObjectId.isValid(userId)) return notFound;

  const _id = new ObjectId(userId);
  const result = await users(db).updateOne({ _id, role: { $in: STAFF_ROLES } }, { $set: { active } });
  if (result.matchedCount === 0) return notFound;

  if (!active) await db.collection("sessions").deleteMany({ userId: _id });
  return { ok: true };
}

export async function listStaff(db: Db, actor: SessionUser): Promise<StaffMember[]> {
  if (actor.role !== "admin") return [];
  const docs = await users(db)
    .find({ role: { $in: STAFF_ROLES } })
    .sort({ name: 1 })
    .toArray();
  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    name: doc.name,
    phone: doc.phone,
    role: doc.role,
    active: doc.active !== false,
    createdAt: doc.createdAt,
  }));
}
