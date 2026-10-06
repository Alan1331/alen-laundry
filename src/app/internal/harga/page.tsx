import type { Metadata } from "next";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { getPrices } from "@/server/settings";
import { PriceForm } from "./price-form";

export const metadata: Metadata = { title: "Harga | Alen Laundry" };

export default async function PricesPage() {
  await requireStaff("/internal/harga", ["admin"]);
  const prices = await getPrices(await getDb());

  return (
    <main className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Harga</h1>
        <p className="mt-1 text-ink-soft">Perubahan berlaku untuk pesanan baru. Pesanan yang sudah masuk tidak berubah.</p>
      </div>
      <PriceForm prices={prices} />
    </main>
  );
}
