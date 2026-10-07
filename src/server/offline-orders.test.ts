import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { registerCustomer, type SessionUser } from "./auth";
import { createOfflineOrder } from "./offline-orders";
import { getOrder, listOrders, type OrderDoc } from "./orders";
import { advanceOrder, listOrdersForStaff, markPaid, weighOrder } from "./staff-orders";
import { createTestUser, resetTestDb } from "./test-utils";

let db: Db;
let employee: SessionUser;
let admin: SessionUser;
let driver: SessionUser;

const NOW = new Date("2026-10-07T03:00:00Z"); // 10:00 on 7 Oct in Jakarta

function entry(overrides: Record<string, unknown> = {}) {
  return {
    name: "Budi Santoso",
    phone: "0812-3456-7890",
    service: "cuci_setrika",
    weightKg: 3.5,
    notes: "",
    paperTotal: null,
    notaRef: "",
    notaDate: "",
    paid: false,
    ...overrides,
  };
}

async function saved(code: string): Promise<OrderDoc> {
  return (await db.collection<OrderDoc>("orders").findOne({ code }))!;
}

beforeEach(async () => {
  db = await resetTestDb();
  employee = await createTestUser(db, "employee", "081200000110");
  admin = await createTestUser(db, "admin", "081200000111");
  driver = await createTestUser(db, "driver", "081200000112");
});

describe("recording a walk-in order [offline-receipts-ocr/AC-4]", () => {
  it("creates a weighed order in the queue, priced from the settings, with no delivery", async () => {
    const result = await createOfflineOrder(db, employee, entry({ notes: "Pisahkan baju putih" }), NOW);
    expect(result).toEqual({ ok: true, code: "AL-261007-001" });

    const order = await saved("AL-261007-001");
    expect(order).toMatchObject({
      source: "offline",
      status: "antre",
      service: "cuci_setrika",
      estimatedWeightKg: 3.5,
      finalWeightKg: 3.5,
      pricePerKg: 7000,
      subtotal: 24500,
      deliveryFee: 0,
      total: 24500,
      distanceM: 0,
      paid: false,
      notes: "Pisahkan baju putih",
      address: { label: "Di toko", detail: "Pesanan langsung di toko" },
      customer: { name: "Budi Santoso", phone: "6281234567890" },
      weighedBy: employee.id,
    });
    expect(order).not.toHaveProperty("location");
    expect(order.statusHistory).toEqual([{ status: "antre", at: NOW, by: employee.id }]);
    expect(order.createdAt).toEqual(NOW);
  });

  it("uses the prices in the settings, not what the paper says", async () => {
    await db.collection("settings").insertOne({ _id: "prices" as never, washIronPerKg: 8000 });
    await createOfflineOrder(db, employee, entry({ paperTotal: 20000 }), NOW);

    expect(await saved("AL-261007-001")).toMatchObject({ pricePerKg: 8000, total: 28000, paperTotal: 20000 });
  });

  it("records who took the money and when when the nota is already paid", async () => {
    await createOfflineOrder(db, employee, entry({ paid: true }), NOW);
    expect(await saved("AL-261007-001")).toMatchObject({ paid: true, paidAt: NOW, paidBy: employee.id });

    await createOfflineOrder(db, employee, entry({ paid: false }), NOW);
    expect(await saved("AL-261007-002")).toMatchObject({ paid: false });
    expect(await saved("AL-261007-002")).not.toHaveProperty("paidBy");
  });

  it("allows a walk-in with no phone number", async () => {
    expect((await createOfflineOrder(db, employee, entry({ phone: "" }), NOW)).ok).toBe(true);
    expect((await saved("AL-261007-001")).customer).toEqual({ name: "Budi Santoso", phone: "" });
  });
});

describe("a walk-in weight with two decimals [weight-input/AC-6]", () => {
  it("is accepted as written and priced exactly", async () => {
    expect((await createOfflineOrder(db, employee, entry({ weightKg: 3.25 }), NOW)).ok).toBe(true);

    expect(await saved("AL-261007-001")).toMatchObject({ estimatedWeightKg: 3.25, finalWeightKg: 3.25, subtotal: 22750, total: 22750 });
  });
});

