import { beforeEach, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { resolvePeriod, type Period } from "@/lib/period";
import type { SessionUser } from "./auth";
import type { ExpenseDoc } from "./expenses";
import type { OrderDoc } from "./orders";
import { getDashboard } from "./stats";
import { createTestUser, resetTestDb } from "./test-utils";

let db: Db;
let admin: SessionUser;

const NOW = new Date("2026-10-07T03:00:00Z"); // 10:00 on 7 Oct in Jakarta

function period(input: Parameters<typeof resolvePeriod>[0] = { dari: "2026-10-01", sampai: "2026-10-07" }): Period {
  const result = resolvePeriod(input, NOW);
  if (!result.ok) throw new Error(result.message);
  return result.period;
}

let counter = 0;
async function order(fields: Partial<OrderDoc> & { createdAt: Date; total: number }) {
  counter += 1;
  await db.collection("orders").insertOne({
    _id: new ObjectId(),
    code: `AL-T-${counter}`,
    source: "online",
    service: "cuci",
    status: "antre",
    paid: false,
    ...fields,
  });
}

async function expense(date: string, amount: number, extra: Partial<ExpenseDoc> = {}) {
  await db.collection("expenses").insertOne({
    _id: new ObjectId(),
    date,
    category: "deterjen",
    note: "",
    amount,
    recordedBy: "x",
    createdAt: NOW,
    ...extra,
  });
}

async function dashboard() {
  const result = await getDashboard(db, admin, period());
  if (!result.ok) throw new Error("expected ok");
  return result;
}

/**
 * One week (1 to 7 Oct, Jakarta) with everything awkward in it.
 * Times are UTC; Jakarta is 7 hours ahead, so 17:00Z is midnight.
 */
async function seedWeek() {
  // In the period
  await order({ createdAt: new Date("2026-10-02T03:00:00Z"), total: 20000, service: "cuci", paid: true, paidAt: new Date("2026-10-03T03:00:00Z") }); // A
  await order({ createdAt: new Date("2026-10-07T16:30:00Z"), total: 35000, service: "cuci_setrika", source: "offline" }); // B, 23:30 on 7 Oct
  await order({ createdAt: new Date("2026-10-01T16:59:59Z"), total: 25000, service: "cuci", paid: true, paidAt: new Date("2026-10-01T17:00:00Z") }); // F, 23:59:59 on 1 Oct; paid at 00:00 on 2 Oct
  await order({ createdAt: new Date("2026-09-30T17:00:00Z"), total: 10000, service: "cuci" }); // G, exactly 00:00 on 1 Oct
  // Outside or excluded
  await order({ createdAt: new Date("2026-10-07T17:30:00Z"), total: 15000, service: "setrika" }); // C, 00:30 on 8 Oct: after the period
  await order({ createdAt: new Date("2026-10-03T03:00:00Z"), total: 50000, status: "dibatalkan" }); // D, cancelled
  await order({ createdAt: new Date("2026-10-04T03:00:00Z"), total: 12000, status: "dibatalkan", paid: true, paidAt: new Date("2026-10-04T04:00:00Z") }); // H, cancelled but marked paid
  // Created in the previous week, paid in this one
  await order({ createdAt: new Date("2026-09-30T16:30:00Z"), total: 40000, service: "cuci_setrika", paid: true, paidAt: new Date("2026-10-01T17:00:00Z") }); // E, 23:30 on 30 Sep; paid 00:00 on 2 Oct

  await expense("2026-10-01", 5000);
  await expense("2026-10-07", 8000);
  await expense("2026-09-30", 3000); // previous week
  await expense("2026-10-03", 99999, { voidedAt: NOW, voidedBy: "x" }); // voided
}

beforeEach(async () => {
  db = await resetTestDb();
  admin = await createTestUser(db, "admin", "081200000140");
  counter = 0;
});

describe("the totals add up by hand [admin-dashboard-expenses/AC-5]", () => {
  it("gives orders, omzet, terbayar, belum dibayar, pengeluaran and laba kas", async () => {
    await seedWeek();
    const { current } = await dashboard();

    // Orders A, B, F, G: 20.000 + 35.000 + 25.000 + 10.000
    expect(current.totals.orders).toBe(4);
    expect(current.totals.omzet).toBe(90000);
    // Paid in the period: A 20.000 + E 40.000 + F 25.000 (the cancelled H is not money received)
    expect(current.totals.paid).toBe(85000);
    // Created in the period and not paid: B 35.000 + G 10.000
    expect(current.totals.unpaid).toBe(45000);
    expect(current.totals.expenses).toBe(13000);
    expect(current.totals.cashProfit).toBe(72000);
  });

  it("gives the previous period of the same length alongside", async () => {
    await seedWeek();
    const { previous } = await dashboard();

    expect(previous.period).toMatchObject({ from: "2026-09-24", to: "2026-09-30", days: 7 });
    // Only E was created in that week (23:30 on 30 Sep in Jakarta). It is paid, but the payment fell in this week.
    expect(previous.totals).toMatchObject({ orders: 1, omzet: 40000, paid: 0, unpaid: 0, expenses: 3000, cashProfit: -3000 });
  });
});

describe("days end at Jakarta midnight [admin-dashboard-expenses/AC-6]", () => {
  it("puts orders, payments and expenses on the Jakarta day, not the UTC day", async () => {
    await seedWeek();
    const { current } = await dashboard();
    const day = (date: string) => current.perDay.find((row) => row.date === date)!;

    // 1 Oct: F at 23:59:59 and G at exactly 00:00:00 (G is 30 Sep in UTC)
    expect(day("2026-10-01")).toMatchObject({ orders: 2, omzet: 35000, paid: 0, expenses: 5000 });
    // 2 Oct: A, and the payments of E and F made at exactly 00:00:00 Jakarta (still 1 Oct in UTC)
    expect(day("2026-10-02")).toMatchObject({ orders: 1, omzet: 20000, paid: 65000 });
    expect(day("2026-10-03")).toMatchObject({ orders: 0, paid: 20000, expenses: 0 });
    // 7 Oct: B at 23:30 is still the 7th; C at 00:30 belongs to the 8th, outside the period
    expect(day("2026-10-07")).toMatchObject({ orders: 1, omzet: 35000, expenses: 8000 });
    expect(current.perDay.flatMap((row) => row.date)).not.toContain("2026-10-08");
  });

  it("includes the first and last instant of a one-day period and nothing outside it", async () => {
    await seedWeek();
    const result = await getDashboard(db, admin, period({ dari: "2026-10-01", sampai: "2026-10-01" }));
    if (!result.ok) throw new Error("expected ok");

    expect(result.current.totals).toMatchObject({ orders: 2, omzet: 35000, expenses: 5000, paid: 0 });
  });
});

describe("what counts and what does not [admin-dashboard-expenses/AC-7]", () => {
  it("leaves cancelled orders out of money and counts, and counts them on their own", async () => {
    await seedWeek();
    const { current } = await dashboard();

    expect(current.totals.cancelled).toBe(2); // D and H
    expect(current.byService.reduce((sum, row) => sum + row.orders, 0)).toBe(current.totals.orders);
    expect(current.byStatus.find((row) => row.status === "dibatalkan")?.orders).toBe(2);
  });

  it("counts walk-in and online orders and splits them", async () => {
    await seedWeek();
    const { current } = await dashboard();

    expect(current.totals).toMatchObject({ online: 3, offline: 1 });
    expect(current.bySource).toEqual(
      expect.arrayContaining([
        { source: "online", orders: 3, omzet: 55000 },
        { source: "offline", orders: 1, omzet: 35000 },
      ]),
    );
  });
});

describe("breakdowns [admin-dashboard-expenses/AC-8]", () => {
  it("covers every day of the period, with zeros on quiet days, and the days add up to the totals", async () => {
    await seedWeek();
    const { current } = await dashboard();

    expect(current.perDay.map((row) => row.date)).toEqual([
      "2026-10-01",
      "2026-10-02",
      "2026-10-03",
      "2026-10-04",
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
    ]);
    expect(current.perDay.find((row) => row.date === "2026-10-05")).toEqual({ date: "2026-10-05", orders: 0, omzet: 0, paid: 0, expenses: 0 });

    const total = (pick: (row: (typeof current.perDay)[number]) => number) => current.perDay.reduce((sum, row) => sum + pick(row), 0);
    expect(total((row) => row.orders)).toBe(current.totals.orders);
    expect(total((row) => row.omzet)).toBe(current.totals.omzet);
    expect(total((row) => row.paid)).toBe(current.totals.paid);
    expect(total((row) => row.expenses)).toBe(current.totals.expenses);
  });

  it("splits by service, largest omzet first", async () => {
    await seedWeek();
    const { current } = await dashboard();

    expect(current.byService).toEqual([
      { service: "cuci", orders: 3, omzet: 55000 },
      { service: "cuci_setrika", orders: 1, omzet: 35000 },
    ]);
  });

  it("splits by the status orders are in now, including cancelled", async () => {
    await seedWeek();
    const { current } = await dashboard();

    expect(current.byStatus).toEqual([
      { status: "antre", orders: 4 },
      { status: "dibatalkan", orders: 2 },
    ]);
  });
});

describe("an empty period [admin-dashboard-expenses/AC-9]", () => {
  it("is all zeros with every day present, and no error", async () => {
    const result = await getDashboard(db, admin, period({ dari: "2026-06-01", sampai: "2026-06-30" }));
    if (!result.ok) throw new Error("expected ok");

    expect(result.current.totals).toEqual({
      orders: 0, online: 0, offline: 0, cancelled: 0, omzet: 0, paid: 0, unpaid: 0, expenses: 0, cashProfit: 0,
    });
    expect(result.current.perDay).toHaveLength(30);
    expect(result.current.byService).toEqual([]);
    expect(result.current.bySource).toEqual([]);
    expect(result.current.byStatus).toEqual([]);
    expect(result.previous.totals.orders).toBe(0);
  });
});

describe("only admins [admin-dashboard-expenses/AC-4]", () => {
  it("refuses employees, drivers and customers", async () => {
    await seedWeek();
    for (const [index, role] of (["employee", "driver", "customer"] as const).entries()) {
      const user = await createTestUser(db, role, `08120000015${index}`);
      expect(await getDashboard(db, user, period())).toMatchObject({ ok: false, error: "forbidden" });
    }
  });
});
