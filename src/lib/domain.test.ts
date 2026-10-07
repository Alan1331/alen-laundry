import { describe, it, expect } from "vitest";
import { distanceMeters, LAUNDRY_LOCATION } from "./geo";
import { DEFAULT_PRICES, quote, weightSchema } from "./pricing";
import { normalizePhone } from "./phone";
import { cleanWeightText, formatKm, formatRupiah } from "./format";
import { parseWeightText, stepWeightText } from "./weight";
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

describe("weightSchema [weight-input/AC-1]", () => {
  it("accepts 2 to 50 kg with up to 2 decimals, not only steps of 0,5", () => {
    for (const kg of [2, 2.1, 2.35, 2.5, 3.75, 7, 7.5, 49.99, 50]) {
      expect(weightSchema.safeParse(kg).success, String(kg)).toBe(true);
    }
  });

  it("rejects under 2, over 50, more than 2 decimals and non-numbers", () => {
    for (const kg of [0, 1.5, 1.99, 50.01, 50.5, 2.345, 2.001, NaN, Infinity]) {
      expect(weightSchema.safeParse(kg).success, String(kg)).toBe(false);
    }
    expect(weightSchema.safeParse("2,5").success).toBe(false);
  });

  it("says what is wrong in Indonesian", () => {
    expect(weightSchema.safeParse(1).error?.issues[0].message).toBe("Berat minimal 2 kg");
    expect(weightSchema.safeParse(51).error?.issues[0].message).toBe("Berat maksimal 50 kg");
    expect(weightSchema.safeParse(2.345).error?.issues[0].message).toBe("Berat paling banyak 2 angka di belakang koma, misalnya 2,35");
  });
});

describe("a fractional weight [weight-input/AC-2]", () => {
  it("is priced as weight times price per kg, rounded to whole rupiah", () => {
    expect(quote({ service: "cuci_setrika", weightKg: 2.35, distanceM: 1000 }, P)).toMatchObject({ subtotal: 16450, total: 16450 });
    expect(quote({ service: "cuci", weightKg: 2.33, distanceM: 1000 }, P)).toMatchObject({ subtotal: 11650 });
    expect(quote({ service: "cuci", weightKg: 3.37, distanceM: 7200 }, P)).toMatchObject({ subtotal: 16850, deliveryFee: 19000, total: 35850 });
  });
});

describe("weight text [weight-input/AC-3] [weight-input/AC-4]", () => {
  it("turns a dot into the Indonesian comma and drops everything else that is not a digit [weight-input/AC-3]", () => {
    expect(cleanWeightText("2.5")).toBe("2,5");
    expect(cleanWeightText("2,5")).toBe("2,5");
    expect(cleanWeightText("2.35 kg")).toBe("2,35");
    expect(cleanWeightText("abc")).toBe("");
    expect(cleanWeightText("")).toBe("");
    expect(cleanWeightText("12")).toBe("12");
  });

  it("keeps only the first comma and allows a trailing comma while typing [weight-input/AC-3]", () => {
    expect(cleanWeightText("2,5,3")).toBe("2,53");
    expect(cleanWeightText("2..5")).toBe("2,5");
    expect(cleanWeightText("2,")).toBe("2,");
    expect(cleanWeightText(",5")).toBe(",5");
    expect(cleanWeightText("-3")).toBe("3");
  });

  it("reads comma and dot alike, and blank as not a number [weight-input/AC-1]", () => {
    expect(parseWeightText("2,35")).toBe(2.35);
    expect(parseWeightText("2.35")).toBe(2.35);
    expect(parseWeightText(" 3 ")).toBe(3);
    expect(parseWeightText(",5")).toBe(0.5);
    expect(parseWeightText("")).toBeNaN();
    expect(parseWeightText("dua")).toBeNaN();
  });

  it("steps by 0,5 without floating-point leftovers and stays within 2 and 50 [weight-input/AC-4]", () => {
    expect(stepWeightText("2,35", 0.5)).toBe("2,85");
    expect(stepWeightText("2,3", 0.5)).toBe("2,8");
    expect(stepWeightText("2,1", 0.5)).toBe("2,6");
    expect(stepWeightText("4,95", 0.5)).toBe("5,45");
    expect(stepWeightText("2", -0.5)).toBe("2");
    expect(stepWeightText("2,3", -0.5)).toBe("2");
    expect(stepWeightText("50", 0.5)).toBe("50");
    expect(stepWeightText("49,9", 0.5)).toBe("50");
  });

  it("starts from the minimum when the box is blank or invalid [weight-input/AC-4]", () => {
    expect(stepWeightText("", 0.5)).toBe("2,5");
    expect(stepWeightText("abc", 0.5)).toBe("2,5");
    expect(stepWeightText("999", -0.5)).toBe("2");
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

