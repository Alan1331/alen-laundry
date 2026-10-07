import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { LAUNDRY_LOCATION } from "@/lib/geo";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/status";
import { registerCustomer, type SessionUser } from "./auth";
import { createOrder, getOrder, type OrderDoc } from "./orders";
import {
  advanceOrder,
  getOrderForStaff,
  listOrdersForStaff,
  markPaid,
  weighOrder,
} from "./staff-orders";
import { createTestUser, resetTestDb } from "./test-utils";

let db: Db;
let customer: SessionUser;
let driver: SessionUser;
let employee: SessionUser;
let admin: SessionUser;

const METRES_PER_DEGREE = 111194.93;

/** A new order from the customer, 7,2 km away, so it has a delivery fee of Rp19.000. */
async function placeOrder(overrides: Record<string, unknown> = {}): Promise<string> {
  const result = await createOrder(db, customer, {
    service: "cuci_setrika",
    weightKg: 3,
    address: { kind: "new", label: "Rumah", detail: "Jl. Mawar No. 5, Jatimulya", save: false },
    location: { lat: LAUNDRY_LOCATION.lat + 7200 / METRES_PER_DEGREE, lng: LAUNDRY_LOCATION.lng, accuracyM: 20 },
    notes: "",
    ...overrides,
  });
  if (!result.ok) throw new Error("setup failed: " + result.message);
  return result.code;
}

/** Puts an order straight into a status, as if earlier steps had happened. */
async function setStatus(code: string, status: OrderStatus, extra: Record<string, unknown> = {}) {
  await db.collection("orders").updateOne({ code }, { $set: { status, ...extra } });
}

async function order(code: string): Promise<OrderDoc> {
  return (await db.collection<OrderDoc>("orders").findOne({ code }))!;
}

beforeEach(async () => {
  db = await resetTestDb();
  const made = await registerCustomer(db, { name: "Budi", phone: "081200000030", password: "rahasia123" });
  if (!made.ok) throw new Error("setup failed");
  customer = made.user;
  driver = await createTestUser(db, "driver", "081200000031");
  employee = await createTestUser(db, "employee", "081200000032");
  admin = await createTestUser(db, "admin", "081200000033");
});

describe("pickup by the driver [staff-workflow/AC-2]", () => {
  it("moves a waiting order to the queue and records who and when", async () => {
    const code = await placeOrder();
    const at = new Date("2026-10-07T05:00:00Z");

    expect(await advanceOrder(db, driver, code, "antre", at)).toEqual({ ok: true });

    const saved = await order(code);
    expect(saved.status).toBe("antre");
    expect(saved.statusHistory.at(-1)).toEqual({ status: "antre", at, by: driver.id });
  });
});

describe("who may do what [staff-workflow/AC-3] [staff-workflow/AC-9]", () => {
  it("refuses the wrong role and leaves the order unchanged [staff-workflow/AC-3]", async () => {
    const code = await placeOrder();

    expect(await advanceOrder(db, employee, code, "antre")).toMatchObject({ ok: false, error: "forbidden" });
    expect(await advanceOrder(db, customer, code, "antre")).toMatchObject({ ok: false, error: "forbidden" });
    expect((await order(code)).status).toBe("menunggu_jemput");

    await setStatus(code, "antre", { finalWeightKg: 3 });
    expect(await advanceOrder(db, driver, code, "diproses")).toMatchObject({ ok: false, error: "forbidden" });
    expect(await weighOrder(db, driver, code, 3)).toMatchObject({ ok: false, error: "forbidden" });
    expect(await weighOrder(db, customer, code, 3)).toMatchObject({ ok: false, error: "forbidden" });

    await setStatus(code, "diproses");
    expect(await advanceOrder(db, driver, code, "siap_antar")).toMatchObject({ ok: false, error: "forbidden" });

    await setStatus(code, "siap_antar");
    expect(await advanceOrder(db, employee, code, "diantar")).toMatchObject({ ok: false, error: "forbidden" });

    await setStatus(code, "diantar");
    expect(await advanceOrder(db, employee, code, "selesai")).toMatchObject({ ok: false, error: "forbidden" });
    expect((await order(code)).status).toBe("diantar");
  });

  it("lets the admin do everything employees and drivers can [staff-workflow/AC-9]", async () => {
    const code = await placeOrder();

    expect(await advanceOrder(db, admin, code, "antre")).toEqual({ ok: true });
    expect(await weighOrder(db, admin, code, 3.4)).toEqual({ ok: true });
    for (const next of ["diproses", "siap_antar", "diantar", "selesai"] as const) {
      expect(await advanceOrder(db, admin, code, next)).toEqual({ ok: true });
    }
    expect(await markPaid(db, admin, code)).toEqual({ ok: true });
    expect((await order(code)).status).toBe("selesai");
  });
});

