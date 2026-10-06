import { normalizePhone } from "./phone";
import type { Service } from "./pricing";

/**
 * Turns the text OCR read from a paper nota into suggested fields.
 * Everything here is a suggestion for a person to check, so each field says how sure we are:
 *  - found:   clearly labelled or unambiguous
 *  - guess:   plausible but could be wrong (unlabeled amount, text that needed repairing, only seen in the header)
 *  - missing: nothing usable
 * Nothing in this file throws on odd input.
 */
export type Confidence = "found" | "guess" | "missing";

export type ReceiptField<T> = { value: T | null; confidence: Confidence };

export type ParsedReceipt = {
  name: ReceiptField<string>;
  /** Normalised to 628… */
  phone: ReceiptField<string>;
  service: ReceiptField<Service>;
  weightKg: ReceiptField<number>;
  /** Whole rupiah. */
  total: ReceiptField<number>;
  /** yyyy-mm-dd */
  date: ReceiptField<string>;
};

const missing = <T>(): ReceiptField<T> => ({ value: null, confidence: "missing" });
const field = <T>(value: T, confidence: Confidence): ReceiptField<T> => ({ value, confidence });

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
};

function lines(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
}

/** "14 .000" and "14. 000" are one number that OCR put spaces into. */
function joinSpacedNumbers(line: string): string {
  return line.replace(/(\d)\s+([.,])\s*(\d{3}\b)/g, "$1$2$3").replace(/(\d)\s*([.,])\s+(\d{3}\b)/g, "$1$2$3");
}

// ---------- phone ----------

const DIGIT_LOOKALIKES: Record<string, string> = { O: "0", o: "0", I: "1", l: "1", "|": "1", S: "5", B: "8" };
const PHONE_CANDIDATE = /(?:\+\s*62|62|0|O)[\s.-]*[8B][\dOoIl|SB\s.-]{7,16}/g;

type PhoneHit = { phone: string; repaired: boolean; raw: string };

function findPhone(line: string): PhoneHit | null {
  for (const match of line.matchAll(PHONE_CANDIDATE)) {
    const raw = match[0];
    // Any letter standing in for a digit means the number was repaired, so a person should check it.
    const repaired = /[OoIl|SB]/.test(raw);
    const digits = raw.replace(/[OoIl|SB]/g, (char) => DIGIT_LOOKALIKES[char] ?? char).replace(/\D/g, "");
    // The match can run into a following number, so take the longest valid prefix.
    for (let length = Math.min(digits.length, 14); length >= 10; length--) {
      const phone = normalizePhone(digits.slice(0, length));
      if (phone) return { phone, repaired, raw };
    }
  }
  return null;
}

// ---------- dates ----------

