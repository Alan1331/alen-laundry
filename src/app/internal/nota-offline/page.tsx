import type { Metadata } from "next";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { getPrices } from "@/server/settings";
import { OfflineFlow } from "./offline-flow";

export const metadata: Metadata = { title: "Nota offline | Alen Laundry" };

export default async function OfflineReceiptPage() {
  await requireStaff("/internal/nota-offline", ["employee"]);
  const prices = await getPrices(await getDb());

  return (
    <main className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Catat nota offline</h1>
        <p className="mt-1 text-ink-soft">
          Untuk pelanggan yang datang langsung. Foto nota kertasnya, periksa hasil bacaannya, lalu simpan.
        </p>
      </div>
      <OfflineFlow prices={prices} />
    </main>
  );
}
