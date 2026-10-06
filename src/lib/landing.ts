import { BUSINESS } from "./business";
import { formatKm, formatRupiah } from "./format";
import { FREE_RADIUS_M, MAX_RADIUS_M } from "./geo";
import { MIN_WEIGHT_KG, SERVICE_LABELS, SERVICES, pricePerKg, quote, type Prices, type Service } from "./pricing";
import { homePathFor, isStaff, type Role } from "./roles";

export const PAGE_TITLE = "Alen Laundry: laundry kiloan jemput antar di Tambun Selatan";
export const PAGE_DESCRIPTION =
  "Laundry kiloan di Jatimulya, Tambun Selatan, Bekasi. Pesan dari HP, kami jemput dan antar. Gratis jemput antar sampai 5 km.";

export type PriceRow = { service: Service; label: string; perKg: string };

/** The three services with today's price per kg, straight from the settings. */
export function priceRows(prices: Prices): PriceRow[] {
  return SERVICES.map((service) => ({
    service,
    label: SERVICE_LABELS[service],
    perKg: formatRupiah(pricePerKg(service, prices)),
  }));
}

/** The delivery rule in words and numbers, with one worked example from the real quote function. */
export function feeRule(prices: Prices) {
  const exampleDistanceM = 7200;
  const example = quote({ service: "cuci", weightKg: MIN_WEIGHT_KG, distanceM: exampleDistanceM }, prices);
  return {
    freeKm: FREE_RADIUS_M / 1000,
    maxKm: MAX_RADIUS_M / 1000,
    starter: formatRupiah(prices.deliveryStarter),
    perKm: formatRupiah(prices.deliveryPerKm),
    exampleDistance: formatKm(exampleDistanceM),
    exampleFee: example.zone === "paid" ? formatRupiah(example.deliveryFee) : null,
  };
}

/** The one link at the top right of the page. */
export function headerLinkFor(user: { role: Role } | null): { href: string; label: string } {
  if (!user) return { href: "/masuk", label: "Masuk" };
  return { href: homePathFor(user.role), label: isStaff(user.role) ? "Portal internal" : "Pesanan saya" };
}

/** Structured data for search engines. */
export function jsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "LaundryOrDryCleaner",
    name: BUSINESS.name,
    description: PAGE_DESCRIPTION,
    url: siteUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: BUSINESS.streetLine,
      addressLocality: `${BUSINESS.district}, ${BUSINESS.regency}`,
      addressRegion: BUSINESS.province,
      addressCountry: "ID",
    },
    geo: { "@type": "GeoCoordinates", latitude: BUSINESS.location.lat, longitude: BUSINESS.location.lng },
    areaServed: { "@type": "GeoCircle", geoMidpoint: { "@type": "GeoCoordinates", latitude: BUSINESS.location.lat, longitude: BUSINESS.location.lng }, geoRadius: MAX_RADIUS_M },
    ...(BUSINESS.hours ? { openingHours: BUSINESS.hours } : {}),
  };
}
