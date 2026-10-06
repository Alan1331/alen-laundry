import type { Role } from "./roles";
import type { OrderStatus } from "./status";

export type Move = {
  from: OrderStatus;
  to: OrderStatus;
  /** Roles that may do it. The admin may always do it. */
  roles: Role[];
  /** What the button says: named by what happens, not by the status. */
  label: string;
};

export const MOVES: Move[] = [
  { from: "menunggu_jemput", to: "antre", roles: ["driver"], label: "Sudah dijemput" },
  { from: "antre", to: "diproses", roles: ["employee"], label: "Mulai dikerjakan" },
  { from: "diproses", to: "siap_antar", roles: ["employee"], label: "Siap diantar" },
  { from: "siap_antar", to: "diantar", roles: ["driver"], label: "Mulai antar" },
  { from: "diantar", to: "selesai", roles: ["driver"], label: "Sudah diterima pelanggan" },
];

/** Weighing is allowed while the laundry is queued or being worked on. */
export const WEIGH_STATUSES: OrderStatus[] = ["antre", "diproses"];

export function findMove(from: OrderStatus, to: OrderStatus): Move | undefined {
  return MOVES.find((move) => move.from === from && move.to === to);
}

export function mayDo(role: Role, move: Move): boolean {
  return role === "admin" || move.roles.includes(role);
}

/** The moves this role may make from this status. */
export function movesFor(role: Role, status: OrderStatus): Move[] {
  return MOVES.filter((move) => move.from === status && mayDo(role, move));
}

export function canWeigh(role: Role): boolean {
  return role === "employee" || role === "admin";
}

/** Recording a walk-in order from a paper nota is front-of-house work, not driver work. */
export function canRecordOffline(role: Role): boolean {
  return role === "employee" || role === "admin";
}

export type TaskSection = { status: OrderStatus; title: string; empty: string };

const SECTIONS: Record<OrderStatus, TaskSection | null> = {
  menunggu_jemput: { status: "menunggu_jemput", title: "Perlu dijemput", empty: "Tidak ada cucian yang menunggu dijemput." },
  antre: { status: "antre", title: "Perlu ditimbang dan dikerjakan", empty: "Tidak ada cucian dalam antrean." },
  diproses: { status: "diproses", title: "Sedang dikerjakan", empty: "Tidak ada cucian yang sedang dikerjakan." },
  siap_antar: { status: "siap_antar", title: "Siap diantar", empty: "Tidak ada cucian yang siap diantar." },
  diantar: { status: "diantar", title: "Sedang diantar", empty: "Tidak ada cucian yang sedang diantar." },
  selesai: null,
  dibatalkan: null,
};

/** The task lists on the staff home page, in the order the laundry moves. */
export function sectionsFor(role: Role): TaskSection[] {
  const order: OrderStatus[] =
    role === "driver"
      ? ["menunggu_jemput", "siap_antar", "diantar"]
      : role === "employee"
        ? ["antre", "diproses"]
        : ["menunggu_jemput", "antre", "diproses", "siap_antar", "diantar"];
  return order.map((status) => SECTIONS[status]!);
}
