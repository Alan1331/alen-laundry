import { describe, expect, it } from "vitest";
import { compactRupiah, labelIndexes, nearestIndex, niceAxis } from "./chart";

describe("axis ticks [admin-dashboard-expenses/AC-12]", () => {
  it("starts at zero, steps evenly in round numbers, and covers the data", () => {
    expect(niceAxis(87000)).toEqual({ max: 100000, ticks: [0, 25000, 50000, 75000, 100000] });
    expect(niceAxis(100)).toEqual({ max: 100, ticks: [0, 25, 50, 75, 100] });
    expect(niceAxis(7)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
    expect(niceAxis(1)).toEqual({ max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] });
    expect(niceAxis(3_400_000).max).toBeGreaterThanOrEqual(3_400_000);
  });

  it("always reaches the maximum and never starts above zero", () => {
    for (const max of [1, 3, 9, 13, 99, 101, 12_345, 250_000, 999_999, 4_321_000]) {
      const axis = niceAxis(max);
      expect(axis.ticks[0]).toBe(0);
      expect(axis.max).toBeGreaterThanOrEqual(max);
      expect(axis.ticks.at(-1)).toBe(axis.max);
      expect(axis.ticks.length).toBeLessThanOrEqual(7);
    }
  });

  it("can keep every tick a whole number, for counts", () => {
    expect(niceAxis(1, 4, true)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceAxis(3, 4, true)).toEqual({ max: 3, ticks: [0, 1, 2, 3] });
    expect(niceAxis(10, 4, true)).toEqual({ max: 10, ticks: [0, 5, 10] });
    expect(niceAxis(23, 4, true).ticks.every(Number.isInteger)).toBe(true);
    for (const max of [1, 2, 5, 7, 12, 40, 101, 999]) {
      const axis = niceAxis(max, 4, true);
      expect(axis.ticks.every(Number.isInteger), String(max)).toBe(true);
      expect(axis.max).toBeGreaterThanOrEqual(max);
    }
  });

  it("gives an empty chart a real axis instead of a collapsed one", () => {
    expect(niceAxis(0).ticks.length).toBeGreaterThan(2);
    expect(niceAxis(0).max).toBeGreaterThan(0);
    expect(niceAxis(-5).max).toBeGreaterThan(0);
    expect(niceAxis(NaN).max).toBeGreaterThan(0);
  });

  it("writes rupiah axis labels compactly in Indonesian", () => {
    expect(compactRupiah(0)).toBe("0");
    expect(compactRupiah(500)).toBe("500");
    expect(compactRupiah(50_000)).toBe("50 rb");
    expect(compactRupiah(12_500)).toBe("12,5 rb");
    expect(compactRupiah(1_500_000)).toBe("1,5 jt");
    expect(compactRupiah(2_000_000)).toBe("2 jt");
  });
});

describe("day labels under the axis", () => {
  it("always includes the first and last day and never more than asked for", () => {
    expect(labelIndexes(7, 4)).toEqual([0, 2, 4, 6]);
    expect(labelIndexes(30, 5)).toEqual([0, 7, 15, 22, 29]);
    expect(labelIndexes(92, 5)).toHaveLength(5);
    for (const count of [2, 3, 7, 14, 31, 92]) {
      const indexes = labelIndexes(count, 5);
      expect(indexes[0]).toBe(0);
      expect(indexes.at(-1)).toBe(count - 1);
      expect(indexes.length).toBeLessThanOrEqual(5);
    }
  });

  it("handles one day, two days and nothing", () => {
    expect(labelIndexes(1, 5)).toEqual([0]);
    expect(labelIndexes(2, 5)).toEqual([0, 1]);
    expect(labelIndexes(0, 5)).toEqual([]);
  });
});

describe("finding the day under a finger", () => {
  it("snaps to the nearest point on a line chart and clamps at the ends", () => {
    // 7 points across 600px starting at x = 50: points sit every 100px
    expect(nearestIndex(50, 50, 600, 7, "points")).toBe(0);
    expect(nearestIndex(149, 50, 600, 7, "points")).toBe(1);
    expect(nearestIndex(251, 50, 600, 7, "points")).toBe(2);
    expect(nearestIndex(650, 50, 600, 7, "points")).toBe(6);
    expect(nearestIndex(-100, 50, 600, 7, "points")).toBe(0);
    expect(nearestIndex(5000, 50, 600, 7, "points")).toBe(6);
  });

  it("snaps to the band under the pointer on a column chart", () => {
    // 6 bands across 600px: each 100px wide
    expect(nearestIndex(60, 0, 600, 6, "bands")).toBe(0);
    expect(nearestIndex(199, 0, 600, 6, "bands")).toBe(1);
    expect(nearestIndex(201, 0, 600, 6, "bands")).toBe(2);
    expect(nearestIndex(599, 0, 600, 6, "bands")).toBe(5);
  });

  it("returns the only index when there is only one day", () => {
    expect(nearestIndex(300, 0, 600, 1, "points")).toBe(0);
    expect(nearestIndex(300, 0, 600, 1, "bands")).toBe(0);
  });
});
