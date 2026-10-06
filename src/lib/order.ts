import { z } from "zod";
import { SERVICES, weightSchema } from "./pricing";

export const MAX_NOTES_LENGTH = 500;
/** Worse than this and the pin could be in the wrong zone, so we ask for a retry. */
export const MAX_ACCURACY_M = 300;

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().min(0),
});

export const orderInputSchema = z.object({
  service: z.enum(SERVICES, { error: "Pilih jenis layanan" }),
  weightKg: weightSchema,
  address: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("saved"), savedId: z.string().min(1) }),
    z.object({
      kind: z.literal("new"),
      label: z.string().trim().min(1, "Isi nama alamat, misalnya Rumah").max(40, "Nama alamat maksimal 40 huruf"),
      detail: z
        .string()
        .trim()
        .min(5, "Tulis alamat lengkap agar driver mudah menemukan")
        .max(300, "Alamat maksimal 300 huruf"),
      save: z.boolean(),
    }),
  ]),
  location: locationSchema.nullable(),
  notes: z.string().trim().max(MAX_NOTES_LENGTH, `Catatan maksimal ${MAX_NOTES_LENGTH} karakter`),
});

export type OrderInput = z.input<typeof orderInputSchema>;

export type OrderError =
  | "validation"
  | "location_required"
  | "location_inaccurate"
  | "out_of_range"
  | "address_not_found"
  | "not_allowed";

export const ORDER_MESSAGES = {
  location_required: "Lokasi belum terdeteksi. Aktifkan GPS dan izinkan akses lokasi di browser, lalu coba lagi.",
  location_inaccurate: (accuracyM: number) =>
    `Lokasi kurang akurat (sekitar ${Math.round(accuracyM)} m). Coba lagi di dekat jendela atau di luar ruangan.`,
  out_of_range: (distanceKm: string) =>
    `Lokasimu ${distanceKm} dari Alen Laundry, di luar area layanan (maksimal 10 km).`,
  address_not_found: "Alamat tersimpan tidak ditemukan. Pilih alamat lain atau tulis alamat baru.",
  not_allowed: "Hanya akun pelanggan yang bisa membuat pesanan.",
} as const;
