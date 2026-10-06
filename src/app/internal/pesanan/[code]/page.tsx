import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderTimeline } from "@/components/order-timeline";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatKg, formatKm, formatRupiah } from "@/lib/format";
import { SERVICE_LABELS } from "@/lib/pricing";
import { WEIGH_STATUSES, canWeigh, movesFor } from "@/lib/workflow";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { getOrderForStaff } from "@/server/staff-orders";
import { OrderActions } from "./order-actions";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${(await params).code} | Alen Laundry` };
}

export default async function StaffOrderPage({ params }: Props) {
  const { code } = await params;
  const user = await requireStaff(`/internal/pesanan/${code}`);
  const order = await getOrderForStaff(await getDb(), user, code);
  if (!order) notFound();

  const weighed = order.finalWeightKg !== null;
  const moves = movesFor(user.role, order.status).map((move) => ({ to: move.to, label: move.label }));
  const showWeigh = canWeigh(user.role) && WEIGH_STATUSES.includes(order.status);
  const canPay = !order.paid && order.status !== "dibatalkan";
  const { location } = order;

  return (
    <main className="space-y-8">
      <div className="space-y-3">
        <Link href="/internal" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand">
          ← Tugas
        </Link>
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-mono text-xl font-bold">{order.code}</h1>
          <StatusBadge status={order.status} />
        </div>
      </div>

      <section aria-labelledby="actions-heading" className="space-y-3">
        <h2 id="actions-heading" className="text-lg font-bold">
          Tindakan
        </h2>
        <OrderActions
          code={order.code}
          moves={moves}
          showWeigh={showWeigh}
          weighed={weighed}
          defaultWeight={String(order.finalWeightKg ?? order.estimatedWeightKg).replace(".", ",")}
          canPay={canPay}
        />
      </section>

      <section aria-labelledby="customer-heading" className="space-y-3">
        <h2 id="customer-heading" className="text-lg font-bold">
          Pelanggan dan alamat
        </h2>
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          <div>
            <p className="font-semibold">{order.customer.name}</p>
            <p className="font-mono text-sm text-ink-soft">
              {order.customer.phone ? `+${order.customer.phone}` : "Tanpa nomor HP"}
            </p>
          </div>
          {order.customer.phone && (
            <div className="flex gap-3">
              <a
                href={`https://wa.me/${order.customer.phone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="press flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line text-sm font-semibold hover:bg-brand-wash"
              >
                WhatsApp
              </a>
              <a
                href={`tel:+${order.customer.phone}`}
                className="press flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line text-sm font-semibold hover:bg-brand-wash"
              >
                Telepon
              </a>
            </div>
          )}
          <div className="border-t border-line pt-3">
            <p className="font-semibold">{order.address.label}</p>
            <p className="break-words text-ink-soft">{order.address.detail}</p>
            {order.source === "online" && (
              <p className="mt-1 text-sm text-ink-soft">{formatKm(order.distanceM)} dari Alen Laundry</p>
            )}
          </div>
          {location && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`press flex min-h-11 items-center justify-center rounded-xl bg-brand-wash text-sm font-semibold text-brand-strong hover:bg-brand/20`}
            >
              Buka rute di Google Maps
            </a>
          )}
          {order.notes && (
            <div className="rounded-xl bg-warn-wash p-3">
              <p className="text-sm font-semibold text-warn">Catatan pelanggan</p>
              <p className="whitespace-pre-wrap break-words text-ink">{order.notes}</p>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="money-heading" className="space-y-3">
        <h2 id="money-heading" className="text-lg font-bold">
          Cucian dan biaya
        </h2>
        <dl className="space-y-2 rounded-2xl border border-line bg-surface p-4">
          <Line label="Layanan" value={SERVICE_LABELS[order.service]} />
          <Line label="Berat perkiraan" value={formatKg(order.estimatedWeightKg)} />
          <Line label="Berat timbangan" value={weighed ? formatKg(order.finalWeightKg!) : "Belum ditimbang"} />
          <Line label="Harga per kg" value={formatRupiah(order.pricePerKg)} />
          <Line label="Cucian" value={formatRupiah(order.subtotal)} />
          <Line
            label="Jemput antar"
            value={order.source === "offline" ? "Langsung di toko" : order.deliveryFee === 0 ? "Gratis" : formatRupiah(order.deliveryFee)}
          />
          {order.notaRef && <Line label="Nomor nota kertas" value={order.notaRef} />}
          {order.paperTotal !== undefined && <Line label="Total di nota kertas" value={formatRupiah(order.paperTotal)} />}
          <div className="flex justify-between border-t border-line pt-2 text-lg font-bold">
            <dt>{weighed ? "Total" : "Perkiraan total"}</dt>
            <dd className="font-mono">{formatRupiah(order.total)}</dd>
          </div>
          <Line
            label="Pembayaran"
            value={order.paid ? `Lunas${order.paidAt ? ` (${formatDateTime(order.paidAt)})` : ""}` : "Belum lunas"}
          />
        </dl>
      </section>

      <OrderTimeline order={order} />
    </main>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
