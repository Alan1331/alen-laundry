import { MongoClient, type Db } from "mongodb";

declare global {
  var _mongoClient: Promise<MongoClient> | undefined;
  var _mongoIndexes: Promise<void> | undefined;
}

function getClient(): Promise<MongoClient> {
  // Cached on globalThis so dev hot reloads don't open a new connection each time.
  if (!globalThis._mongoClient) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI belum diatur di .env");
    globalThis._mongoClient = new MongoClient(uri).connect();
  }
  return globalThis._mongoClient;
}

async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("users").createIndex({ phone: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("orders").createIndex({ code: 1 }, { unique: true }),
    db.collection("orders").createIndex({ "customer.userId": 1, createdAt: -1 }),
    db.collection("orders").createIndex({ status: 1, createdAt: 1 }),
    db.collection("expenses").createIndex({ date: -1 }),
    // A paper nota can be recorded once. Orders without a nota number are not affected.
    db.collection("orders").createIndex({ notaRef: 1 }, { unique: true, partialFilterExpression: { notaRef: { $type: "string" } } }),
  ]);
}

export async function getDb(): Promise<Db> {
  const name = process.env.MONGODB_DB;
  if (!name) throw new Error("MONGODB_DB belum diatur di .env");
  const db = (await getClient()).db(name);
  globalThis._mongoIndexes ??= ensureIndexes(db);
  await globalThis._mongoIndexes;
  return db;
}
