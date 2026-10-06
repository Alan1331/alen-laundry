import { describe, expect, it } from "vitest";
import {
  MAX_PERIOD_DAYS,
  daysIn,
  formatMonth,
  formatPeriod,
  jakartaDay,
  periodEnd,
  previousPeriod,
  resolveMonth,
  resolvePeriod,
  shiftMonth,
} from "./period";
import { percentChange } from "./stats";

const NOW = new Date("2026-10-07T03:00:00Z"); // 10:00 on 7 Oct in Jakarta

function resolved(input: Parameters<typeof resolvePeriod>[0], now = NOW) {
  const result = resolvePeriod(input, now);
  if (!result.ok) throw new Error(result.message);
  return result.period;
}

describe("periods are Jakarta days [admin-dashboard-expenses/AC-1]", () => {
  it("knows which Jakarta day an instant is on, either side of midnight", () => {
    expect(jakartaDay(new Date("2026-10-07T16:59:59Z"))).toBe("2026-10-07"); // 23:59:59 Jakarta
    expect(jakartaDay(new Date("2026-10-07T17:00:00Z"))).toBe("2026-10-08"); // 00:00:00 Jakarta
    expect(jakartaDay(new Date("2026-10-07T16:30:00Z"))).toBe("2026-10-07"); // 23:30 Jakarta
    expect(jakartaDay(new Date("2026-10-07T17:30:00Z"))).toBe("2026-10-08"); // 00:30 Jakarta
  });

  it("resolves the presets", () => {
    expect(resolved({ periode: "hari-ini" })).toEqual({ key: "hari-ini", from: "2026-10-07", to: "2026-10-07", days: 1 });
    expect(resolved({ periode: "7-hari" })).toEqual({ key: "7-hari", from: "2026-10-01", to: "2026-10-07", days: 7 });
    expect(resolved({ periode: "bulan-ini" })).toEqual({ key: "bulan-ini", from: "2026-10-01", to: "2026-10-07", days: 7 });
    expect(resolved({ periode: "bulan-lalu" })).toEqual({ key: "bulan-lalu", from: "2026-09-01", to: "2026-09-30", days: 30 });
  });

  it("uses the last 7 days when nothing or something unknown is asked for", () => {
    expect(resolved({})).toMatchObject({ key: "7-hari", days: 7 });
    expect(resolved({ periode: "minggu-depan" })).toMatchObject({ key: "7-hari" });
  });

  it("follows the Jakarta day, not the UTC day", () => {
    const justAfterMidnight = new Date("2026-10-07T17:30:00Z"); // already 8 Oct in Jakarta
    expect(resolved({ periode: "hari-ini" }, justAfterMidnight)).toMatchObject({ from: "2026-10-08", to: "2026-10-08" });
  });

  it("handles month and year boundaries", () => {
    const january = new Date("2027-01-15T03:00:00Z");
    expect(resolved({ periode: "bulan-lalu" }, january)).toMatchObject({ from: "2026-12-01", to: "2026-12-31", days: 31 });
    expect(resolved({ periode: "7-hari" }, new Date("2027-01-03T03:00:00Z"))).toMatchObject({ from: "2026-12-28", to: "2027-01-03" });
    expect(resolved({ periode: "bulan-lalu" }, new Date("2028-03-10T03:00:00Z"))).toMatchObject({ from: "2028-02-01", to: "2028-02-29", days: 29 });
  });

  it("accepts a custom range", () => {
    expect(resolved({ dari: "2026-09-25", sampai: "2026-10-03" })).toEqual({ key: "kustom", from: "2026-09-25", to: "2026-10-03", days: 9 });
    expect(resolved({ dari: "2026-10-03", sampai: "2026-10-03" })).toMatchObject({ days: 1 });
  });

  it("refuses reversed, malformed, missing and too-long custom ranges", () => {
    const bad = [
      { dari: "2026-10-05", sampai: "2026-10-01" },
      { dari: "2026-13-01", sampai: "2026-13-05" },
      { dari: "05/10/2026", sampai: "2026-10-06" },
      { dari: "2026-10-01" },
      { sampai: "2026-10-01" },
      { dari: "2026-02-30", sampai: "2026-03-02" },
      { dari: "2026-01-01", sampai: "2026-12-31" },
    ];
    for (const input of bad) expect(resolvePeriod(input, NOW), JSON.stringify(input)).toMatchObject({ ok: false });
    expect(resolvePeriod({ dari: "2026-07-01", sampai: "2026-09-30" }, NOW)).toMatchObject({ ok: true }); // exactly 92 days
    expect(resolvePeriod({ dari: "2026-07-01", sampai: "2026-10-01" }, NOW)).toMatchObject({ ok: false });
    expect(MAX_PERIOD_DAYS).toBe(92);
  });

  it("builds the previous period of the same length, ending the day before", () => {
    expect(previousPeriod(resolved({ periode: "7-hari" }))).toMatchObject({ from: "2026-09-24", to: "2026-09-30", days: 7 });
    expect(previousPeriod(resolved({ periode: "hari-ini" }))).toMatchObject({ from: "2026-10-06", to: "2026-10-06", days: 1 });
    expect(previousPeriod(resolved({ periode: "bulan-lalu" }))).toMatchObject({ from: "2026-08-02", to: "2026-08-31", days: 30 });
  });

  it("lists every day and ends at midnight after the last one", () => {
    const period = resolved({ dari: "2026-10-30", sampai: "2026-11-02" });
    expect(daysIn(period)).toEqual(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]);
    expect(periodEnd(period)).toEqual(new Date("2026-11-02T17:00:00Z")); // 00:00 on 3 Nov in Jakarta
  });

  it("reads a month for the expenses page and falls back to the current month", () => {
    expect(resolveMonth("2026-02", NOW)).toEqual({ month: "2026-02", from: "2026-02-01", to: "2026-02-28" });
    expect(resolveMonth("2028-02", NOW)).toMatchObject({ to: "2028-02-29" });
    expect(resolveMonth("2026-12", NOW)).toMatchObject({ to: "2026-12-31" });
    for (const bad of [undefined, "", "2026-13", "2026-00", "oktober", "2026-1"]) {
      expect(resolveMonth(bad, NOW)).toEqual({ month: "2026-10", from: "2026-10-01", to: "2026-10-31" });
    }
  });

  it("moves a month forward and back across year ends", () => {
    expect(shiftMonth("2026-10", -1)).toBe("2026-09");
    expect(shiftMonth("2026-10", 1)).toBe("2026-11");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  it("writes periods and months in Indonesian", () => {
    expect(formatPeriod({ from: "2026-10-07", to: "2026-10-07" })).toBe("7 Okt 2026");
    expect(formatPeriod({ from: "2026-10-01", to: "2026-10-07" })).toBe("1 Okt sampai 7 Okt 2026");
    expect(formatMonth("2026-08")).toBe("Agustus 2026");
  });
});

describe("percentChange [admin-dashboard-expenses/AC-10]", () => {
  it("is the rounded percent difference from the previous period", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(100, 100)).toBe(0);
    expect(percentChange(101, 300)).toBe(-66);
    expect(percentChange(0, 100)).toBe(-100);
  });

  it("is nothing when there is nothing to compare with", () => {
    expect(percentChange(0, 0)).toBeNull();
    expect(percentChange(500, 0)).toBeNull();
  });
});
