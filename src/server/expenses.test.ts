import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import type { SessionUser } from "./auth";
import { createExpense, listExpenses, updateExpense, voidExpense, type ExpenseDoc } from "./expenses";
import { createTestUser, resetTestDb } from "./test-utils";

let db: Db;
let admin: SessionUser;

const NOW = new Date("2026-10-07T03:00:00Z"); // 7 Oct in Jakarta

function entry(overrides: Record<string, unknown> = {}) {
  return { date: "2026-10-07", category: "deterjen", note: "Pewangi 5 liter", amount: 85000, ...overrides };
}

async function stored(id: string): Promise<ExpenseDoc> {
  const { ObjectId } = await import("mongodb");
  return (await db.collection<ExpenseDoc>("expenses").findOne({ _id: new ObjectId(id) }))!;
}

async function add(overrides: Record<string, unknown> = {}): Promise<string> {
  const result = await createExpense(db, admin, entry(overrides), NOW);
  if (!result.ok) throw new Error("setup failed: " + result.message);
  return result.id;
}

beforeEach(async () => {
  db = await resetTestDb();
  admin = await createTestUser(db, "admin", "081200000120");
});

describe("recording an expense [admin-dashboard-expenses/AC-2]", () => {
  it("saves it with who recorded it and when", async () => {
    const id = await add();

    expect(await stored(id)).toMatchObject({
      date: "2026-10-07",
      category: "deterjen",
      note: "Pewangi 5 liter",
      amount: 85000,
      recordedBy: admin.id,
      createdAt: NOW,
    });
    expect(await stored(id)).not.toHaveProperty("voidedAt");
  });

  const bad: [string, Record<string, unknown>, string][] = [
    ["an unknown category", { category: "makan siang" }, "category"],
    ["a zero amount", { amount: 0 }, "amount"],
    ["a negative amount", { amount: -5000 }, "amount"],
    ["a fractional amount", { amount: 1500.5 }, "amount"],
    ["an amount that is text", { amount: "85000" }, "amount"],
    ["an amount over the limit", { amount: 100_000_001 }, "amount"],
    ["a note that is too long", { note: "x".repeat(201) }, "note"],
    ["a malformed date", { date: "07/10/2026" }, "date"],
    ["a date that does not exist", { date: "2026-02-30" }, "date"],
    ["a date in the future", { date: "2026-10-08" }, "date"],
  ];

  it.each(bad)("refuses %s and saves nothing", async (_label, overrides, field) => {
    const result = await createExpense(db, admin, entry(overrides), NOW);

    expect(result).toMatchObject({ ok: false, error: "validation", field });
    expect(await db.collection("expenses").countDocuments()).toBe(0);
  });

  it("accepts the boundaries, an empty note, and today in Jakarta even when UTC is still yesterday", async () => {
    expect((await createExpense(db, admin, entry({ amount: 1, note: "" }), NOW)).ok).toBe(true);
    expect((await createExpense(db, admin, entry({ amount: 100_000_000, note: "x".repeat(200) }), NOW)).ok).toBe(true);

    const lateEvening = new Date("2026-10-07T18:00:00Z"); // 8 Oct 01:00 in Jakarta
    expect((await createExpense(db, admin, entry({ date: "2026-10-08" }), lateEvening)).ok).toBe(true);
  });

  it("refuses nonsense input without throwing", async () => {
    expect(await createExpense(db, admin, null, NOW)).toMatchObject({ ok: false });
    expect(await createExpense(db, admin, { amount: 5000 }, NOW)).toMatchObject({ ok: false });
  });
});

