import { z } from "zod";
import { normalizePhone } from "./phone";
import { SERVICES } from "./pricing";
import { finalWeightSchema } from "./staff";

export const MAX_NOTA_REF_LENGTH = 30;

/** Orders can be dated up to this many days back (for notas written earlier and entered later). */
export const MAX_NOTA_AGE_DAYS = 365;

/** What an employee confirms after reading a paper nota. Blank text fields mean "none". */
export const offlineInputSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 huruf").max(60, "Nama maksimal 60 huruf"),
  phone: z.string().transform((value, ctx) => {
    const text = value.trim();
    if (text === "") return "";
    const phone = normalizePhone(text);
    if (!phone) ctx.addIssue({ code: "custom", message: "Nomor WhatsApp tidak valid. Kosongkan jika tidak ada." });
    return phone ?? "";
  }),
  service: z.enum(SERVICES, { error: "Pilih jenis layanan" }),
  weightKg: finalWeightSchema,
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter"),
  /** The total written on the paper, if it was read. Only recorded, never used for the price. */
  paperTotal: z
    .number({ error: "Total di nota harus angka" })
    .int("Total di nota harus bilangan bulat")
    .min(0, "Total di nota tidak boleh negatif")
    .max(10_000_000, "Total di nota terlalu besar")
    .nullable(),
  notaRef: z.string().trim().max(MAX_NOTA_REF_LENGTH, `Nomor nota maksimal ${MAX_NOTA_REF_LENGTH} karakter`),
  /** yyyy-mm-dd, or "" for today. */
  notaDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Tanggal nota tidak valid"),
  paid: z.boolean(),
});

export type OfflineInput = z.input<typeof offlineInputSchema>;
