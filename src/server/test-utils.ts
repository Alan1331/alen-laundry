import { ObjectId, type Db } from "mongodb";
import { normalizePhone } from "@/lib/phone";
import type { Role } from "@/lib/roles";
import type { SessionUser, UserDoc } from "./auth";
import { getDb } from "./db";
import { hashPassword } from "./password";

/** Empties every collection in the test database, keeping the indexes. */
export async function resetTestDb(): Promise<Db> {
  const db = await getDb();
  if (!db.databaseName.endsWith("_test")) throw new Error("Refusing to reset a non-test database");
  const collections = await db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
  return db;
}

/** Inserts a user of any role straight into the test database and returns it as a session user. */
export async function createTestUser(db: Db, role: Role, rawPhone: string, name = `Uji ${role}`): Promise<SessionUser> {
  const _id = new ObjectId();
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new Error(`Bad test phone: ${rawPhone}`);
  await db.collection<UserDoc>("users").insertOne({
    _id,
    name,
    phone,
    passwordHash: await hashPassword("rahasia123"),
    role,
    addresses: [],
    createdAt: new Date(),
  });
  return { id: _id.toHexString(), name, phone, role };
}
