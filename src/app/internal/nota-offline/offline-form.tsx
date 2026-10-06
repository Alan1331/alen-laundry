"use client";

import { useActionState, useState } from "react";
import { createOfflineOrderAction, type OfflineFormState } from "@/app/actions/offline";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { Field } from "@/components/ui";
import { formatKg, formatRupiah, parseRupiah } from "@/lib/format";
import { MAX_NOTA_REF_LENGTH } from "@/lib/offline";
import { SERVICE_LABELS, SERVICES, pricePerKg, type Prices, type Service } from "@/lib/pricing";
import type { ParsedReceipt, ReceiptField } from "@/lib/receipt";
import { finalWeightSchema } from "@/lib/staff";

const initial: OfflineFormState = {};

/** 6281234567890 → 081234567890, the way staff read and type numbers. */
function localPhone(phone: string | null): string {
  return phone && phone.startsWith("62") ? `0${phone.slice(2)}` : (phone ?? "");
}

function today(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
}

/** Tells the employee when OCR was unsure. Written out, not only coloured. */
function Mark({ field }: { field?: ReceiptField<unknown> }) {
  if (!field || field.confidence === "found") return null;
  return (
    <span className="ml-2 rounded-full bg-warn-wash px-2 py-0.5 text-xs font-semibold text-warn">
      {field.confidence === "guess" ? "Perlu dicek" : "Tidak terbaca"}
    </span>
  );
}

