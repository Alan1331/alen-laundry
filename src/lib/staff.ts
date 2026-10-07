import { z } from "zod";
import { formatRupiah } from "./format";
import { normalizePhone } from "./phone";
import { DECIMALS_MESSAGE, hasAllowedDecimals } from "./pricing";

export const MIN_FINAL_WEIGHT_KG = 2;
export const MAX_FINAL_WEIGHT_KG = 100;

/** Scale reading: 2 to 100 kg, up to 2 decimals like the customer's estimate. */
export const finalWeightSchema = z
  .number({ error: "Isi berat hasil timbangan" })
  .min(MIN_FINAL_WEIGHT_KG, `Berat minimal ${MIN_FINAL_WEIGHT_KG} kg (batas minimum pesanan)`)
  .max(MAX_FINAL_WEIGHT_KG, `Berat maksimal ${MAX_FINAL_WEIGHT_KG} kg`)
  .refine(hasAllowedDecimals, DECIMALS_MESSAGE);

const money = (min: number, label: string) =>
  z
    .number({ error: `Isi ${label}` })
    .int(`${label} harus bilangan bulat (tanpa koma)`)
    .min(min, `${label} minimal ${formatRupiah(min)}`)
    .max(1_000_000, `${label} maksimal Rp1.000.000`);

export const pricesSchema = z.object({
  washPerKg: money(1000, "Harga cuci per kg"),
  ironPerKg: money(1000, "Harga setrika per kg"),
  washIronPerKg: money(1000, "Harga cuci & setrika per kg"),
  deliveryStarter: money(1000, "Ongkos antar awal"),
  deliveryPerKm: money(0, "Ongkos antar tambahan per km"),
});

export const STAFF_ROLE_OPTIONS = ["employee", "driver", "admin"] as const;

export const ROLE_LABELS = {
  customer: "Pelanggan",
  employee: "Karyawan",
  driver: "Driver",
  admin: "Admin",
} as const;

export const staffInputSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 huruf").max(60, "Nama maksimal 60 huruf"),
  phone: z.string().transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) ctx.addIssue({ code: "custom", message: "Nomor WhatsApp tidak valid" });
    return phone ?? "";
  }),
  role: z.enum(STAFF_ROLE_OPTIONS, { error: "Pilih peran" }),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(100, "Kata sandi terlalu panjang"),
});
