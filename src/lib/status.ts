export const ORDER_STATUSES = [
  "menunggu_jemput",
  "antre",
  "diproses",
  "siap_antar",
  "diantar",
  "selesai",
  "dibatalkan",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  menunggu_jemput: "Menunggu dijemput",
  antre: "Dalam antrean",
  diproses: "Sedang dikerjakan",
  siap_antar: "Siap diantar",
  diantar: "Sedang diantar",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

/** Steps shown in the customer's timeline, in order. */
export const STATUS_FLOW: OrderStatus[] = [
  "menunggu_jemput",
  "antre",
  "diproses",
  "siap_antar",
  "diantar",
  "selesai",
];

/** One friendly sentence for the top of the order page. */
export const STATUS_MESSAGES: Record<OrderStatus, string> = {
  menunggu_jemput: "Driver kami akan segera menjemput cucianmu.",
  antre: "Cucianmu sudah kami terima dan sedang antre.",
  diproses: "Cucianmu sedang dikerjakan.",
  siap_antar: "Cucianmu sudah bersih dan siap diantar.",
  diantar: "Driver sedang menuju alamatmu.",
  selesai: "Pesanan selesai. Terima kasih sudah mencuci di Alen Laundry!",
  dibatalkan: "Pesanan ini dibatalkan.",
};