export function OfflineForm({
  prices,
  parsed,
  photoUrl,
  ocrText,
  notice,
  onRestart,
}: {
  prices: Prices;
  /** null when entering by hand, so no field is marked. */
  parsed: ParsedReceipt | null;
  photoUrl: string | null;
  ocrText: string | null;
  notice: string | null;
  onRestart: () => void;
}) {
  const [state, formAction, pending] = useActionState(createOfflineOrderAction, initial);
  const typed = (name: string, fallback: string) => {
    const value = state.values?.[name];
    return typeof value === "string" ? value : fallback;
  };

  const [service, setService] = useState<string>(typed("service", parsed?.service.value ?? ""));
  const [weight, setWeight] = useState(typed("weight", parsed?.weightKg.value != null ? String(parsed.weightKg.value).replace(".", ",") : ""));
  const [paperTotal, setPaperTotal] = useState(typed("paperTotal", parsed?.total.value != null ? String(parsed.total.value) : ""));

  const error = (field: string) => (state.field === field ? state.message : undefined);
  const weightCheck = finalWeightSchema.safeParse(Number(weight.trim().replace(",", ".")));
  const validService = SERVICES.includes(service as Service) ? (service as Service) : null;
  const computed =
    weightCheck.success && validService ? Math.round(weightCheck.data * pricePerKg(validService, prices)) : null;
  const paperAmount = paperTotal.trim() === "" ? null : parseRupiah(paperTotal);
  const mismatch = computed !== null && paperAmount !== null && Number.isFinite(paperAmount) && paperAmount !== computed;

  return (
    <form action={formAction} className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Periksa dan lengkapi</h2>
        <button type="button" onClick={onRestart} className="press min-h-11 rounded-xl px-3 text-sm font-semibold text-brand hover:bg-brand-wash">
          Ganti foto
        </button>
      </div>

      {notice && <p role="status" className="rounded-xl bg-warn-wash px-4 py-3 text-sm font-medium text-warn">{notice}</p>}
      {state.message && !state.field && (
        <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
          {state.message}
        </p>
      )}

      {photoUrl && (
        <details open className="rounded-2xl border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Foto nota</summary>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL, never a remote image */}
          <img src={photoUrl} alt="Foto nota yang dipilih" className="max-h-80 w-full rounded-b-2xl object-contain" />
        </details>
      )}

      <Field id="name" label="Nama pelanggan" badge={<Mark field={parsed?.name} />} error={error("name")}>
        <input
          id="name"
          name="name"
          required
          autoComplete="off"
          defaultValue={typed("name", parsed?.name.value ?? "")}
          aria-invalid={state.field === "name"}
          aria-describedby="name-note"
          className={inputClass}
        />
      </Field>

      <Field
        id="phone"
        label="Nomor WhatsApp"
        badge={<Mark field={parsed?.phone} />}
        hint="Boleh kosong. Jika nomornya sudah terdaftar, pesanan tampil di akun pelanggan itu."
        error={error("phone")}
      >
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          defaultValue={typed("phone", localPhone(parsed?.phone.value ?? null))}
          aria-invalid={state.field === "phone"}
          aria-describedby="phone-note"
          className={inputClass}
        />
      </Field>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">
          Jenis layanan
          <Mark field={parsed?.service} />
        </legend>
        {SERVICES.map((option) => (
          <label
            key={option}
            className={`press flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 transition-colors duration-150 ${
              service === option ? "border-brand bg-brand-wash" : "border-line bg-surface"
            }`}
          >
            <input
              type="radio"
              name="service"
              value={option}
              required
              checked={service === option}
              onChange={() => setService(option)}
              className="size-5 accent-brand"
            />
            <span className="flex-1 font-semibold">{SERVICE_LABELS[option]}</span>
            <span className="font-mono text-sm">{formatRupiah(pricePerKg(option, prices))}/kg</span>
          </label>
        ))}
        {error("service") && <p role="alert" className="text-sm font-medium text-bad">{error("service")}</p>}
      </fieldset>

      <Field
        id="weight"
        label="Berat (kg)"
        badge={<Mark field={parsed?.weightKg} />}
        hint="Minimal 2 kg, kelipatan 0,1."
        error={error("weight")}
      >
        <input
          id="weight"
          name="weight"
          inputMode="decimal"
          required
          autoComplete="off"
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
          aria-invalid={state.field === "weight"}
          aria-describedby="weight-note"
          className={`${inputClass} font-mono text-lg font-semibold`}
        />
      </Field>

      <div className="rounded-2xl bg-brand-wash px-4 py-3" aria-live="polite">
        <p className="text-sm text-ink-soft">Harga dari daftar harga sekarang</p>
        <p className="font-mono text-xl font-semibold">
          {computed !== null && validService && weightCheck.success
            ? `${formatKg(weightCheck.data)} × ${formatRupiah(pricePerKg(validService, prices))} = ${formatRupiah(computed)}`
            : "Isi layanan dan berat"}
        </p>
      </div>

      <Field
        id="paperTotal"
        label="Total di nota (kalau ada)"
        badge={<Mark field={parsed?.total} />}
        hint="Hanya dicatat sebagai arsip. Harga pesanan memakai daftar harga sekarang."
        error={error("paperTotal")}
      >
        <input
          id="paperTotal"
          name="paperTotal"
          inputMode="numeric"
          autoComplete="off"
          value={paperTotal}
          onChange={(event) => setPaperTotal(event.target.value)}
          aria-invalid={state.field === "paperTotal"}
          aria-describedby="paperTotal-note"
          className={`${inputClass} font-mono`}
        />
      </Field>
      {mismatch && computed !== null && (
        <p role="status" className="-mt-3 rounded-xl bg-warn-wash px-4 py-3 text-sm font-medium text-warn">
          Total di nota ({formatRupiah(paperAmount!)}) berbeda dengan harga sekarang ({formatRupiah(computed)}). Pesanan memakai
          harga sekarang. Periksa lagi layanan dan berat.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="notaRef" label="Nomor nota (kalau ada)" hint="Satu nomor hanya bisa dicatat sekali." error={error("notaRef")}>
          <input
            id="notaRef"
            name="notaRef"
            maxLength={MAX_NOTA_REF_LENGTH}
            autoComplete="off"
            defaultValue={typed("notaRef", "")}
            aria-invalid={state.field === "notaRef"}
            aria-describedby="notaRef-note"
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field
          id="notaDate"
          label="Tanggal nota"
          badge={<Mark field={parsed?.date} />}
          hint="Kosongkan untuk hari ini."
          error={error("notaDate")}
        >
          <input
            id="notaDate"
            name="notaDate"
            type="date"
            max={today()}
            defaultValue={typed("notaDate", parsed?.date.value ?? "")}
            aria-invalid={state.field === "notaDate"}
            aria-describedby="notaDate-note"
            className={inputClass}
          />
        </Field>
      </div>

      <Field id="notes" label="Catatan (boleh kosong)" error={error("notes")}>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={typed("notes", "")}
          aria-invalid={state.field === "notes"}
          aria-describedby="notes-note"
          className={inputClass}
        />
      </Field>

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" name="paid" defaultChecked={state.values?.paid === true} className="size-5 accent-brand" />
        <span className="font-medium">Sudah dibayar</span>
      </label>

      {ocrText !== null && (
        <details className="rounded-2xl border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Teks hasil baca foto</summary>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words px-4 pb-4 font-mono text-sm text-ink-soft">
            {ocrText.trim() === "" ? "(tidak ada teks terbaca)" : ocrText}
          </pre>
        </details>
      )}

      <div className="flex flex-col gap-3 sm:flex-row-reverse">
        <button type="submit" disabled={pending} className={`${primaryButtonClass} sm:w-auto`}>
          {pending ? "Menyimpan…" : "Simpan pesanan"}
        </button>
        <button type="button" onClick={onRestart} className={secondaryButtonClass}>
          Mulai lagi
        </button>
      </div>
    </form>
  );
}
