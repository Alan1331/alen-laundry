import { ObjectId, type Db } from "mongodb";
import { EXPENSE_CATEGORIES, expenseInputSchema, type ExpenseCategory } from "@/lib/expenses";
import { jakartaDay } from "@/lib/period";
import type { SessionUser } from "./auth";

export type ExpenseDoc = {
  _id: ObjectId;
  /** The Jakarta day the money was spent, "yyyy-mm-dd". */
  date: string;
  category: ExpenseCategory;
  note: string;
  amount: number;
  recordedBy: string;
  createdAt: Date;
  updatedAt?: Date;
  voidedAt?: Date;
  voidedBy?: string;
};

export type ExpenseError = "forbidden" | "validation" | "not_found" | "voided";
export type ExpenseResult =
  | { ok: true; id: string }
  | { ok: false; error: ExpenseError; message: string; field?: string };

const FORBIDDEN = { ok: false, error: "forbidden", message: "Hanya admin yang boleh mengelola pengeluaran." } as const;

function expenses(db: Db) {
  return db.collection<ExpenseDoc>("expenses");
}

function validate(raw: unknown, now: Date): { ok: true; value: { date: string; category: ExpenseCategory; note: string; amount: number } } | ExpenseResult {
  const parsed = expenseInputSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "validation", message: issue.message, field: String(issue.path[0] ?? "") };
  }
  if (parsed.data.date > jakartaDay(now)) {
    return { ok: false, error: "validation", message: "Tanggal pengeluaran tidak boleh di masa depan", field: "date" };
  }
  return { ok: true, value: parsed.data };
}

function toObjectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export async function createExpense(db: Db, actor: SessionUser, raw: unknown, now: Date = new Date()): Promise<ExpenseResult> {
  if (actor.role !== "admin") return FORBIDDEN;
  const checked = validate(raw, now);
  if (!("value" in checked)) return checked;

  const _id = new ObjectId();
  await expenses(db).insertOne({ _id, ...checked.value, recordedBy: actor.id, createdAt: now });
  return { ok: true, id: _id.toHexString() };
}

/** Changes a live expense. A voided one can no longer be changed. */
export async function updateExpense(
  db: Db,
  actor: SessionUser,
  id: string,
  raw: unknown,
  now: Date = new Date(),
): Promise<ExpenseResult> {
  if (actor.role !== "admin") return FORBIDDEN;
  const checked = validate(raw, now);
  if (!("value" in checked)) return checked;

  const _id = toObjectId(id);
  if (!_id) return notFound();
  const result = await expenses(db).updateOne(
    { _id, voidedAt: { $exists: false } },
    { $set: { ...checked.value, updatedAt: now } },
  );
  if (result.matchedCount === 1) return { ok: true, id };
  return (await expenses(db).countDocuments({ _id })) ? voided() : notFound();
}

/** Takes an expense out of lists and totals but keeps the row, with who did it and when. */
export async function voidExpense(db: Db, actor: SessionUser, id: string, now: Date = new Date()): Promise<ExpenseResult> {
  if (actor.role !== "admin") return FORBIDDEN;
  const _id = toObjectId(id);
  if (!_id) return notFound();

  const result = await expenses(db).updateOne(
    { _id, voidedAt: { $exists: false } },
    { $set: { voidedAt: now, voidedBy: actor.id } },
  );
  if (result.matchedCount === 1) return { ok: true, id };
  return (await expenses(db).countDocuments({ _id })) ? voided() : notFound();
}

function notFound(): ExpenseResult {
  return { ok: false, error: "not_found", message: "Catatan pengeluaran tidak ditemukan." };
}

function voided(): ExpenseResult {
  return { ok: false, error: "voided", message: "Catatan ini sudah dibatalkan dan tidak bisa diubah." };
}

export type ExpenseItem = {
  id: string;
  date: string;
  category: ExpenseCategory;
  note: string;
  amount: number;
};

export type ExpenseList =
  | { ok: true; items: ExpenseItem[]; total: number; byCategory: { category: ExpenseCategory; total: number }[] }
  | { ok: false; error: "forbidden"; message: string };

/** Live expenses between two Jakarta days (both included), newest first, with totals. */
export async function listExpenses(db: Db, actor: SessionUser, range: { from: string; to: string }): Promise<ExpenseList> {
  if (actor.role !== "admin") return FORBIDDEN;

  const docs = await expenses(db)
    .find({ date: { $gte: range.from, $lte: range.to }, voidedAt: { $exists: false } })
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .toArray();

  const totals = new Map<ExpenseCategory, number>();
  let total = 0;
  for (const doc of docs) {
    total += doc.amount;
    totals.set(doc.category, (totals.get(doc.category) ?? 0) + doc.amount);
  }

  return {
    ok: true,
    items: docs.map((doc) => ({ id: doc._id.toHexString(), date: doc.date, category: doc.category, note: doc.note, amount: doc.amount })),
    total,
    byCategory: EXPENSE_CATEGORIES.filter((category) => totals.has(category))
      .map((category) => ({ category, total: totals.get(category)! }))
      .sort((a, b) => b.total - a.total),
  };
}
