import { formatDateTime } from "@/lib/format";
import { STATUS_FLOW, STATUS_LABELS, type OrderStatus } from "@/lib/status";
import type { OrderDoc } from "@/server/orders";

/** Steps an order has gone through, with times. Shared by the customer and staff pages. */
export function OrderTimeline({ order }: { order: Pick<OrderDoc, "status" | "statusHistory"> }) {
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
