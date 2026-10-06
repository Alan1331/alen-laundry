/**
 * How much a number changed against the previous period, as a whole percent.
 * Null when there is nothing to compare with (previous was zero).
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
