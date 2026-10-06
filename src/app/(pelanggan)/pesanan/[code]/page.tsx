import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatKg, formatKm, formatRupiah } from "@/lib/format";
import { SERVICE_LABELS } from "@/lib/pricing";
import { STATUS_FLOW, STATUS_LABELS, STATUS_MESSAGES, type OrderStatus } from "@/lib/status";
import { getDb } from "@/server/db";
import { getOrder, type OrderDoc } from "@/server/orders";
import { requireCustomer } from "@/server/session";
import { CancelButton } from "./cancel-button";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${(await params).code} | Alen Laundry` };
}

export default async function OrderDetailPage({ params }: Props) {
  const { code } = await params;
  const user = await requireCustomer(`/pesanan/${code}`);
  const order = await getOrder(await getDb(), user.id, code);
  if (!order) notFound();

  return (
    <main className="space-y-8">
      <div className="space-y-3">
        <Link href="/pesanan" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand">
          ← Semua pesanan
        </Link>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-bold">{STATUS_MESSAGES[order.status]}</h1>
          <StatusBadge status={order.status} />
        </div>
      </div>

      <Nota order={order} />

      <Timeline order={order} />

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Alamat jemput</h2>
        <p className="font-semibold">{order.address.label}</p>
        <p className="break-words text-ink-soft">{order.address.detail}</p>
        {order.notes && (
          <>
            <h2 className="pt-4 text-lg font-bold">Catatanmu</h2>
            <p className="whitespace-pre-wrap break-words text-ink-soft">{order.notes}</p>
          </>
        )}
      </section>

      {order.status === "menunggu_jemput" && <CancelButton code={order.code} />}
    </main>
  );
}

function Nota({ order }: { order: OrderDoc }) {
  const weighed = order.finalWeightKg !== null;
  return (
    <div className="nota-wrap">
      <article className="nota space-y-4 px-5 pb-8 pt-5" aria-label={`Nota ${order.code}`}>
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">Alen Laundry</p>
            <p className="text-xs">Jatimulya, Tambun Selatan</p>
          </div>
          <p
            className={`-rotate-6 whitespace-nowrap rounded-md border-2 border-current px-2 py-0.5 text-sm font-semibold ${
              order.paid ? "" : "opacity-80"
            }`}
          >
            {order.paid ? "Lunas" : "Belum lunas"}
          </p>
        </header>

        <p className="border-y border-dashed border-current py-2 text-lg font-semibold tracking-wide">{order.code}</p>

        <dl className="space-y-1.5 text-sm">
          <Line label="Tanggal" value={formatDateTime(order.createdAt)} />
          <Line label="Layanan" value={SERVICE_LABELS[order.service]} />
          <Line label={weighed ? "Berat timbangan" : "Berat perkiraan"} value={formatKg(order.finalWeightKg ?? order.estimatedWeightKg)} />
          <Line label="Harga per kg" value={formatRupiah(order.pricePerKg)} />
          <Line label="Cucian" value={formatRupiah(order.subtotal)} />
          <Line label={`Jemput antar (${formatKm(order.distanceM)})`} value={order.deliveryFee === 0 ? "Gratis" : formatRupiah(order.deliveryFee)} />
        </dl>

        <div className="flex items-baseline justify-between border-t border-dashed border-current pt-3">
          <p className="font-semibold">{weighed ? "Total" : "Perkiraan total"}</p>
          <p className="text-2xl font-semibold">{formatRupiah(order.total)}</p>
        </div>
        {!weighed && <p className="text-xs">Harga final menyesuaikan hasil timbangan saat cucian dijemput.</p>}
      </article>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

function Timeline({ order }: { order: OrderDoc }) {
  const reachedAt = new Map<OrderStatus, Date>();
  for (const entry of order.statusHistory) if (!reachedAt.has(entry.status)) reachedAt.set(entry.status, entry.at);

  const steps: OrderStatus[] =
    order.status === "dibatalkan" ? order.statusHistory.map((entry) => entry.status) : STATUS_FLOW;

  return (
    <section aria-labelledby="timeline-heading" className="space-y-3">
      <h2 id="timeline-heading" className="text-lg font-bold">
        Perjalanan pesanan
      </h2>
      <ol className="space-y-0">
        {steps.map((step, index) => {
          const at = reachedAt.get(step);
          const current = step === order.status;
          return (
            <li key={step} className="flex gap-3" aria-current={current ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <span
                  className={`mt-1.5 size-3.5 rounded-full border-2 ${
                    at ? (step === "dibatalkan" ? "border-bad bg-bad" : "border-brand bg-brand") : "border-line bg-surface"
                  }`}
                />
                {index < steps.length - 1 && <span className={`w-0.5 flex-1 ${at ? "bg-brand/40" : "bg-line"}`} />}
              </div>
              <div className="pb-5">
                <p className={`font-semibold ${at ? "" : "text-ink-soft"}`}>{STATUS_LABELS[step]}</p>
                {at && <p className="text-sm text-ink-soft">{formatDateTime(at)}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
