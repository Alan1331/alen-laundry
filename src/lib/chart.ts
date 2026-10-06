/** Pure chart maths. The SVG components only draw what these return. */

const STEPS = [1, 2, 2.5, 5, 10];
const WHOLE_STEPS = [1, 2, 5, 10];

/**
 * Clean axis steps from 0 up to a maximum at or above the data, about `count` of them.
 * With `integer`, every tick is a whole number (for counting things).
 * 0 to 0 data still gets a real axis, so an empty chart is not a flat line on the edge.
 */
export function niceAxis(max: number, count = 4, integer = false): { max: number; ticks: number[] } {
  if (!(max > 0)) return { max: count, ticks: Array.from({ length: count + 1 }, (_, i) => i) };

  const raw = integer ? Math.max(1, max / count) : max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const candidates = integer ? WHOLE_STEPS : STEPS;
  const step = (candidates.find((candidate) => candidate * magnitude >= raw) ?? 10) * magnitude;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let value = 0; value <= top + step / 1000; value += step) ticks.push(Math.round(value * 1000) / 1000);
  return { max: top, ticks };
}

/** Axis labels for rupiah: 50.000 → "50 rb", 1.500.000 → "1,5 jt". */
export function compactRupiah(value: number): string {
  const trim = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  if (value >= 1_000_000) return `${trim(value / 1_000_000)} jt`;
  if (value >= 1_000) return `${trim(value / 1_000)} rb`;
  return String(value);
}

/**
 * Which days get a label under the axis: always the first and last, and as many evenly spaced ones
 * between as fit `maxLabels`, so labels never collide.
 */
export function labelIndexes(count: number, maxLabels: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0];
  const labels = Math.max(2, Math.min(count, maxLabels));
  const indexes = new Set<number>();
  for (let i = 0; i < labels; i++) indexes.add(Math.round((i * (count - 1)) / (labels - 1)));
  return [...indexes].sort((a, b) => a - b);
}

/** The data index nearest to a horizontal position, for hover and touch. */
export function nearestIndex(x: number, left: number, width: number, count: number, mode: "points" | "bands"): number {
  if (count <= 1) return 0;
  const ratio = (x - left) / width;
  const raw = mode === "points" ? ratio * (count - 1) : ratio * count - 0.5;
  return Math.min(count - 1, Math.max(0, Math.round(raw)));
}
