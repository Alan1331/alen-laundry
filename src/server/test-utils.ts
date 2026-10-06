import type { Db } from "mongodb";
import { getDb } from "./db";

/** Empties every collection in the test database, keeping the indexes. */
export async function resetTestDb(): Promise<Db> {
  const db = await getDb();
  if (!db.databaseName.endsWith("_test")) throw new Error("Refusing to reset a non-test database");
  const collections = await db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
  return db;
}
