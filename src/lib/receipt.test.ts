import { describe, expect, it } from "vitest";
import { parseReceipt } from "./receipt";

const CLEAN = `ALEN LAUNDRY
Jatimulya, Tambun Selatan
Tgl: 07/10/2026
Nama: Budi Santoso
HP: 0812-3456-7890
Cuci + Setrika   3,5 kg
Harga/kg  Rp 7.000
Total  Rp 24.500
Terima kasih`;

describe("a clean nota [offline-receipts-ocr/AC-1]", () => {
  it("reads every field and marks them found", () => {
    expect(parseReceipt(CLEAN)).toEqual({
      name: { value: "Budi Santoso", confidence: "found" },
      phone: { value: "6281234567890", confidence: "found" },
      service: { value: "cuci_setrika", confidence: "found" },
      weightKg: { value: 3.5, confidence: "found" },
      total: { value: 24500, confidence: "found" },
      date: { value: "2026-10-07", confidence: "found" },
    });
  });

  it("does not mistake the shop name for the customer, or the per-kg price for the total", () => {
    const parsed = parseReceipt(CLEAN);
    expect(parsed.name.value).not.toMatch(/laundry/i);
    expect(parsed.total.value).toBe(24500);
  });

  it("reads other layouts of the same facts", () => {
    const parsed = parseReceipt(`Nota Laundry
No: 0042
Atas nama : Dewi Lestari
WA 6285712345678
Setrika saja 2.5kg
Jumlah Rp. 12.500,-
7 Okt 2026`);

    expect(parsed).toMatchObject({
      name: { value: "Dewi Lestari", confidence: "found" },
      phone: { value: "6285712345678", confidence: "found" },
      service: { value: "setrika", confidence: "found" },
      weightKg: { value: 2.5, confidence: "found" },
      total: { value: 12500, confidence: "found" },
      date: { value: "2026-10-07", confidence: "found" },
    });
  });

  it("reads the common spellings of the services", () => {
    const service = (line: string) => parseReceipt(`Nota\nNama: Siti\n${line}\n3 kg`).service.value;
    expect(service("Cuci & Setrika")).toBe("cuci_setrika");
    expect(service("cuci dan setrika")).toBe("cuci_setrika");
    expect(service("CS")).toBe("cuci_setrika");
    expect(service("Paket komplit")).toBe("cuci_setrika");
    expect(service("Gosok")).toBe("setrika");
    expect(service("Cuci kiloan")).toBe("cuci");
  });
});

describe("noisy OCR text [offline-receipts-ocr/AC-2]", () => {
  it("repairs letters read in place of digits and marks the phone as a guess", () => {
    const parsed = parseReceipt(`Alen Laundry
Nama : Siti Aminah
Telp : O812 5SS0 0O01
Cuci 2 kq
Total Rp 10.000`);

    expect(parsed.phone).toEqual({ value: "6281255500001", confidence: "guess" });
    expect(parsed.weightKg).toEqual({ value: 2, confidence: "found" });
  });

  it("joins numbers that OCR split with spaces", () => {
    expect(parseReceipt("Total Rp. 14 .000").total).toEqual({ value: 14000, confidence: "found" });
    expect(parseReceipt("Total 1 4.000").total.value).not.toBe(14000);
    expect(parseReceipt("Berat 3 , 5 kg").weightKg.value).toBe(3.5);
  });

  it("accepts different date separators, month names and two-digit years", () => {
    const date = (text: string) => parseReceipt(text).date.value;
    expect(date("Tanggal 7-10-2026")).toBe("2026-10-07");
    expect(date("07.10.26")).toBe("2026-10-07");
    expect(date("Tgl 7 Okt 2026")).toBe("2026-10-07");
    expect(date("12 Agustus 2026")).toBe("2026-08-12");
    expect(date("31/02/2026")).toBeNull();
    expect(date("07/13/2026")).toBeNull();
  });

  it("does not read the year, the phone number or the date as an amount", () => {
    const parsed = parseReceipt(`Tgl 07/10/2026
HP 081234567890
Cuci 3 kg
Total Rp 15.000`);
    expect(parsed.total).toEqual({ value: 15000, confidence: "found" });
  });

  it("ignores extra lines and keeps what it can find", () => {
    const parsed = parseReceipt(`~~~ ### ???

Nama: Budi
lorem ipsum dolor
3 kg
xx`);
    expect(parsed.name).toEqual({ value: "Budi", confidence: "found" });
    expect(parsed.weightKg.value).toBe(3);
    expect(parsed.phone.confidence).toBe("missing");
  });

  it("never throws and returns all-missing for empty or garbage input", () => {
    const empty = {
      name: { value: null, confidence: "missing" },
      phone: { value: null, confidence: "missing" },
      service: { value: null, confidence: "missing" },
      weightKg: { value: null, confidence: "missing" },
      total: { value: null, confidence: "missing" },
      date: { value: null, confidence: "missing" },
    };
    for (const input of ["", "   \n\n  ", "@@## ?? %% ^^", "....", "Rp", "kg", "//", "0", "😀🙂", "a".repeat(5000)]) {
      expect(parseReceipt(input), JSON.stringify(input.slice(0, 20))).toEqual(empty);
    }
    expect(() => parseReceipt(undefined as unknown as string)).not.toThrow();
    expect(() => parseReceipt(null as unknown as string)).not.toThrow();
  });
});

describe("unsure and implausible values [offline-receipts-ocr/AC-3]", () => {
  it("calls an unlabeled amount, an unlabeled name and an ambiguous service guesses", () => {
    const parsed = parseReceipt(`Budi Santoso
Cuci
Setrika
3 kg
25.000`);

    expect(parsed.name).toEqual({ value: "Budi Santoso", confidence: "guess" });
    expect(parsed.total).toEqual({ value: 25000, confidence: "guess" });
    expect(parsed.service).toEqual({ value: "cuci_setrika", confidence: "guess" });
    expect(parsed.weightKg).toEqual({ value: 3, confidence: "found" });
  });

  it("only guesses a service that is seen in the shop's header", () => {
    const parsed = parseReceipt(`Alen Laundry
Cuci Setrika Kiloan
Nama: Dewi`);
    expect(parsed.service).toEqual({ value: "cuci_setrika", confidence: "guess" });
  });

  it("takes a weight from a Berat line when there is no unit, as a guess", () => {
    expect(parseReceipt("Berat: 4,5").weightKg).toEqual({ value: 4.5, confidence: "guess" });
  });

  it("does not return implausible weights or amounts as found", () => {
    expect(parseReceipt("500 kg").weightKg.value).toBeNull();
    expect(parseReceipt("0 kg").weightKg.value).toBeNull();
    expect(parseReceipt("Total Rp 500").total.value).toBeNull();
    expect(parseReceipt("Total Rp 99.999.999").total.value).toBeNull();
  });

  it("prefers the labelled total over a larger unlabeled amount", () => {
    const parsed = parseReceipt(`Deposit 50.000
Total Rp 24.500`);
    expect(parsed.total).toEqual({ value: 24500, confidence: "found" });
  });
});
