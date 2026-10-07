import { weightToText } from "./format";
import { MAX_WEIGHT_KG, MIN_WEIGHT_KG, weightSchema } from "./pricing";

/** "2,35" and "2.35" are both 2.35. Blank is NaN, so the form's checks say "isi berat". */
export function parseWeightText(text: string): number {
  const cleaned = text.trim().replace(",", ".");
  return cleaned === "" ? NaN : Number(cleaned);
}

/**
 * The text after pressing plus or minus. Reads the previous text, so quick double taps both count, and
 * rounds to 10 g so floating-point leftovers never show (2,35 plus 0,5 is 2,85). Stays between the limits.
 */
export function stepWeightText(previousText: string, delta: number): string {
  const current = parseWeightText(previousText);
  const base = weightSchema.safeParse(current).success ? current : MIN_WEIGHT_KG;
  const next = Math.round((base + delta) * 100) / 100;
  return weightToText(Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, next)));
}