function validDate(day: number, month: number, year: number): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  if (fullYear < 2000 || fullYear > 2100 || month < 1 || month > 12 || day < 1) return null;
  const check = new Date(Date.UTC(fullYear, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return `${fullYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const NUMERIC_DATE = /\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4}|\d{2})\b/;
const NAMED_DATE = /\b(\d{1,2})\s+([a-z]{3,9})\.?\s+(\d{4}|\d{2})\b/i;

function findDate(line: string): { iso: string; raw: string } | null {
  const numeric = line.match(NUMERIC_DATE);
  if (numeric) {
    const iso = validDate(Number(numeric[1]), Number(numeric[2]), Number(numeric[3]));
    if (iso) return { iso, raw: numeric[0] };
  }
  const named = line.match(NAMED_DATE);
  if (named) {
    const month = MONTHS[named[2].slice(0, 3).toLowerCase()];
    const iso = month ? validDate(Number(named[1]), month, Number(named[3])) : null;
    if (iso) return { iso, raw: named[0] };
  }
  return null;
}

// ---------- the parser ----------

const TOTAL_LABEL = /\b(total|jumlah|bayar|tagihan|netto|grand)\b/i;
const PER_KG = /\/\s*kg|per\s*kg|harga\s*satuan/i;
const AMOUNT = /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d{4,7})(?![\d]|[.,]\d)/g;

function parseAmount(token: string): number | null {
  const value = Number(token.replace(/[.,]/g, ""));
  return Number.isFinite(value) && value >= 1000 && value <= 9_999_999 ? value : null;
}

const NAME_LABEL = /^(?:nama(?:\s*pelanggan)?|pelanggan|customer|cust|atas\s*nama|a\/n|a\.n|nm)\s*[:.\-]?\s*(.+)$/i;
const NOT_A_NAME = /laundry|nota|kg\b|total|tanggal|tgl|alamat|telp|tlp|hp\b|wa\b|\bjl\b|jalan|\brp\b|cuci|setrika|jumlah|harga|bayar|terima|kasih|lunas|kiloan|berat|layanan|jenis|rt\b|rw\b|no\./i;

function cleanName(value: string): string | null {
  const letters = value.split(/\d/)[0].replace(/[^A-Za-z .'-]/g, " ").replace(/\s+/g, " ").trim();
  return letters.length >= 2 && letters.length <= 60 && /[A-Za-z]{2}/.test(letters) ? letters : null;
}

function findService(all: string[]): ReceiptField<Service> {
  const both = /cuci\s*(?:\+|&|dan|n|,|-|\/)?\s*(?:setrika|gosok)|(?:setrika|gosok)\s*(?:\+|&|dan|n)\s*cuci|\bcs\b|komplit|paket\s*(?:cuci|lengkap)/i;
  const wash = /\bcuci\b|\bwash\b|\bcuci\s*kering\b/i;
  const iron = /setrika|gosok|\biron\b/i;

  // Among the top lines, the shop's name and its tagline ("Cuci Setrika Kiloan") list services without saying
  // what this customer ordered, so they only count as a last resort.
  const looksLikeHeader = (line: string) => /laundry/i.test(line) || (wash.test(line) && iron.test(line));
  const header = all.slice(0, 2).filter(looksLikeHeader);
  const body = all.filter((line) => !header.includes(line));
  const find = (source: string[]): ReceiptField<Service> | null => {
    // "Adjacent" means on the same line; the same words on separate lines are ambiguous.
    if (source.some((line) => both.test(line))) return field("cuci_setrika" as Service, "found");
    const hasWash = source.some((line) => wash.test(line));
    const hasIron = source.some((line) => iron.test(line));
    if (hasWash && hasIron) return field("cuci_setrika" as Service, "guess");
    if (hasIron) return field("setrika" as Service, "found");
    if (hasWash) return field("cuci" as Service, "found");
    return null;
  };

  const fromBody = find(body);
  if (fromBody) return fromBody;
  const fromHeader = find(all);
  return fromHeader ? field(fromHeader.value as Service, "guess") : missing();
}

export function parseReceipt(text: string): ParsedReceipt {
  const result: ParsedReceipt = {
    name: missing(),
    phone: missing(),
    service: missing(),
    weightKg: missing(),
    total: missing(),
    date: missing(),
  };
  if (typeof text !== "string" || text.trim() === "") return result;

  const all = lines(text).map(joinSpacedNumbers);

  // Phone: first line with a plausible number. Remove it from the line so other readers don't see its digits.
  const scrubbed = [...all];
  for (let index = 0; index < all.length && result.phone.value === null; index++) {
    const hit = findPhone(all[index]);
    if (!hit) continue;
    result.phone = field(hit.phone, hit.repaired ? "guess" : "found");
    scrubbed[index] = all[index].replace(hit.raw, " ");
  }

  // Date: remove it from the line too, so "2026" is not read as an amount.
  for (let index = 0; index < scrubbed.length && result.date.value === null; index++) {
    const hit = findDate(scrubbed[index]);
    if (!hit) continue;
    result.date = field(hit.iso, "found");
    scrubbed[index] = scrubbed[index].replace(hit.raw, " ");
  }

  // Weight: a number followed by kg (or the OCR's usual misreads of it).
  const weightUnit = /(\d{1,3}(?:\s*[.,]\s*\d{1,2})?)\s*(?:kg|kq|kgs|k9|kilo)\b/i;
  for (const line of scrubbed) {
    const match = line.match(weightUnit);
    if (!match || PER_KG.test(line)) continue;
    const weight = Math.round(Number(match[1].replace(/\s/g, "").replace(",", ".")) * 10) / 10;
    if (weight >= 0.1 && weight <= 100) {
      result.weightKg = field(weight, "found");
      break;
    }
  }
  if (result.weightKg.value === null) {
    for (const line of scrubbed) {
      const match = line.match(/\b(?:berat|bruto|qty)\b\D{0,12}(\d{1,3}(?:[.,]\d{1,2})?)/i);
      const weight = match ? Math.round(Number(match[1].replace(",", ".")) * 10) / 10 : NaN;
      if (weight >= 0.1 && weight <= 100) {
        result.weightKg = field(weight, "guess");
        break;
      }
    }
  }

  // Total: an amount on a "total / jumlah / bayar" line is found; otherwise the largest amount is a guess.
  const candidates: { value: number; labelled: boolean }[] = [];
  for (const line of scrubbed) {
    if (PER_KG.test(line)) continue;
    for (const match of line.matchAll(AMOUNT)) {
      const value = parseAmount(match[1]);
      if (value !== null) candidates.push({ value, labelled: TOTAL_LABEL.test(line) });
    }
  }
  const labelled = candidates.filter((candidate) => candidate.labelled);
  if (labelled.length > 0) {
    result.total = field(Math.max(...labelled.map((candidate) => candidate.value)), "found");
  } else if (candidates.length > 0) {
    result.total = field(Math.max(...candidates.map((candidate) => candidate.value)), "guess");
  }

  result.service = findService(scrubbed);

  // Name: a labelled line, otherwise the first line that looks like a person's name.
  for (const line of scrubbed) {
    const match = line.match(NAME_LABEL);
    const name = match ? cleanName(match[1]) : null;
    if (name) {
      result.name = field(name, "found");
      break;
    }
  }
  if (result.name.value === null) {
    for (const line of scrubbed) {
      if (NOT_A_NAME.test(line) || /\d/.test(line)) continue;
      const name = cleanName(line);
      if (name && /^[A-Za-z .'-]+$/.test(line) && name.split(" ").length <= 4) {
        result.name = field(name, "guess");
        break;
      }
    }
  }

  return result;
}
