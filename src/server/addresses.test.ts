import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { addAddress, deleteAddress, listAddresses, MAX_ADDRESSES } from "./addresses";
import { registerCustomer, seedAdmin } from "./auth";
import { resetTestDb } from "./test-utils";

let db: Db;
let budi: string;
let siti: string;

async function newCustomer(name: string, phone: string): Promise<string> {
  const result = await registerCustomer(db, { name, phone, password: "rahasia123" });
  if (!result.ok) throw new Error("setup failed");
  return result.user.id;
}

beforeEach(async () => {
  db = await resetTestDb();
  budi = await newCustomer("Budi", "081200000010");
  siti = await newCustomer("Siti", "081200000011");
});

const home = { label: "Rumah", detail: "Jl. Mawar No. 5, RT 02/RW 03, Jatimulya" };
const office = { label: "Kantor", detail: "Ruko Bekasi Square Blok C-12, Tambun" };

describe("saved addresses [customer-ordering/AC-11]", () => {
  it("lets a customer keep several addresses and delete them one by one", async () => {
    const first = await addAddress(db, budi, home);
    const second = await addAddress(db, budi, office);
    if (!first.ok || !second.ok) throw new Error("expected ok");

    expect((await listAddresses(db, budi)).map((a) => a.label)).toEqual(["Rumah", "Kantor"]);

    expect(await deleteAddress(db, budi, first.address.id)).toBe(true);
    expect((await listAddresses(db, budi)).map((a) => a.label)).toEqual(["Kantor"]);
  });

  it("trims input and rejects empty or too-long labels and details", async () => {
    const trimmed = await addAddress(db, budi, { label: "  Rumah  ", detail: `  ${home.detail}  ` });
    expect(trimmed.ok && trimmed.address).toMatchObject(home);

    expect(await addAddress(db, budi, { label: " ", detail: home.detail })).toMatchObject({ ok: false, field: "label" });
    expect(await addAddress(db, budi, { label: "R".repeat(41), detail: home.detail })).toMatchObject({ ok: false, field: "label" });
    expect(await addAddress(db, budi, { label: "Rumah", detail: "x" })).toMatchObject({ ok: false, field: "detail" });
    expect(await addAddress(db, budi, { label: "Rumah", detail: "x".repeat(301) })).toMatchObject({ ok: false, field: "detail" });
    expect(await listAddresses(db, budi)).toHaveLength(1);
  });

  it(`stops at ${MAX_ADDRESSES} addresses`, async () => {
    for (let i = 0; i < MAX_ADDRESSES; i++) {
      expect((await addAddress(db, budi, { ...home, label: `Alamat ${i}` })).ok).toBe(true);
    }
    expect(await addAddress(db, budi, office)).toMatchObject({ ok: false });
    expect(await listAddresses(db, budi)).toHaveLength(MAX_ADDRESSES);
  });

  it("never touches another customer's addresses", async () => {
    const mine = await addAddress(db, budi, home);
    if (!mine.ok) throw new Error("expected ok");

    expect(await deleteAddress(db, siti, mine.address.id)).toBe(false);
    expect(await listAddresses(db, budi)).toHaveLength(1);
    expect(await listAddresses(db, siti)).toHaveLength(0);
  });

  it("is for customers only, not staff", async () => {
    await seedAdmin(db, { phone: "081200000099", password: "admin-awal-1" });
    const admin = await db.collection("users").findOne({ role: "admin" });
    const adminId = admin!._id.toHexString();

    expect(await addAddress(db, adminId, home)).toMatchObject({ ok: false });
  });

  it("ignores malformed user ids instead of throwing", async () => {
    expect(await addAddress(db, "bukan-id", home)).toMatchObject({ ok: false });
    expect(await deleteAddress(db, "bukan-id", "apa-saja")).toBe(false);
    expect(await listAddresses(db, "bukan-id")).toEqual([]);
  });
});
