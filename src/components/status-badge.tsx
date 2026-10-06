import { STATUS_LABELS, type OrderStatus } from "@/lib/status";

const TONES: Record<OrderStatus, string> = {
  menunggu_jemput: "bg-warn-wash text-warn",
  antre: "bg-brand-wash text-brand-strong",
  diproses: "bg-brand-wash text-brand-strong",
  siap_antar: "bg-brand text-white",
  diantar: "bg-brand text-white",
  selesai: "bg-ok-wash text-ok",
  dibatalkan: "bg-bad-wash text-bad",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-sm font-semibold ${TONES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
