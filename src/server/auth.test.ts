import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { homePathFor, internalRedirect, safeNextPath } from "@/lib/roles";
import { DEFAULT_PRICES } from "@/lib/pricing";
import {
  destroySession,
  getUserByToken,
  loginWithPassword,
  registerCustomer,
  seedAdmin,
} from "./auth";
import { getPrices, seedPrices } from "./settings";
import { resetTestDb } from "./test-utils";

let db: Db;
beforeEach(async () => {
  db = await resetTestDb();
});

const budi = { name: "Budi Santoso", phone: "0812-3456-7890", password: "rahasia123" };

describe("registerCustomer", () => {
  it("creates a customer with a normalised number and a working session [customer-ordering/AC-1]", async () => {
    const result = await registerCustomer(db, budi);
    if (!result.ok) throw new Error("expected ok");

    expect(result.user).toMatchObject({ name: "Budi Santoso", phone: "6281234567890", role: "customer" });
    expect(await getUserByToken(db, result.token)).toEqual(result.user);
  });

  it("never stores the password or the raw session token [customer-ordering/AC-1]", async () => {
    const result = await registerCustomer(db, budi);
    if (!result.ok) throw new Error("expected ok");

    const stored = JSON.stringify(await db.collection("users").find().toArray());
    expect(stored).not.toContain(budi.password);
    expect(JSON.stringify(await db.collection("sessions").find().toArray())).not.toContain(result.token);
  });

  it("rejects a number that is already registered, in any format [customer-ordering/AC-1]", async () => {
    await registerCustomer(db, budi);
    const again = await registerCustomer(db, { ...budi, name: "Orang Lain", phone: "+62 812 3456 7890" });

    expect(again).toMatchObject({ ok: false, error: "phone_taken", message: "Nomor ini sudah terdaftar" });
    expect(await db.collection("users").countDocuments()).toBe(1);
  });

  it("rejects short passwords, bad numbers and short names [customer-ordering/AC-1]", async () => {
    expect(await registerCustomer(db, { ...budi, password: "pendek" })).toMatchObject({
      ok: false,
      field: "password",
    });
    expect(await registerCustomer(db, { ...budi, phone: "12345" })).toMatchObject({
      ok: false,
      field: "phone",
    });
    expect(await registerCustomer(db, { ...budi, name: " B " })).toMatchObject({ ok: false, field: "name" });
    expect(await db.collection("users").countDocuments()).toBe(0);
  });
});

describe("loginWithPassword", () => {
  it("signs in with the right number (any format) and password [customer-ordering/AC-2]", async () => {
    await registerCustomer(db, budi);
    const result = await loginWithPassword(db, { phone: "081234567890", password: budi.password });

    expect(result.ok).toBe(true);
    if (result.ok) expect(await getUserByToken(db, result.token)).toMatchObject({ phone: "6281234567890" });
  });

  it("gives one generic error for a wrong password and for an unknown number [customer-ordering/AC-2]", async () => {
    await registerCustomer(db, budi);
    const wrongPassword = await loginWithPassword(db, { phone: budi.phone, password: "salah-salah" });
    const unknownNumber = await loginWithPassword(db, { phone: "081111111111", password: budi.password });

    expect(wrongPassword).toEqual(unknownNumber);
    expect(wrongPassword).toMatchObject({ ok: false, message: "Nomor atau kata sandi salah" });
  });
});

describe("sessions", () => {
  it("stop working after logout or expiry [customer-ordering/AC-2]", async () => {
    const result = await registerCustomer(db, budi);
    if (!result.ok) throw new Error("expected ok");

    await destroySession(db, result.token);
    expect(await getUserByToken(db, result.token)).toBeNull();

    const second = await loginWithPassword(db, { phone: budi.phone, password: budi.password });
    if (!second.ok) throw new Error("expected ok");
    await db.collection("sessions").updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await getUserByToken(db, second.token)).toBeNull();
  });

  it("are not valid for made-up tokens [customer-ordering/AC-16]", async () => {
    expect(await getUserByToken(db, "bukan-token-asli")).toBeNull();
  });
});

describe("where roles land and where they may go next [customer-ordering/AC-2] [customer-ordering/AC-16]", () => {
  it("sends staff to /internal and customers to /pesanan", () => {
    expect(homePathFor("customer")).toBe("/pesanan");
    for (const role of ["employee", "driver", "admin"] as const) expect(homePathFor(role)).toBe("/internal");
  });

  it("only follows same-site relative next paths", () => {
    expect(safeNextPath("/pesan")).toBe("/pesan");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "", null, undefined]) {
      expect(safeNextPath(bad)).toBeNull();
    }
  });
});

describe("seedAdmin [customer-ordering/AC-18]", () => {
  it("creates the first admin once and never overwrites it", async () => {
    expect(await seedAdmin(db, { phone: "081200000001", password: "admin-awal-1" })).toBe(true);
    expect(await seedAdmin(db, { phone: "081200000002", password: "admin-lain-2" })).toBe(false);

    const admins = await db.collection("users").find({ role: "admin" }).toArray();
    expect(admins).toHaveLength(1);
    expect(admins[0].phone).toBe("6281200000001");

    const login = await loginWithPassword(db, { phone: "081200000001", password: "admin-awal-1" });
    expect(login.ok && login.user.role).toBe("admin");
  });
});

describe("price settings [customer-ordering/AC-17]", () => {
  it("fall back to defaults when nothing is stored", async () => {
    expect(await getPrices(db)).toEqual(DEFAULT_PRICES);
  });

  it("seed stores the defaults once and keeps admin changes", async () => {
    expect(await seedPrices(db)).toBe(true);
    await db.collection("settings").updateOne({ _id: "prices" as never }, { $set: { washPerKg: 6500 } });

    expect(await seedPrices(db)).toBe(false);
    expect(await getPrices(db)).toEqual({ ...DEFAULT_PRICES, washPerKg: 6500 });
  });
});

describe("who may open internal pages [staff-workflow/AC-1]", () => {
  it("sends visitors who are not signed in to sign in, and back afterwards", () => {
    expect(internalRedirect(null, "/internal/pesanan")).toBe("/masuk?next=%2Finternal%2Fpesanan");
  });

  it("sends customers to their own orders", () => {
    expect(internalRedirect({ role: "customer" }, "/internal")).toBe("/pesanan");
    expect(internalRedirect({ role: "customer" }, "/internal/harga", ["admin"])).toBe("/pesanan");
  });

  it("lets any staff into general pages, and the admin into everything", () => {
    for (const role of ["employee", "driver", "admin"] as const) {
      expect(internalRedirect({ role }, "/internal")).toBeNull();
    }
    expect(internalRedirect({ role: "admin" }, "/internal/harga", ["admin"])).toBeNull();
    expect(internalRedirect({ role: "admin" }, "/internal/anything", ["driver"])).toBeNull();
  });

  it("keeps employees and drivers out of admin-only pages", () => {
    for (const path of ["/internal/harga", "/internal/staf"]) {
      expect(internalRedirect({ role: "employee" }, path, ["admin"])).toBe("/internal");
      expect(internalRedirect({ role: "driver" }, path, ["admin"])).toBe("/internal");
    }
  });
});

