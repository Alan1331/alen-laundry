/**
 * Turns "0812-3456-7890", "+62 812 3456 7890" or "812…" into "6281234567890".
 * Returns null when the result is not an Indonesian mobile number.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;

  return /^628\d{8,11}$/.test(digits) ? digits : null;
}
