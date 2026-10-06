import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatKg, formatRupiah } from "@/lib/format";
import { SERVICE_LABELS } from "@/lib/pricing";
import { getDb } from "@/server/db";
import { listOrders } from "@/server/orders";
import { requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "Pesanan saya | Alen Laundry" };

export default async function MyOrdersPage() {
  const user = await requireCustomer("/pesanan");
  const orders = await listOrders(await getDb(), user.id);

  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-bold">Pesanan saya</h1>

      {orders.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-dashed border-line p-6 text-center">
          <p className="font-semibold">Belum ada pesanan</p>
          <p className="text-ink-soft">Pesan laundry pertamamu, kami jemput dari rumah.</p>
          <Link
            href="/pesan"
            className="press inline-flex min-h-12 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-strong"
          >
            Pesan laundry
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li key={order.code}>
              <Link
                href={`/pesanan/${order.code}`}
                className="press block rounded-2xl border border-line bg-surface p-4 hover:border-brand"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-mono text-sm font-semibold">{order.code}</p>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-2 font-semibold">
                  {SERVICE_LABELS[order.service]} · {formatKg(order.finalWeightKg ?? order.estimatedWeightKg)}
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-3 text-sm text-ink-soft">
                  <span>{formatDateTime(order.createdAt)}</span>
                  <span className="font-mono font-semibold text-ink">{formatRupiah(order.total)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
