import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatKg, formatRupiah } from "@/lib/format";
import { SERVICE_LABELS } from "@/lib/pricing";
import type { OrderDoc } from "@/server/orders";

/** One order in a staff list. The whole row is the link. */
export function OrderRow({ order }: { order: OrderDoc }) {
  return (
    <Link
      href={`/internal/pesanan/${order.code}`}
      className="press block rounded-2xl border border-line bg-surface p-4 hover:border-brand"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-sm font-semibold">{order.code}</p>
        <StatusBadge status={order.status} />
      </div>
      <p className="mt-2 font-semibold">{order.customer.name}</p>
      <p className="text-sm text-ink-soft">
        {SERVICE_LABELS[order.service]}, {order.finalWeightKg === null ? `±${formatKg(order.estimatedWeightKg)}` : formatKg(order.finalWeightKg)}
      </p>
      <p className="mt-1 truncate text-sm text-ink-soft">{order.address.detail}</p>
      <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-soft">{formatDateTime(order.createdAt)}</span>
        <span className="flex items-center gap-2">
          {order.paid && <span className="rounded-full bg-ok-wash px-2 py-0.5 text-xs font-semibold text-ok">Lunas</span>}
          <span className="font-mono font-semibold">{formatRupiah(order.total)}</span>
        </span>
      </div>
    </Link>
  );
}
