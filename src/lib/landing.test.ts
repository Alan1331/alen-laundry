import { describe, expect, it } from "vitest";
import { BUSINESS, fullAddress, mapsUrl, whatsappLink } from "./business";
import { LAUNDRY_LOCATION } from "./geo";
import { DEFAULT_PRICES } from "./pricing";
import { feeRule, headerLinkFor, jsonLd, priceRows } from "./landing";

describe("price list and fee rule [landing-page/AC-1]", () => {
  it("shows the three services at the prices it is given", () => {
    expect(priceRows(DEFAULT_PRICES)).toEqual([
      { service: "cuci", label: "Cuci", perKg: "Rp5.000" },
      { service: "setrika", label: "Setrika", perKg: "Rp5.000" },
      { service: "cuci_setrika", label: "Cuci & Setrika", perKg: "Rp7.000" },
    ]);

    const changed = { ...DEFAULT_PRICES, washPerKg: 6500, washIronPerKg: 8000 };
    expect(priceRows(changed).map((row) => row.perKg)).toEqual(["Rp6.500", "Rp5.000", "Rp8.000"]);
  });

  it("describes the delivery rule from the settings, with an example that matches the real quote", () => {
    expect(feeRule(DEFAULT_PRICES)).toEqual({
      freeKm: 5,
      maxKm: 10,
      starter: "Rp10.000",
      perKm: "Rp3.000",
      exampleDistance: "7,2 km",
      exampleFee: "Rp19.000",
    });
    expect(feeRule({ ...DEFAULT_PRICES, deliveryStarter: 12000, deliveryPerKm: 3500 })).toMatchObject({
      starter: "Rp12.000",
      perKm: "Rp3.500",
      exampleFee: "Rp22.500",
    });
  });
});

describe("header link [landing-page/AC-2]", () => {
  it("fits who is looking", () => {
    expect(headerLinkFor(null)).toEqual({ href: "/masuk", label: "Masuk" });
    expect(headerLinkFor({ role: "customer" })).toEqual({ href: "/pesanan", label: "Pesanan saya" });
    for (const role of ["employee", "driver", "admin"] as const) {
      expect(headerLinkFor({ role })).toEqual({ href: "/internal", label: "Portal internal" });
    }
  });
});

describe("location [landing-page/AC-3]", () => {
  it("links to the same pin that delivery distance is measured from", () => {
    expect(BUSINESS.location).toEqual(LAUNDRY_LOCATION);
    expect(mapsUrl()).toContain(`${LAUNDRY_LOCATION.lat},${LAUNDRY_LOCATION.lng}`);
    expect(fullAddress()).toBe("Jatimulya, Kec. Tambun Selatan, Kabupaten Bekasi, Jawa Barat");
  });
});

describe("contact details only when configured [landing-page/AC-4]", () => {
  it("builds a wa.me link from a configured number in any format", () => {
    expect(whatsappLink("0812-3456-7890")).toBe("https://wa.me/6281234567890");
    expect(whatsappLink("+62 812 3456 7890")).toBe("https://wa.me/6281234567890");
  });

  it("gives nothing when there is no number or it is not valid", () => {
    expect(whatsappLink(null)).toBeNull();
    expect(whatsappLink("")).toBeNull();
    expect(whatsappLink("12345")).toBeNull();
  });

  it("ships with no number and no hours until the owner fills them in", () => {
    expect(BUSINESS.whatsapp).toBeNull();
    expect(BUSINESS.hours).toBeNull();
    expect(whatsappLink()).toBeNull();
  });
});

describe("structured data [landing-page/AC-5]", () => {
  it("describes the laundry with address and the same coordinates", () => {
    const data = jsonLd("https://alenlaundry.example");
    expect(data).toMatchObject({
      "@type": "LaundryOrDryCleaner",
      name: "Alen Laundry",
      url: "https://alenlaundry.example",
      address: { addressCountry: "ID", addressRegion: "Jawa Barat" },
      geo: { latitude: LAUNDRY_LOCATION.lat, longitude: LAUNDRY_LOCATION.lng },
      areaServed: { geoRadius: 10000 },
    });
    expect(data).not.toHaveProperty("openingHours");
  });
});
