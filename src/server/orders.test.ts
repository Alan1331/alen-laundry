import { beforeEach, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { distanceMeters, LAUNDRY_LOCATION } from "@/lib/geo";
import { addAddress, listAddresses, MAX_ADDRESSES } from "./addresses";
import { registerCustomer, seedAdmin, type SessionUser } from "./auth";
import { cancelOrder, createOrder, getOrder, listOrders, type OrderDoc } from "./orders";
import { resetTestDb } from "./test-utils";

let db: Db;
let budi: SessionUser;
let siti: SessionUser;

const METRES_PER_DEGREE = 111194.93;

/** A GPS fix due north of the laundry, so the distance is easy to reason about. */
function fixAt(distanceM: number, accuracyM = 20) {
  return { lat: LAUNDRY_LOCATION.lat + distanceM / METRES_PER_DEGREE, lng: LAUNDRY_LOCATION.lng, accuracyM };
}

const newAddress = { kind: "new" as const, label: "Rumah", detail: "Jl. Mawar No. 5, RT 02/RW 03, Jatimulya", save: false };

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    service: "cuci_setrika",
    weightKg: 3,
    address: newAddress,
    location: fixAt(1000),
    notes: "",
    ...overrides,
  };
}

async function newCustomer(name: string, phone: string): Promise<SessionUser> {
  const result = await registerCustomer(db, { name, phone, password: "rahasia123" });
  if (!result.ok) throw new Error("setup failed");
  return result.user;
}

async function orders() {
  return db.collection<OrderDoc>("orders").find().sort({ createdAt: 1 }).toArray();
}

beforeEach(async () => {
  db = await resetTestDb();
  budi = await newCustomer("Budi", "081200000020");
  siti = await newCustomer("Siti", "081200000021");
});

describe("createOrder: the happy path [customer-ordering/AC-13]", () => {
  it("stores a waiting order with price snapshots, location and address", async () => {
    const result = await createOrder(db, budi, validInput({ notes: "  Tolong pisahkan baju putih  " }), new Date("2026-10-07T03:00:00Z"));
    expect(result).toEqual({ ok: true, code: "AL-261007-001" });

    const [order] = await orders();
    expect(order).toMatchObject({
      source: "online",
      service: "cuci_setrika",
      estimatedWeightKg: 3,
      finalWeightKg: null,
      pricePerKg: 7000,
      subtotal: 21000,
      deliveryFee: 0,
      total: 21000,
      distanceM: 1000,
      status: "menunggu_jemput",
      paid: false,
      notes: "Tolong pisahkan baju putih",
      address: { label: "Rumah", detail: newAddress.detail },
    });
    expect(order.customer).toMatchObject({ name: "Budi", phone: "6281200000020" });
    expect(order.customer.userId?.toHexString()).toBe(budi.id);
    expect(order.statusHistory).toEqual([{ status: "menunggu_jemput", at: new Date("2026-10-07T03:00:00Z"), by: budi.id }]);
    expect(order.location).toMatchObject({ accuracyM: 20 });
  });

  it("numbers orders per day, using the Jakarta calendar day", async () => {
    const lateEvening = new Date("2026-10-07T18:00:00Z"); // 01:00 on 8 Oct in Jakarta
    expect(await createOrder(db, budi, validInput(), lateEvening)).toEqual({ ok: true, code: "AL-261008-001" });
    expect(await createOrder(db, siti, validInput(), lateEvening)).toEqual({ ok: true, code: "AL-261008-002" });
    expect(await createOrder(db, budi, validInput(), new Date("2026-10-08T18:00:00Z"))).toEqual({
      ok: true,
      code: "AL-261009-001",
    });
  });
});

describe("createOrder: delivery zones and price [customer-ordering/AC-9]", () => {
  it("charges the delivery fee for 5–10 km and adds it to the total [customer-ordering/AC-4]", async () => {
    await createOrder(db, budi, validInput({ service: "cuci", weightKg: 4, location: fixAt(7200) }));
    const [order] = await orders();
    expect(order.distanceM).toBe(7200);
    expect(order).toMatchObject({ pricePerKg: 5000, subtotal: 20000, deliveryFee: 19000, total: 39000 });
  });

  it("recomputes from the stored prices and ignores any price the client sends", async () => {
    await db.collection("settings").insertOne({ _id: "prices" as never, washPerKg: 6500, deliveryStarter: 12000 });
    await createOrder(db, budi, validInput({ service: "cuci", weightKg: 2, location: fixAt(6000), total: 1, subtotal: 1, deliveryFee: 0, pricePerKg: 1 }));

    const [order] = await orders();
    // washPerKg and deliveryStarter come from settings; the unset prices fall back to defaults.
    expect(order).toMatchObject({ pricePerKg: 6500, subtotal: 13000, deliveryFee: 12000 + 3000 * 1, total: 28000 });
  });

  it("refuses locations beyond 10 km and stores nothing [customer-ordering/AC-5]", async () => {
    const result = await createOrder(db, budi, validInput({ location: fixAt(10500) }));
    expect(result).toMatchObject({ ok: false, error: "out_of_range" });
    expect(result.ok === false && result.message).toContain("10,5 km");
    expect(await orders()).toHaveLength(0);
  });

  it("accepts exactly 10 km", async () => {
    const edge = fixAt(9990);
    expect(distanceMeters(LAUNDRY_LOCATION, edge)).toBeLessThanOrEqual(10000);
    expect((await createOrder(db, budi, validInput({ location: edge }))).ok).toBe(true);
  });
});