describe("invalid entries [offline-receipts-ocr/AC-5]", () => {
  const bad: [string, Record<string, unknown>, string][] = [
    ["unknown service", { service: "dry_clean" }, "service"],
    ["weight under 2", { weightKg: 1.9 }, "weightKg"],
    ["weight over 100", { weightKg: 100.5 }, "weightKg"],
    ["weight with a third decimal", { weightKg: 3.255 }, "weightKg"],
    ["weight not a number", { weightKg: "tiga" }, "weightKg"],
    ["short name", { name: "B" }, "name"],
    ["bad phone", { phone: "12345" }, "phone"],
    ["long notes", { notes: "a".repeat(501) }, "notes"],
    ["negative paper total", { paperTotal: -1 }, "paperTotal"],
    ["fractional paper total", { paperTotal: 100.5 }, "paperTotal"],
    ["long nota number", { notaRef: "x".repeat(31) }, "notaRef"],
    ["malformed date", { notaDate: "07/10/2026" }, "notaDate"],
    ["a date that does not exist", { notaDate: "2026-02-30" }, "notaDate"],
    ["a date in the future", { notaDate: "2026-10-08" }, "notaDate"],
    ["a date more than a year back", { notaDate: "2025-10-06" }, "notaDate"],
  ];

  it.each(bad)("refuses %s and saves nothing", async (_label, overrides, field) => {
    const result = await createOfflineOrder(db, employee, entry(overrides), NOW);

    expect(result).toMatchObject({ ok: false, error: "validation", field });
    expect(await db.collection("orders").countDocuments()).toBe(0);
  });

  it("accepts the boundaries", async () => {
    for (const [index, overrides] of [{ weightKg: 2 }, { weightKg: 100 }, { notes: "a".repeat(500) }, { paperTotal: 0 }, { notaDate: "2025-10-07" }, { notaDate: "2026-10-07" }].entries()) {
      const result = await createOfflineOrder(db, employee, entry({ ...overrides, notaRef: `R${index}` }), NOW);
      expect(result.ok, JSON.stringify(overrides)).toBe(true);
    }
  });

  it("refuses text where the form should send a number, and missing fields", async () => {
    expect(await createOfflineOrder(db, employee, { ...entry(), paperTotal: "25000" }, NOW)).toMatchObject({ ok: false });
    expect(await createOfflineOrder(db, employee, { name: "Budi" }, NOW)).toMatchObject({ ok: false });
    expect(await createOfflineOrder(db, employee, null, NOW)).toMatchObject({ ok: false });
    expect(await db.collection("orders").countDocuments()).toBe(0);
  });
});

describe("who may record [offline-receipts-ocr/AC-6]", () => {
  it("allows employees and admins, refuses drivers and customers", async () => {
    const made = await registerCustomer(db, { name: "Budi", phone: "081200000113", password: "rahasia123" });
    if (!made.ok) throw new Error("setup failed");

    expect((await createOfflineOrder(db, employee, entry(), NOW)).ok).toBe(true);
    expect((await createOfflineOrder(db, admin, entry(), NOW)).ok).toBe(true);
    expect(await createOfflineOrder(db, driver, entry(), NOW)).toMatchObject({ ok: false, error: "forbidden" });
    expect(await createOfflineOrder(db, made.user, entry(), NOW)).toMatchObject({ ok: false, error: "forbidden" });
    expect(await db.collection("orders").countDocuments()).toBe(2);
  });
});

describe("linking to a registered customer [offline-receipts-ocr/AC-7]", () => {
  it("links when the phone matches, in any format, and shows in their orders", async () => {
    const made = await registerCustomer(db, { name: "Budi Online", phone: "081234567890", password: "rahasia123" });
    if (!made.ok) throw new Error("setup failed");

    const result = await createOfflineOrder(db, employee, entry({ phone: "+62 812 3456 7890" }), NOW);
    if (!result.ok) throw new Error("setup failed");

    expect((await saved(result.code)).customer.userId?.toHexString()).toBe(made.user.id);
    expect((await listOrders(db, made.user.id)).map((o) => o.code)).toEqual([result.code]);
    expect(await getOrder(db, made.user.id, result.code)).toMatchObject({ source: "offline", total: 24500 });
  });

  it("does not link without a match, without a phone, or to a staff account with the same number", async () => {
    const staffSamePhone = await createTestUser(db, "driver", "081299990000");

    await createOfflineOrder(db, employee, entry({ phone: "081200009999" }), NOW);
    await createOfflineOrder(db, employee, entry({ phone: "" }), NOW);
    await createOfflineOrder(db, employee, entry({ phone: staffSamePhone.phone }), NOW);

    for (const order of await db.collection<OrderDoc>("orders").find().toArray()) {
      expect(order.customer).not.toHaveProperty("userId");
    }
  });
});