describe("weighing [staff-workflow/AC-4]", () => {
  it("saves the weight and recomputes from the order's own price snapshot, keeping the delivery fee", async () => {
    const code = await placeOrder();
    await setStatus(code, "antre");
    await db.collection("settings").insertOne({ _id: "prices" as never, washIronPerKg: 9999 }); // later price change must not matter

    expect(await weighOrder(db, employee, code, 3.5, new Date("2026-10-07T06:00:00Z"))).toEqual({ ok: true });

    const saved = await order(code);
    expect(saved).toMatchObject({
      finalWeightKg: 3.5,
      pricePerKg: 7000,
      subtotal: 24500,
      deliveryFee: 19000,
      total: 43500,
      weighedBy: employee.id,
    });
    expect(saved.weighedAt).toEqual(new Date("2026-10-07T06:00:00Z"));
  });

  it("can be corrected while the work is in progress", async () => {
    const code = await placeOrder();
    await setStatus(code, "antre");
    await weighOrder(db, employee, code, 3.5);
    await setStatus(code, "diproses");

    expect(await weighOrder(db, employee, code, 4)).toEqual({ ok: true });
    expect(await order(code)).toMatchObject({ finalWeightKg: 4, subtotal: 28000, total: 47000 });
  });

  it("takes a scale reading with two decimals and prices it exactly [weight-input/AC-6]", async () => {
    const code = await placeOrder();
    await setStatus(code, "antre");

    expect(await weighOrder(db, employee, code, 3.25)).toEqual({ ok: true });
    // 3,25 kg at Rp7.000 is Rp22.750, plus the Rp19.000 delivery fee that was quoted
    expect(await order(code)).toMatchObject({ finalWeightKg: 3.25, subtotal: 22750, deliveryFee: 19000, total: 41750 });

    expect(await weighOrder(db, employee, code, 2.35)).toEqual({ ok: true });
    expect((await order(code)).finalWeightKg).toBe(2.35);
  });

  it("refuses weights under 2, over 100 or with more than 2 decimals", async () => {
    const code = await placeOrder();
    await setStatus(code, "antre");

    for (const weight of [1.9, 100.1, 2.255, 0, -3, NaN, "tiga"]) {
      expect(await weighOrder(db, employee, code, weight)).toMatchObject({ ok: false, error: "invalid_weight" });
    }
    expect((await order(code)).finalWeightKg).toBeNull();
    expect(await weighOrder(db, employee, code, 2)).toEqual({ ok: true });
    expect(await weighOrder(db, employee, code, 100)).toEqual({ ok: true });
  });

  it("refuses orders that are not queued or in progress, and unknown codes", async () => {
    const code = await placeOrder();
    expect(await weighOrder(db, employee, code, 3)).toMatchObject({ ok: false, error: "wrong_status" });
    await setStatus(code, "siap_antar");
    expect(await weighOrder(db, employee, code, 3)).toMatchObject({ ok: false, error: "wrong_status" });
    expect(await weighOrder(db, employee, "AL-000000-999", 3)).toMatchObject({ ok: false, error: "not_found" });
  });
});

describe("starting work [staff-workflow/AC-5]", () => {
  it("needs a weighed order", async () => {
    const code = await placeOrder();
    await setStatus(code, "antre");

    expect(await advanceOrder(db, employee, code, "diproses")).toMatchObject({ ok: false, error: "not_weighed" });
    expect((await order(code)).status).toBe("antre");

    await weighOrder(db, employee, code, 3);
    expect(await advanceOrder(db, employee, code, "diproses")).toEqual({ ok: true });
  });
});

describe("the rest of the flow [staff-workflow/AC-6]", () => {
  it("goes ready, out for delivery, done, each recorded in the history", async () => {
    const code = await placeOrder();
    await advanceOrder(db, driver, code, "antre");
    await weighOrder(db, employee, code, 3);
    expect(await advanceOrder(db, employee, code, "diproses")).toEqual({ ok: true });
    expect(await advanceOrder(db, employee, code, "siap_antar")).toEqual({ ok: true });
    expect(await advanceOrder(db, driver, code, "diantar")).toEqual({ ok: true });
    expect(await advanceOrder(db, driver, code, "selesai")).toEqual({ ok: true });

    const saved = await order(code);
    expect(saved.statusHistory.map((entry) => entry.status)).toEqual([
      "menunggu_jemput",
      "antre",
      "diproses",
      "siap_antar",
      "diantar",
      "selesai",
    ]);
    expect(saved.statusHistory.map((entry) => entry.by)).toEqual([
      customer.id,
      driver.id,
      employee.id,
      employee.id,
      driver.id,
      driver.id,
    ]);
  });
});