describe("changing and voiding [admin-dashboard-expenses/AC-3]", () => {
  it("changes a live expense, with the same checks", async () => {
    const id = await add();
    const later = new Date("2026-10-07T05:00:00Z");

    expect(await updateExpense(db, admin, id, entry({ amount: 90000, category: "plastik" }), later)).toEqual({ ok: true, id });
    expect(await stored(id)).toMatchObject({ amount: 90000, category: "plastik", updatedAt: later, recordedBy: admin.id });

    expect(await updateExpense(db, admin, id, entry({ amount: 0 }), later)).toMatchObject({ ok: false, error: "validation" });
    expect((await stored(id)).amount).toBe(90000);
  });

  it("voids an expense: gone from lists and totals, still stored with who and when", async () => {
    const keep = await add({ amount: 10000 });
    const gone = await add({ amount: 25000 });
    const at = new Date("2026-10-07T06:00:00Z");

    expect(await voidExpense(db, admin, gone, at)).toEqual({ ok: true, id: gone });

    expect(await stored(gone)).toMatchObject({ voidedAt: at, voidedBy: admin.id, amount: 25000 });
    const list = await listExpenses(db, admin, { from: "2026-10-01", to: "2026-10-31" });
    expect(list).toMatchObject({ ok: true, total: 10000 });
    expect(list.ok && list.items.map((item) => item.id)).toEqual([keep]);
  });

  it("will not change or void a voided expense again, or an unknown one", async () => {
    const id = await add();
    await voidExpense(db, admin, id, NOW);

    expect(await updateExpense(db, admin, id, entry({ amount: 1 }), NOW)).toMatchObject({ ok: false, error: "voided" });
    expect(await voidExpense(db, admin, id, NOW)).toMatchObject({ ok: false, error: "voided" });
    expect((await stored(id)).amount).toBe(85000);

    expect(await updateExpense(db, admin, "64b7f0f0f0f0f0f0f0f0f0f0", entry(), NOW)).toMatchObject({ ok: false, error: "not_found" });
    expect(await voidExpense(db, admin, "bukan-id", NOW)).toMatchObject({ ok: false, error: "not_found" });
  });

  it("lets only one of two simultaneous voids through", async () => {
    const id = await add();
    const results = await Promise.all([voidExpense(db, admin, id, NOW), voidExpense(db, admin, id, NOW)]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ error: "voided" });
  });
});

describe("only admins [admin-dashboard-expenses/AC-4]", () => {
  it("refuses employees, drivers and customers for every expense service", async () => {
    const id = await add();

    for (const [index, role] of (["employee", "driver", "customer"] as const).entries()) {
      const user = await createTestUser(db, role, `08120000013${index}`);
      expect(await createExpense(db, user, entry(), NOW)).toMatchObject({ ok: false, error: "forbidden" });
      expect(await updateExpense(db, user, id, entry({ amount: 1 }), NOW)).toMatchObject({ ok: false, error: "forbidden" });
      expect(await voidExpense(db, user, id, NOW)).toMatchObject({ ok: false, error: "forbidden" });
      expect(await listExpenses(db, user, { from: "2026-10-01", to: "2026-10-31" })).toMatchObject({ ok: false, error: "forbidden" });
    }

    expect(await db.collection("expenses").countDocuments()).toBe(1);
    expect((await stored(id)).amount).toBe(85000);
  });
});

describe("the monthly list [admin-dashboard-expenses/AC-11]", () => {
  it("shows the month newest first, with the total and a subtotal per category, largest first", async () => {
    await add({ date: "2026-10-02", category: "deterjen", amount: 50000 });
    await add({ date: "2026-10-05", category: "bensin", amount: 30000 });
    await add({ date: "2026-10-07", category: "deterjen", amount: 20000 });
    await add({ date: "2026-10-07", category: "gaji", amount: 100000 });
    await add({ date: "2026-09-30", category: "gaji", amount: 999999 }); // another month
    const voidMe = await add({ date: "2026-10-06", category: "plastik", amount: 7777 });
    await voidExpense(db, admin, voidMe, NOW);

    const list = await listExpenses(db, admin, { from: "2026-10-01", to: "2026-10-31" });
    if (!list.ok) throw new Error("expected ok");

    expect(list.total).toBe(200000);
    expect(list.items.map((item) => [item.date, item.amount])).toEqual([
      ["2026-10-07", 100000],
      ["2026-10-07", 20000],
      ["2026-10-05", 30000],
      ["2026-10-02", 50000],
    ]);
    expect(list.byCategory).toEqual([
      { category: "gaji", total: 100000 },
      { category: "deterjen", total: 70000 },
      { category: "bensin", total: 30000 },
    ]);
  });

  it("includes both edge days of the range and is empty for a quiet month", async () => {
    await add({ date: "2026-09-01", amount: 1000 });
    await add({ date: "2026-09-30", amount: 2000 });
    await add({ date: "2026-10-01", amount: 4000 }); // the next month, not counted

    expect(await listExpenses(db, admin, { from: "2026-09-01", to: "2026-09-30" })).toMatchObject({ ok: true, total: 3000 });
    expect(await listExpenses(db, admin, { from: "2026-08-01", to: "2026-08-31" })).toEqual({
      ok: true,
      items: [],
      total: 0,
      byCategory: [],
    });
  });
});
