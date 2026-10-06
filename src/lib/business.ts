import { LAUNDRY_LOCATION, type LatLng } from "./geo";
import { normalizePhone } from "./phone";

type Business = {
  name: string;
  streetLine: string;
  district: string;
  regency: string;
  province: string;
  location: LatLng;
  /** Fill in (for example "0812 3456 7890") to show a WhatsApp button. Left null, nothing is shown. */
  whatsapp: string | null;
  /** Fill in (for example "Setiap hari, 07.00 sampai 20.00") to show opening hours. Left null, nothing is shown. */
  hours: string | null;
};

export const BUSINESS: Business = {
  name: "Alen Laundry",
  streetLine: "Jatimulya",
  district: "Kec. Tambun Selatan",
  regency: "Kabupaten Bekasi",
  province: "Jawa Barat",
  location: LAUNDRY_LOCATION,
  whatsapp: null,
  hours: null,
};

export function fullAddress(business: Business = BUSINESS): string {
  return `${business.streetLine}, ${business.district}, ${business.regency}, ${business.province}`;
}

/** Opens Google Maps on the exact pin used to measure delivery distance. */
export function mapsUrl(location: LatLng = BUSINESS.location): string {
  return `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`;
}

/** A wa.me link for a configured number, or null when there is no valid number. */
export function whatsappLink(number: string | null = BUSINESS.whatsapp): string | null {
  const phone = number ? normalizePhone(number) : null;
  return phone ? `https://wa.me/${phone}` : null;
}
