import type { Metadata } from "next";
import Link from "next/link";
import { ORDER_STATUSES, STATUS_LABELS, type OrderStatus } from "@/lib/status";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { listOrdersForStaff } from "@/server/staff-orders";
import { OrderRow } from "../order-row";

export const metadata: Metadata = { title: "Semua pesanan | Alen Laundry" };

export default async function AllOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireStaff("/internal/pesanan");
  const { status } = await searchParams;
  const selected = ORDER_STATUSES.find((value) => value === status) as OrderStatus | undefined;

  const orders = await listOrdersForStaff(await getDb(), user, { statuses: selected ? [selected] : undefined, limit: 100 });

  const chip = (active: boolean) =>
    `press flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
      active ? "border-brand bg-brand text-white" : "border-line bg-surface hover:bg-brand-wash"
    }`;

  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-bold">Semua pesanan</h1>

      <nav aria-label="Saring menurut status" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2 pb-1">
          <li>
            <Link href="/internal/pesanan" aria-current={!selected ? "true" : undefined} className={chip(!selected)}>
              Semua
            </Link>
          </li>
          {ORDER_STATUSES.map((value) => (
            <li key={value}>
              <Link
                href={`/internal/pesanan?status=${value}`}
                aria-current={selected === value ? "true" : undefined}
                className={chip(selected === value)}
              >
                {STATUS_LABELS[value]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {orders.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">
          {selected ? `Tidak ada pesanan dengan status "${STATUS_LABELS[selected]}".` : "Belum ada pesanan."}
        </p>
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            {orders.length === 100 ? "100 pesanan terbaru." : `${orders.length} pesanan.`}
          </p>
          <ul className="space-y-3">
            {orders.map((order) => (
              <li key={order.code}>
                <OrderRow order={order} />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
