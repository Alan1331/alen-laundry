import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { getUserByToken, loginWithPassword, registerCustomer, type SessionUser } from "./auth";
import { createStaff, listStaff, setStaffActive } from "./staff";
import { createTestUser, resetTestDb } from "./test-utils";

let db: Db;
let admin: SessionUser;

const input = { name: "Dewi Karyawan", phone: "0812-0000-0060", role: "employee", password: "sandi-awal-1" };

beforeEach(async () => {
  db = await resetTestDb();
  admin = await createTestUser(db, "admin", "081200000061");
});

describe("createStaff [staff-workflow/AC-15]", () => {
  it("creates employees, drivers and admins who can sign in and land on the right role", async () => {
    for (const [index, role] of (["employee", "driver", "admin"] as const).entries()) {
      const phone = `08120000007${index}`;
      expect(await createStaff(db, admin, { ...input, phone, role })).toEqual({ ok: true });

      const login = await loginWithPassword(db, { phone, password: input.password });
      expect(login.ok && login.user).toMatchObject({ role, phone: "62" + phone.slice(1), name: "Dewi Karyawan" });
    }
  });

  it("refuses a phone number that is already used, by staff or by a customer", async () => {
    expect(await createStaff(db, admin, input)).toEqual({ ok: true });
    expect(await createStaff(db, admin, { ...input, phone: "+62 812 0000 0060" })).toMatchObject({
      ok: false,
      error: "phone_taken",
      field: "phone",
    });

    await registerCustomer(db, { name: "Budi", phone: "081200000080", password: "rahasia123" });
    expect(await createStaff(db, admin, { ...input, phone: "081200000080" })).toMatchObject({ ok: false, error: "phone_taken" });
    expect(await db.collection("users").countDocuments()).toBe(3);
  });

  it("validates name, phone, role and password", async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ ...input, name: "D" }, "name"],
      [{ ...input, phone: "12345" }, "phone"],
      [{ ...input, role: "customer" }, "role"],
      [{ ...input, role: "superadmin" }, "role"],
      [{ ...input, password: "pendek" }, "password"],
    ];
    for (const [body, field] of cases) {
      expect(await createStaff(db, admin, body), JSON.stringify(body)).toMatchObject({ ok: false, error: "validation", field });
    }
    expect(await db.collection("users").countDocuments()).toBe(1);
  });
});

describe("deactivating and reactivating [staff-workflow/AC-16]", () => {
  async function newDriver() {
    await createStaff(db, admin, { ...input, role: "driver" });
    const login = await loginWithPassword(db, { phone: input.phone, password: input.password });
    if (!login.ok) throw new Error("setup failed");
    return login;
  }

  it("blocks sign-in, ends open sessions, and can be undone", async () => {
    const driver = await newDriver();

    expect(await setStaffActive(db, admin, driver.user.id, false)).toEqual({ ok: true });

    expect(await getUserByToken(db, driver.token)).toBeNull();
    expect(await loginWithPassword(db, { phone: input.phone, password: input.password })).toMatchObject({
      ok: false,
      error: "inactive",
    });
    expect((await listStaff(db, admin)).find((m) => m.id === driver.user.id)?.active).toBe(false);

    expect(await setStaffActive(db, admin, driver.user.id, true)).toEqual({ ok: true });
    expect((await loginWithPassword(db, { phone: input.phone, password: input.password })).ok).toBe(true);
  });

  it("does not reveal that an account is switched off when the password is wrong", async () => {
    const driver = await newDriver();
    await setStaffActive(db, admin, driver.user.id, false);

    expect(await loginWithPassword(db, { phone: input.phone, password: "salah-salah-1" })).toMatchObject({
      error: "invalid_credentials",
    });
  });

  it("stops a session that was already open even without the cleanup", async () => {
    const driver = await newDriver();
    await db.collection("users").updateOne({ phone: driver.user.phone }, { $set: { active: false } });
    expect(await getUserByToken(db, driver.token)).toBeNull();
  });

  it("won't let an admin deactivate themselves, but may reactivate", async () => {
    expect(await setStaffActive(db, admin, admin.id, false)).toMatchObject({ ok: false, error: "self" });
    expect((await loginWithPassword(db, { phone: admin.phone, password: "rahasia123" })).ok).toBe(true);
    expect(await setStaffActive(db, admin, admin.id, true)).toEqual({ ok: true });
  });

  it("only applies to staff accounts that exist", async () => {
    const made = await registerCustomer(db, { name: "Budi", phone: "081200000081", password: "rahasia123" });
    if (!made.ok) throw new Error("setup failed");

    expect(await setStaffActive(db, admin, made.user.id, false)).toMatchObject({ ok: false, error: "not_found" });
    expect(await setStaffActive(db, admin, "bukan-id", false)).toMatchObject({ ok: false, error: "not_found" });
    expect(await setStaffActive(db, admin, "64b7f0f0f0f0f0f0f0f0f0f0", false)).toMatchObject({ ok: false, error: "not_found" });
    expect((await loginWithPassword(db, { phone: "081200000081", password: "rahasia123" })).ok).toBe(true);
  });
});

describe("only admins manage staff [staff-workflow/AC-17]", () => {
  it("refuses employees, drivers and customers, and shows them no staff list", async () => {
    const target = await createTestUser(db, "driver", "081200000090");

    for (const [index, role] of (["employee", "driver", "customer"] as const).entries()) {
      const user = await createTestUser(db, role, `08120000009${index + 1}`);
      expect(await createStaff(db, user, input)).toMatchObject({ ok: false, error: "forbidden" });
      expect(await setStaffActive(db, user, target.id, false)).toMatchObject({ ok: false, error: "forbidden" });
      expect(await listStaff(db, user)).toEqual([]);
    }
    expect((await loginWithPassword(db, { phone: target.phone, password: "rahasia123" })).ok).toBe(true);
    expect(await db.collection("users").countDocuments({ phone: "6281200000060" })).toBe(0);
  });
});

describe("accounts saved before the active flag [staff-workflow/AC-19]", () => {
  it("count as active and appear in the staff list as active", async () => {
    const old = await createTestUser(db, "employee", "081200000095"); // inserted without an `active` field

    expect(await db.collection("users").findOne({ phone: old.phone })).not.toHaveProperty("active");
    expect((await loginWithPassword(db, { phone: old.phone, password: "rahasia123" })).ok).toBe(true);
    expect((await listStaff(db, admin)).find((m) => m.id === old.id)?.active).toBe(true);
  });
});