describe("staff can carry on with the order [offline-receipts-ocr/AC-8]", () => {
  it("appears in the lists and moves through every step, with no location", async () => {
    const result = await createOfflineOrder(db, employee, entry(), NOW);
    if (!result.ok) throw new Error("setup failed");

    expect((await listOrdersForStaff(db, employee, { statuses: ["antre"] })).map((o) => o.code)).toEqual([result.code]);

    // Already weighed, so work can start at once.
    expect(await advanceOrder(db, employee, result.code, "diproses")).toEqual({ ok: true });
    expect(await weighOrder(db, employee, result.code, 4)).toEqual({ ok: true });
    expect(await advanceOrder(db, employee, result.code, "siap_antar")).toEqual({ ok: true });
    expect(await advanceOrder(db, driver, result.code, "diantar")).toEqual({ ok: true });
    expect(await advanceOrder(db, driver, result.code, "selesai")).toEqual({ ok: true });
    expect(await markPaid(db, driver, result.code)).toEqual({ ok: true });

    expect(await saved(result.code)).toMatchObject({ status: "selesai", paid: true, finalWeightKg: 4, subtotal: 28000, total: 28000 });
  });
});

describe("the nota date [offline-receipts-ocr/AC-9]", () => {
  it("dates the order, and its code, on the day written on the nota in Jakarta time", async () => {
    const result = await createOfflineOrder(db, employee, entry({ notaDate: "2026-10-03" }), NOW);

    expect(result).toEqual({ ok: true, code: "AL-261003-001" });
    expect((await saved("AL-261003-001")).createdAt).toEqual(new Date("2026-10-03T05:00:00Z"));
    expect((await saved("AL-261003-001")).statusHistory[0].at).toEqual(new Date("2026-10-03T05:00:00Z"));
  });

  it("keeps the real time when the nota is dated today, and when it has no date", async () => {
    await createOfflineOrder(db, employee, entry({ notaDate: "2026-10-07" }), NOW);
    await createOfflineOrder(db, employee, entry({ notaDate: "" }), NOW);

    expect((await saved("AL-261007-001")).createdAt).toEqual(NOW);
    expect((await saved("AL-261007-002")).createdAt).toEqual(NOW);
  });

  it("uses the Jakarta day, not the UTC day, for today", async () => {
    const lateEvening = new Date("2026-10-07T18:00:00Z"); // already 8 Oct in Jakarta
    expect((await createOfflineOrder(db, employee, entry({ notaDate: "2026-10-08" }), lateEvening)).ok).toBe(true);
    expect(await createOfflineOrder(db, employee, entry({ notaDate: "2026-10-09" }), lateEvening)).toMatchObject({ ok: false });
  });
});

describe("the same paper nota twice [offline-receipts-ocr/AC-10]", () => {
  it("refuses the second one and names the first", async () => {
    const first = await createOfflineOrder(db, employee, entry({ notaRef: "0042" }), NOW);
    expect(first).toEqual({ ok: true, code: "AL-261007-001" });

    expect(await createOfflineOrder(db, admin, entry({ notaRef: "0042", name: "Orang Lain" }), NOW)).toMatchObject({
      ok: false,
      error: "duplicate_nota",
      existingCode: "AL-261007-001",
      message: "Nota ini sudah tercatat sebagai AL-261007-001.",
    });
    expect(await db.collection("orders").countDocuments()).toBe(1);
  });

  it("lets orders without a nota number repeat freely, and different numbers coexist", async () => {
    expect((await createOfflineOrder(db, employee, entry({ notaRef: "" }), NOW)).ok).toBe(true);
    expect((await createOfflineOrder(db, employee, entry({ notaRef: "" }), NOW)).ok).toBe(true);
    expect((await createOfflineOrder(db, employee, entry({ notaRef: "0001" }), NOW)).ok).toBe(true);
    expect((await createOfflineOrder(db, employee, entry({ notaRef: "0002" }), NOW)).ok).toBe(true);
  });

  it("lets only one of two simultaneous saves through", async () => {
    const results = await Promise.all([
      createOfflineOrder(db, employee, entry({ notaRef: "7777" }), NOW),
      createOfflineOrder(db, admin, entry({ notaRef: "7777" }), NOW),
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ error: "duplicate_nota" });
    expect(await db.collection("orders").countDocuments({ notaRef: "7777" })).toBe(1);
  });
});
