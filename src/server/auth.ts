import { createHash, randomBytes } from "node:crypto";
import { MongoServerError, ObjectId, type Db } from "mongodb";
import { z } from "zod";
import { normalizePhone } from "@/lib/phone";
import type { Role } from "@/lib/roles";
import { hashPassword, verifyPassword } from "./password";

export const SESSION_DAYS = 30;

export type Address = { id: string; label: string; detail: string };

export type UserDoc = {
  _id: ObjectId;
  name: string;
  phone: string;
  passwordHash: string;
  role: Role;
  addresses: Address[];
  /** Missing means active. Only staff accounts are ever switched off. */
  active?: boolean;
  createdAt: Date;
};

/** What the rest of the app is allowed to know about the signed-in user. */
export type SessionUser = {
  id: string;
  name: string;
  phone: string;
  role: Role;
};

type SessionDoc = { tokenHash: string; userId: ObjectId; expiresAt: Date };

export type AuthError = "validation" | "phone_taken" | "invalid_credentials" | "inactive";
export type AuthResult =
  | { ok: true; user: SessionUser; token: string }
  | { ok: false; error: AuthError; message: string; field?: "name" | "phone" | "password" };

export const MESSAGES = {
  phone_taken: "Nomor ini sudah terdaftar",
  invalid_credentials: "Nomor atau kata sandi salah",
  inactive: "Akun ini dinonaktifkan. Hubungi admin.",
} as const;

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 huruf").max(60, "Nama maksimal 60 huruf"),
  phone: z.string().transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) ctx.addIssue({ code: "custom", message: "Nomor WhatsApp tidak valid" });
    return phone ?? "";
  }),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(100, "Kata sandi terlalu panjang"),
});

function toSessionUser(user: UserDoc): SessionUser {
  return { id: user._id.toHexString(), name: user.name, phone: user.phone, role: user.role };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function createSession(db: Db, userId: ObjectId): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.collection<SessionDoc>("sessions").insertOne({ tokenHash: hashToken(token), userId, expiresAt });
  return token;
}

export async function registerCustomer(
  db: Db,
  input: { name: string; phone: string; password: string },
): Promise<AuthResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path[0] as "name" | "phone" | "password";
    return { ok: false, error: "validation", message: issue.message, field };
  }

  const { name, phone, password } = parsed.data;
  const user: UserDoc = {
    _id: new ObjectId(),
    name,
    phone,
    passwordHash: await hashPassword(password),
    role: "customer",
    addresses: [],
    createdAt: new Date(),
  };

  try {
    await db.collection<UserDoc>("users").insertOne(user);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, error: "phone_taken", message: MESSAGES.phone_taken, field: "phone" };
    }
    throw error;
  }

  return { ok: true, user: toSessionUser(user), token: await createSession(db, user._id) };
}

// Verified when the phone number is unknown, so a miss takes as long as a hit.
const DUMMY_HASH = hashPassword("tidak-dipakai");

export async function loginWithPassword(
  db: Db,
  input: { phone: string; password: string },
): Promise<AuthResult> {
  const invalid: AuthResult = {
    ok: false,
    error: "invalid_credentials",
    message: MESSAGES.invalid_credentials,
  };

  const phone = normalizePhone(input.phone);
  const user = phone ? await db.collection<UserDoc>("users").findOne({ phone }) : null;
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? (await DUMMY_HASH));
  if (!user || !passwordOk) return invalid;
  // Said only after the password is right, so it can't be used to find out who has an account.
  if (user.active === false) return { ok: false, error: "inactive", message: MESSAGES.inactive };

  return { ok: true, user: toSessionUser(user), token: await createSession(db, user._id) };
}

export async function getUserByToken(db: Db, token: string): Promise<SessionUser | null> {
  const session = await db
    .collection<SessionDoc>("sessions")
    .findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await db.collection<UserDoc>("users").findOne({ _id: session.userId });
  return user && user.active !== false ? toSessionUser(user) : null;
}

export async function destroySession(db: Db, token: string): Promise<void> {
  await db.collection<SessionDoc>("sessions").deleteOne({ tokenHash: hashToken(token) });
}

/** Creates the first admin only if none exists. Returns true when it created one. */
export async function seedAdmin(db: Db, input: { phone: string; password: string }): Promise<boolean> {
  const users = db.collection<UserDoc>("users");
  if (await users.findOne({ role: "admin" })) return false;

  const phone = normalizePhone(input.phone);
  if (!phone) throw new Error("ADMIN_PHONE bukan nomor HP Indonesia yang valid");
  if (input.password.length < 8) throw new Error("ADMIN_PASSWORD minimal 8 karakter");

  await users.insertOne({
    _id: new ObjectId(),
    name: "Admin Alen Laundry",
    phone,
    passwordHash: await hashPassword(input.password),
    role: "admin",
    addresses: [],
    createdAt: new Date(),
  });
  return true;
}