describe("invalid moves [staff-workflow/AC-7]", () => {
  const allowed: [OrderStatus, OrderStatus][] = [
    ["menunggu_jemput", "antre"],
    ["antre", "diproses"],
    ["diproses", "siap_antar"],
    ["siap_antar", "diantar"],
    ["diantar", "selesai"],
  ];

  it("refuses every move that is not one step forward, even for the admin", async () => {
    const code = await placeOrder();
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        if (allowed.some(([a, b]) => a === from && b === to)) continue;
        await setStatus(code, from, { finalWeightKg: 3 });
        const result = await advanceOrder(db, admin, code, to);
        expect(result, `${from} → ${to}`).toMatchObject({ ok: false, error: "invalid_move" });
        expect((await order(code)).status).toBe(from);
      }
    }
  });

  it("says not found for unknown codes", async () => {
    expect(await advanceOrder(db, admin, "AL-000000-999", "antre")).toMatchObject({ ok: false, error: "not_found" });
  });
});

describe("two taps at once [staff-workflow/AC-8]", () => {
  it("lets exactly one succeed", async () => {
    const code = await placeOrder();
    const other = await createTestUser(db, "driver", "081200000034");

    const results = await Promise.all([advanceOrder(db, driver, code, "antre"), advanceOrder(db, other, code, "antre")]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ error: "already_moved" });
    expect((await order(code)).statusHistory.filter((entry) => entry.status === "antre")).toHaveLength(1);
  });
});

describe("payment [staff-workflow/AC-10]", () => {
  it("is recorded once with who and when, by any staff member", async () => {
    const code = await placeOrder();
    const at = new Date("2026-10-07T07:00:00Z");

    expect(await markPaid(db, driver, code, at)).toEqual({ ok: true });
    expect(await order(code)).toMatchObject({ paid: true, paidAt: at, paidBy: driver.id });
    expect(await markPaid(db, employee, code)).toMatchObject({ ok: false, error: "already_paid" });
    expect((await order(code)).paidBy).toBe(driver.id);
  });

  it("is refused for customers, cancelled orders and unknown codes", async () => {
    const code = await placeOrder();
    expect(await markPaid(db, customer, code)).toMatchObject({ ok: false, error: "forbidden" });

    await setStatus(code, "dibatalkan");
    expect(await markPaid(db, admin, code)).toMatchObject({ ok: false, error: "cancelled" });
    expect(await markPaid(db, admin, "AL-000000-999")).toMatchObject({ ok: false, error: "not_found" });
    expect((await order(code)).paid).toBe(false);
  });
});

describe("what the customer sees afterwards [staff-workflow/AC-18]", () => {
  it("shows the new status, history and weighed price on their own order", async () => {
    const code = await placeOrder();
    await advanceOrder(db, driver, code, "antre");
    await weighOrder(db, employee, code, 3.5);
    await markPaid(db, driver, code);

    const seen = await getOrder(db, customer.id, code);
    expect(seen).toMatchObject({ status: "antre", finalWeightKg: 3.5, total: 43500, paid: true });
    expect(seen?.statusHistory.map((entry) => entry.status)).toEqual(["menunggu_jemput", "antre"]);
  });
});

describe("staff lists [staff-workflow/AC-13]", () => {
  it("filter by status, order by age, and are empty for non-staff", async () => {
    const first = await placeOrder();
    const second = await placeOrder();
    const third = await placeOrder();
    await setStatus(second, "antre");

    const waiting = await listOrdersForStaff(db, driver, { statuses: ["menunggu_jemput"], oldestFirst: true });
    expect(waiting.map((o) => o.code)).toEqual([first, third]);
    expect((await listOrdersForStaff(db, admin)).map((o) => o.code)).toEqual([third, second, first]);
    expect(await listOrdersForStaff(db, customer)).toEqual([]);
    expect(await getOrderForStaff(db, customer, first)).toBeNull();
    expect((await getOrderForStaff(db, employee, first))?.code).toBe(first);
  });

  it("show the newest 100 by default", async () => {
    const docs = Array.from({ length: 105 }, (_, i) => ({
      code: `AL-X-${String(i).padStart(3, "0")}`,
      status: "selesai",
      createdAt: new Date(2026, 0, 1, 0, i),
    }));
    await db.collection("orders").insertMany(docs);

    const list = await listOrdersForStaff(db, admin);
    expect(list).toHaveLength(100);
    expect(list[0].code).toBe("AL-X-104");
    expect(list.at(-1)?.code).toBe("AL-X-005");
    expect(await listOrdersForStaff(db, admin, { statuses: ["menunggu_jemput"] })).toHaveLength(0);
  });
});
