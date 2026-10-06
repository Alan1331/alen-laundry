import { describe, it, expect } from "vitest";
import { distanceMeters, LAUNDRY_LOCATION } from "./geo";
import { DEFAULT_PRICES, quote, weightSchema } from "./pricing";
import { normalizePhone } from "./phone";
import { formatKm, formatRupiah } from "./format";
import { sectionsFor } from "./workflow";

const P = DEFAULT_PRICES;
const wash = (distanceM: number, weightKg = 3) =>
  quote({ service: "cuci", weightKg, distanceM }, P);

describe("distanceMeters", () => {
  it("is 0 for the same point and ~111 km per degree of latitude", () => {
    expect(distanceMeters(LAUNDRY_LOCATION, LAUNDRY_LOCATION)).toBe(0);
    const d = distanceMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(111100);
    expect(d).toBeLessThan(111300);
  });
});

describe("quote", () => {
  it("is free up to and including 5 km [customer-ordering/AC-3]", () => {
    expect(wash(0)).toMatchObject({ zone: "free", deliveryFee: 0 });
    expect(wash(5000)).toMatchObject({ zone: "free", deliveryFee: 0 });
  });

  it("charges starter + per started km between 5 and 10 km [customer-ordering/AC-4]", () => {
    expect(wash(5001)).toMatchObject({ zone: "paid", deliveryFee: 13000 });
    expect(wash(5400)).toMatchObject({ deliveryFee: 13000 });
    expect(wash(7200)).toMatchObject({ deliveryFee: 19000 });
    expect(wash(10000)).toMatchObject({ zone: "paid", deliveryFee: 25000 });
  });

  it("refuses beyond 10 km [customer-ordering/AC-5]", () => {
    expect(wash(10001)).toEqual({ zone: "out" });
  });

  it("prices by service and adds the delivery fee to the total [customer-ordering/AC-9]", () => {
    const q = quote({ service: "cuci_setrika", weightKg: 2.5, distanceM: 7200 }, P);
    expect(q).toMatchObject({ pricePerKg: 7000, subtotal: 17500, deliveryFee: 19000, total: 36500 });
    expect(quote({ service: "setrika", weightKg: 2, distanceM: 100 }, P)).toMatchObject({
      subtotal: 10000,
      total: 10000,
    });
  });

  it("uses the prices it is given, not defaults [customer-ordering/AC-9]", () => {
    const q = quote(
      { service: "cuci", weightKg: 2, distanceM: 6000 },
      { ...P, washPerKg: 6000, deliveryStarter: 8000, deliveryPerKm: 2000 },
    );
    expect(q).toMatchObject({ subtotal: 12000, deliveryFee: 10000, total: 22000 });
  });
});

describe("weightSchema", () => {
  it("accepts 2 to 50 kg in 0,5 steps [customer-ordering/AC-8]", () => {
    for (const kg of [2, 2.5, 7, 50]) expect(weightSchema.safeParse(kg).success).toBe(true);
  });

  it("rejects under 2, over 50, and off-step values [customer-ordering/AC-8]", () => {
    for (const kg of [0, 1.5, 1.99, 50.5, 2.3, NaN]) {
      expect(weightSchema.safeParse(kg).success).toBe(false);
    }
    expect(weightSchema.safeParse(1).error?.issues[0].message).toBe("Berat minimal 2 kg");
  });
});

describe("normalizePhone", () => {
  it("normalises local and international formats to 628… [customer-ordering/AC-1]", () => {
    const inputs = ["081234567890", "0812-3456-7890", "+62 812 3456 7890", "6281234567890", "81234567890"];
    for (const input of inputs) expect(normalizePhone(input)).toBe("6281234567890");
  });

  it("rejects things that are not Indonesian mobile numbers [customer-ordering/AC-1]", () => {
    for (const input of ["", "abc", "0212345678", "0812", "628123456789012345", "+1 415 555 0100"]) {
      expect(normalizePhone(input)).toBeNull();
    }
  });
});

describe("formatting", () => {
  it("formats rupiah with dots and distances with a decimal comma", () => {
    expect(formatRupiah(19000)).toBe("Rp19.000");
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(1250000)).toBe("Rp1.250.000");
    expect(formatKm(7200)).toBe("7,2 km");
  });
});

describe("task lists by role [staff-workflow/AC-11]", () => {
  const statuses = (role: "employee" | "driver" | "admin") => sectionsFor(role).map((section) => section.status);

  it("shows each role its own work, and the admin all of it, in the order the laundry moves", () => {
    expect(statuses("driver")).toEqual(["menunggu_jemput", "siap_antar", "diantar"]);
    expect(statuses("employee")).toEqual(["antre", "diproses"]);
    expect(statuses("admin")).toEqual(["menunggu_jemput", "antre", "diproses", "siap_antar", "diantar"]);
  });
});

