import type { Metadata } from "next";
import { listAddresses } from "@/server/addresses";
import { getDb } from "@/server/db";
import { getPrices } from "@/server/settings";
import { requireCustomer } from "@/server/session";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Pesan laundry | Alen Laundry" };

export default async function OrderPage() {
  const user = await requireCustomer("/pesan");
  const db = await getDb();
  const [prices, addresses] = await Promise.all([getPrices(db), listAddresses(db, user.id)]);

  return (
    <main className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pesan laundry</h1>
        <p className="mt-1 text-ink-soft">Kami jemput dan antar. Gratis jika lokasimu dalam 5 km dari Alen Laundry.</p>
      </div>
      <OrderForm prices={prices} addresses={addresses} />
    </main>
  );
}
