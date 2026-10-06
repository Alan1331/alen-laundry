import { z } from "zod";
import { isValidDay } from "./period";

export const EXPENSE_CATEGORIES = ["deterjen", "plastik", "utilitas", "bensin", "gaji", "perawatan", "lainnya"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  deterjen: "Deterjen dan pewangi",
  plastik: "Plastik dan kemasan",
  utilitas: "Listrik, air dan gas",
  bensin: "Bensin driver",
  gaji: "Gaji",
  perawatan: "Perawatan mesin",
  lainnya: "Lainnya",
};

export const MAX_EXPENSE_AMOUNT = 100_000_000;
export const MAX_EXPENSE_NOTE = 200;

export const expenseInputSchema = z.object({
  date: z.string().refine(isValidDay, "Tanggal tidak valid"),
  category: z.enum(EXPENSE_CATEGORIES, { error: "Pilih kategori" }),
  note: z.string().trim().max(MAX_EXPENSE_NOTE, `Catatan maksimal ${MAX_EXPENSE_NOTE} karakter`),
  amount: z
    .number({ error: "Isi jumlah pengeluaran" })
    .int("Jumlah harus bilangan bulat (tanpa koma)")
    .min(1, "Jumlah minimal Rp1")
    .max(MAX_EXPENSE_AMOUNT, "Jumlah terlalu besar"),
});

export type ExpenseInput = z.input<typeof expenseInputSchema>;
