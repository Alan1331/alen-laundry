export type LatLng = { lat: number; lng: number };

// Google Maps pin for Alen Laundry, Jatimulya, Tambun Selatan.
export const LAUNDRY_LOCATION: LatLng = { lat: -6.2753613, lng: 107.026048 };

export const FREE_RADIUS_M = 5000;
export const MAX_RADIUS_M = 10000;

const EARTH_RADIUS_M = 6371008.8;

/** Straight-line (haversine) distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}
