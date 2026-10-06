import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { LAUNDRY_LOCATION } from "@/lib/geo";
import { DEFAULT_PRICES } from "@/lib/pricing";
import { registerCustomer, type SessionUser } from "./auth";
import { createOrder, getOrder } from "./orders";
import { getPrices, updatePrices } from "./settings";
import { createTestUser, resetTestDb } from "./test-utils";

let db: Db;
let admin: SessionUser;

const newPrices = { washPerKg: 6000, ironPerKg: 5500, washIronPerKg: 8000, deliveryStarter: 12000, deliveryPerKm: 3500 };

beforeEach(async () => {
  db = await resetTestDb();
  admin = await createTestUser(db, "admin", "081200000040");
});

describe("updatePrices [staff-workflow/AC-14]", () => {
  it("saves the five prices and getPrices returns them", async () => {
    expect(await updatePrices(db, admin, newPrices)).toEqual({ ok: true, prices: newPrices });
    expect(await getPrices(db)).toEqual(newPrices);
    expect(await db.collection("settings").findOne({ _id: "prices" as never })).toMatchObject({ updatedBy: admin.id });
  });

  it("applies to new orders only; existing orders keep their snapshot", async () => {
    const made = await registerCustomer(db, { name: "Budi", phone: "081200000041", password: "rahasia123" });
    if (!made.ok) throw new Error("setup failed");
    const order = (service: "cuci") => ({
      service,
      weightKg: 2,
      address: { kind: "new", label: "Rumah", detail: "Jl. Mawar No. 5, Jatimulya", save: false },
      location: { lat: LAUNDRY_LOCATION.lat, lng: LAUNDRY_LOCATION.lng, accuracyM: 10 },
      notes: "",
    });

    const before = await createOrder(db, made.user, order("cuci"));
    await updatePrices(db, admin, newPrices);
    const after = await createOrder(db, made.user, order("cuci"));
    if (!before.ok || !after.ok) throw new Error("setup failed");

    expect(await getOrder(db, made.user.id, before.code)).toMatchObject({ pricePerKg: DEFAULT_PRICES.washPerKg, total: 10000 });
    expect(await getOrder(db, made.user.id, after.code)).toMatchObject({ pricePerKg: 6000, total: 12000 });
  });

  it("allows a per-km fee of 0 but nothing out of range", async () => {
    expect((await updatePrices(db, admin, { ...newPrices, deliveryPerKm: 0 })).ok).toBe(true);
    expect((await updatePrices(db, admin, { ...newPrices, washPerKg: 1000 })).ok).toBe(true);
    expect((await updatePrices(db, admin, { ...newPrices, washPerKg: 1_000_000 })).ok).toBe(true);
  });

  it("refuses values outside the limits, fractions, text and missing fields, and keeps the old prices", async () => {
    await updatePrices(db, admin, newPrices);
    const bad: [Record<string, unknown>, string][] = [
      [{ ...newPrices, washPerKg: 999 }, "washPerKg"],
      [{ ...newPrices, ironPerKg: 1_000_001 }, "ironPerKg"],
      [{ ...newPrices, washIronPerKg: 7000.5 }, "washIronPerKg"],
      [{ ...newPrices, deliveryStarter: "sepuluh ribu" }, "deliveryStarter"],
      [{ ...newPrices, deliveryPerKm: -1 }, "deliveryPerKm"],
      [{ ...newPrices, washPerKg: NaN }, "washPerKg"],
      [{ ironPerKg: 5000 }, "washPerKg"],
    ];
    for (const [input, field] of bad) {
      expect(await updatePrices(db, admin, input), JSON.stringify(input)).toMatchObject({ ok: false, error: "validation", field });
    }
    expect(await getPrices(db)).toEqual(newPrices);
  });
});

describe("who may change prices [staff-workflow/AC-17]", () => {
  it("refuses employees, drivers and customers", async () => {
    for (const [index, role] of (["employee", "driver", "customer"] as const).entries()) {
      const user = await createTestUser(db, role, `08120000005${index}`);
      expect(await updatePrices(db, user, newPrices)).toMatchObject({ ok: false, error: "forbidden" });
    }
    expect(await getPrices(db)).toEqual(DEFAULT_PRICES);
  });
});