describe("createOrder: location [customer-ordering/AC-6] [customer-ordering/AC-7]", () => {
  it("requires a GPS fix [customer-ordering/AC-6]", async () => {
    expect(await createOrder(db, budi, validInput({ location: null }))).toMatchObject({
      ok: false,
      error: "location_required",
    });
    expect(await orders()).toHaveLength(0);
  });

  it("rejects a fix less accurate than 300 m but accepts exactly 300 m [customer-ordering/AC-7]", async () => {
    expect(await createOrder(db, budi, validInput({ location: fixAt(1000, 301) }))).toMatchObject({
      ok: false,
      error: "location_inaccurate",
    });
    expect((await createOrder(db, budi, validInput({ location: fixAt(1000, 300) }))).ok).toBe(true);
  });
});

describe("createOrder: weight and notes [customer-ordering/AC-8] [customer-ordering/AC-10]", () => {
  it("rejects weights under 2 kg, over 50 kg or with more than 2 decimals [customer-ordering/AC-8]", async () => {
    for (const weightKg of [1.5, 50.5, 2.345, 0]) {
      expect(await createOrder(db, budi, validInput({ weightKg }))).toMatchObject({
        ok: false,
        error: "validation",
        field: "weightKg",
      });
    }
    expect(await orders()).toHaveLength(0);
  });

  it("takes a weight that is not a multiple of 0,5, stores it as typed and prices it exactly [weight-input/AC-1] [weight-input/AC-2]", async () => {
    for (const weightKg of [2.35, 2.1, 7.77, 49.99]) {
      expect((await createOrder(db, budi, validInput({ weightKg }))).ok, String(weightKg)).toBe(true);
    }

    const [first] = await orders();
    expect(first).toMatchObject({ estimatedWeightKg: 2.35, pricePerKg: 7000, subtotal: 16450, total: 16450 });
    expect((await orders()).map((order) => order.estimatedWeightKg)).toEqual([2.35, 2.1, 7.77, 49.99]);
  });

  it("refuses a weight with a third decimal with a message that explains it [weight-input/AC-1]", async () => {
    expect(await createOrder(db, budi, validInput({ weightKg: 2.355 }))).toMatchObject({
      ok: false,
      field: "weightKg",
      message: "Berat paling banyak 2 angka di belakang koma, misalnya 2,35",
    });
  });

  it("accepts notes up to 500 characters and rejects longer ones [customer-ordering/AC-10]", async () => {
    expect((await createOrder(db, budi, validInput({ notes: "a".repeat(500) }))).ok).toBe(true);
    expect(await createOrder(db, budi, validInput({ notes: "a".repeat(501) }))).toMatchObject({
      ok: false,
      field: "notes",
      message: "Catatan maksimal 500 karakter",
    });
    expect((await createOrder(db, budi, validInput({ notes: "" }))).ok).toBe(true);
  });

  it("rejects unknown services", async () => {
    expect(await createOrder(db, budi, validInput({ service: "dry_clean" }))).toMatchObject({ ok: false, field: "service" });
  });
});

describe("createOrder: addresses [customer-ordering/AC-11]", () => {
  it("uses a saved address of the customer", async () => {
    const saved = await addAddress(db, budi.id, { label: "Kantor", detail: "Ruko Bekasi Square C-12, Tambun" });
    if (!saved.ok) throw new Error("setup failed");

    const result = await createOrder(db, budi, validInput({ address: { kind: "saved", savedId: saved.address.id } }));
    expect(result.ok).toBe(true);
    expect((await orders())[0].address).toEqual({ label: "Kantor", detail: "Ruko Bekasi Square C-12, Tambun" });
  });

  it("refuses another customer's saved address", async () => {
    const saved = await addAddress(db, siti.id, { label: "Rumah Siti", detail: "Jl. Melati No. 9, Tambun" });
    if (!saved.ok) throw new Error("setup failed");

    expect(await createOrder(db, budi, validInput({ address: { kind: "saved", savedId: saved.address.id } }))).toMatchObject({
      ok: false,
      error: "address_not_found",
    });
    expect(await orders()).toHaveLength(0);
  });

  it("saves a typed address to the profile only when asked", async () => {
    await createOrder(db, budi, validInput());
    expect(await listAddresses(db, budi.id)).toHaveLength(0);

    await createOrder(db, budi, validInput({ address: { ...newAddress, save: true } }));
    expect(await listAddresses(db, budi.id)).toMatchObject([{ label: "Rumah", detail: newAddress.detail }]);
  });

  it("still takes the order when the address book is full", async () => {
    for (let i = 0; i < MAX_ADDRESSES; i++) {
      await addAddress(db, budi.id, { label: `Alamat ${i}`, detail: "Jl. Contoh No. 1, Tambun" });
    }
    expect((await createOrder(db, budi, validInput({ address: { ...newAddress, save: true } }))).ok).toBe(true);
    expect(await listAddresses(db, budi.id)).toHaveLength(MAX_ADDRESSES);
  });

  it("validates a typed address", async () => {
    expect(await createOrder(db, budi, validInput({ address: { ...newAddress, detail: "x" } }))).toMatchObject({
      ok: false,
      field: "address",
    });
  });
});

