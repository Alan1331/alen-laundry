/** 19000 → "Rp19.000" */
export function formatRupiah(amount: number): string {
  return "Rp" + Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** 7200 → "7,2 km" */
export function formatKm(meters: number): string {
  return (meters / 1000).toFixed(1).replace(".", ",") + " km";
}

/** 2.5 → "2,5 kg" */
export function formatKg(kg: number): string {
  return String(kg).replace(".", ",") + " kg";
}

/** "7 Okt 2026, 10.15 WIB" in Jakarta time, whatever the server's timezone. */
export function formatDateTime(date: Date): string {
  const text = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${text} WIB`;
}
