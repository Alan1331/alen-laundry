/**
 * Reporting periods, all in Jakarta calendar days (UTC+7, no daylight saving).
 * A day is the text "yyyy-mm-dd"; a period runs from one day to another, both included.
 */

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const MAX_PERIOD_DAYS = 92;

export type PresetKey = "hari-ini" | "7-hari" | "bulan-ini" | "bulan-lalu";

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "hari-ini", label: "Hari ini" },
  { key: "7-hari", label: "7 hari terakhir" },
  { key: "bulan-ini", label: "Bulan ini" },
  { key: "bulan-lalu", label: "Bulan lalu" },
];

export type Period = {
  /** The preset it came from, or "kustom". */
  key: PresetKey | "kustom";
  from: string;
  to: string;
  days: number;
};

export type PeriodResult = { ok: true; period: Period } | { ok: false; message: string };

const DAY_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDay(day: string): boolean {
  if (!DAY_FORMAT.test(day)) return false;
  const date = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/** The Jakarta calendar day an instant falls on. */
export function jakartaDay(date: Date): string {
  return new Date(date.getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(day: string, count: number): string {
  return new Date(new Date(`${day}T12:00:00Z`).getTime() + count * DAY_MS).toISOString().slice(0, 10);
}

/** The instant a Jakarta day begins. */
export function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00+07:00`);
}

/** The instant after a period ends (midnight at the end of its last day), for `< end` queries. */
export function periodEnd(period: Pick<Period, "to">): Date {
  return dayStart(addDays(period.to, 1));
}

export function dayCount(from: string, to: string): number {
  return Math.round((new Date(`${to}T12:00:00Z`).getTime() - new Date(`${from}T12:00:00Z`).getTime()) / DAY_MS) + 1;
}

/** Every day of the period, in order. */
export function daysIn(period: Pick<Period, "from" | "days">): string[] {
  return Array.from({ length: period.days }, (_, index) => addDays(period.from, index));
}

function build(key: Period["key"], from: string, to: string): Period {
  return { key, from, to, days: dayCount(from, to) };
}

function firstOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/**
 * Turns the page's query (a preset name, or `dari` and `sampai` days) into a period.
 * Nothing given, or an unknown preset, means the last 7 days.
 */
export function resolvePeriod(
  input: { periode?: string; dari?: string; sampai?: string },
  now: Date,
): PeriodResult {
  const today = jakartaDay(now);

  if (input.dari || input.sampai) {
    const { dari = "", sampai = "" } = input;
    if (!isValidDay(dari) || !isValidDay(sampai)) {
      return { ok: false, message: "Isi tanggal mulai dan tanggal akhir dengan benar." };
    }
    if (dari > sampai) return { ok: false, message: "Tanggal mulai tidak boleh setelah tanggal akhir." };
    if (dayCount(dari, sampai) > MAX_PERIOD_DAYS) {
      return { ok: false, message: `Rentang waktu maksimal ${MAX_PERIOD_DAYS} hari.` };
    }
    return { ok: true, period: build("kustom", dari, sampai) };
  }

  switch (input.periode) {
    case "hari-ini":
      return { ok: true, period: build("hari-ini", today, today) };
    case "bulan-ini":
      return { ok: true, period: build("bulan-ini", firstOfMonth(today), today) };
    case "bulan-lalu": {
      const lastOfPreviousMonth = addDays(firstOfMonth(today), -1);
      return { ok: true, period: build("bulan-lalu", firstOfMonth(lastOfPreviousMonth), lastOfPreviousMonth) };
    }
    default:
      return { ok: true, period: build("7-hari", addDays(today, -6), today) };
  }
}

/** The same number of days, ending the day before this period starts. */
export function previousPeriod(period: Period): Period {
  const to = addDays(period.from, -1);
  return build("kustom", addDays(to, -(period.days - 1)), to);
}

/** "2026-10" for a month, for the expenses page. Anything else means the current month. */
export function resolveMonth(input: string | undefined, now: Date): { month: string; from: string; to: string } {
  const month = input && /^\d{4}-(0[1-9]|1[0-2])$/.test(input) ? input : jakartaDay(now).slice(0, 7);
  const from = `${month}-01`;
  const nextMonthStart = new Date(`${from}T12:00:00Z`);
  nextMonthStart.setUTCMonth(nextMonthStart.getUTCMonth() + 1);
  return { month, from, to: addDays(nextMonthStart.toISOString().slice(0, 10), -1) };
}

/** "2026-10" moved by whole months, for the previous and next links. */
export function shiftMonth(month: string, count: number): string {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const LONG_MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "7 Okt" */
export function formatDayShort(day: string): string {
  return `${Number(day.slice(8, 10))} ${MONTH_NAMES[Number(day.slice(5, 7)) - 1]}`;
}

/** "7 Okt 2026" */
export function formatDayLong(day: string): string {
  return `${formatDayShort(day)} ${day.slice(0, 4)}`;
}

/** "Oktober 2026" */
export function formatMonth(month: string): string {
  return `${LONG_MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

export function formatPeriod(period: Pick<Period, "from" | "to">): string {
  return period.from === period.to ? formatDayLong(period.from) : `${formatDayShort(period.from)} sampai ${formatDayLong(period.to)}`;
}