describe("createOrder: who may order", () => {
  it("is for customers only", async () => {
    await seedAdmin(db, { phone: "081200000099", password: "admin-awal-1" });
    const admin = (await db.collection("users").findOne({ role: "admin" }))!;
    const adminUser: SessionUser = { id: admin._id.toHexString(), name: admin.name, phone: admin.phone, role: "admin" };

    expect(await createOrder(db, adminUser, validInput())).toMatchObject({ ok: false, error: "not_allowed" });
  });
});

describe("listOrders and getOrder [customer-ordering/AC-13] [customer-ordering/AC-15]", () => {
  it("lists the customer's own orders, newest first [customer-ordering/AC-13]", async () => {
    await createOrder(db, budi, validInput(), new Date("2026-10-07T01:00:00Z"));
    await createOrder(db, siti, validInput(), new Date("2026-10-07T02:00:00Z"));
    await createOrder(db, budi, validInput({ weightKg: 5 }), new Date("2026-10-07T03:00:00Z"));

    const mine = await listOrders(db, budi.id);
    expect(mine.map((o) => o.code)).toEqual(["AL-261007-003", "AL-261007-001"]);
    expect(await listOrders(db, "bukan-id")).toEqual([]);
  });

  it("shows only the latest 50", async () => {
    const docs = Array.from({ length: 55 }, (_, i) => ({
      code: `AL-X-${i}`,
      customer: { userId: new ObjectId(budi.id) },
      createdAt: new Date(2026, 0, 1, 0, i),
    }));
    await db.collection("orders").insertMany(docs);
    const list = await listOrders(db, budi.id);
    expect(list).toHaveLength(50);
    expect(list[0].code).toBe("AL-X-54");
  });

  it("hides other customers' orders as if they did not exist [customer-ordering/AC-15]", async () => {
    const made = await createOrder(db, siti, validInput());
    if (!made.ok) throw new Error("setup failed");

    expect(await getOrder(db, budi.id, made.code)).toBeNull();
    expect(await getOrder(db, siti.id, made.code)).toMatchObject({ code: made.code });
    expect(await listOrders(db, budi.id)).toHaveLength(0);
  });
});

describe("cancelOrder [customer-ordering/AC-14]", () => {
  it("cancels an order that is still waiting for pickup and records it in the history", async () => {
    const made = await createOrder(db, budi, validInput(), new Date("2026-10-07T01:00:00Z"));
    if (!made.ok) throw new Error("setup failed");

    expect(await cancelOrder(db, budi.id, made.code, new Date("2026-10-07T01:05:00Z"))).toEqual({ ok: true });
    const order = await getOrder(db, budi.id, made.code);
    expect(order?.status).toBe("dibatalkan");
    expect(order?.statusHistory.map((h) => h.status)).toEqual(["menunggu_jemput", "dibatalkan"]);
  });

  it("refuses once staff have started on it", async () => {
    const made = await createOrder(db, budi, validInput());
    if (!made.ok) throw new Error("setup failed");
    await db.collection("orders").updateOne({ code: made.code }, { $set: { status: "antre" } });

    expect(await cancelOrder(db, budi.id, made.code)).toMatchObject({ ok: false, error: "not_cancellable" });
    expect((await getOrder(db, budi.id, made.code))?.status).toBe("antre");
  });

  it("cannot cancel twice, or someone else's order, or a made-up code", async () => {
    const made = await createOrder(db, siti, validInput());
    if (!made.ok) throw new Error("setup failed");

    expect(await cancelOrder(db, budi.id, made.code)).toMatchObject({ ok: false, error: "not_found" });
    expect((await getOrder(db, siti.id, made.code))?.status).toBe("menunggu_jemput");

    expect((await cancelOrder(db, siti.id, made.code)).ok).toBe(true);
    expect(await cancelOrder(db, siti.id, made.code)).toMatchObject({ ok: false, error: "not_cancellable" });
    expect(await cancelOrder(db, siti.id, "AL-000000-999")).toMatchObject({ ok: false, error: "not_found" });
  });
});
