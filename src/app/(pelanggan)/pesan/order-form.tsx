"use client";

import dynamic from "next/dynamic";
import { useState, useTransition } from "react";
import { createOrderAction } from "@/app/actions/orders";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { Field } from "@/components/ui";
import { formatKm, formatRupiah } from "@/lib/format";
import { distanceMeters, LAUNDRY_LOCATION } from "@/lib/geo";
import { MAX_ACCURACY_M, MAX_NOTES_LENGTH, ORDER_MESSAGES, orderInputSchema } from "@/lib/order";
import {
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  SERVICE_LABELS,
  SERVICES,
  WEIGHT_STEP_KG,
  pricePerKg,
  quote,
  weightSchema,
  type Prices,
  type Service,
} from "@/lib/pricing";
import type { Address } from "@/server/auth";
import { useLocation } from "./use-location";

// Leaflet needs `window`, so the map only loads in the browser.
const ZoneMap = dynamic(() => import("@/components/zone-map"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse bg-brand-wash" />,
});

const SERVICE_HINTS: Record<Service, string> = {
  cuci: "Dicuci dan dikeringkan",
  setrika: "Pakaian bersih disetrika rapi",
  cuci_setrika: "Paket hemat, dicuci lalu disetrika",
};

const NEW_ADDRESS = "new";

function parseWeight(text: string): number {
  const trimmed = text.trim().replace(",", ".");
  return trimmed === "" ? NaN : Number(trimmed);
}

function formatWeight(kg: number): string {
  return String(kg).replace(".", ",");
}

/** Moves the typed weight by one step. Reads the previous text, so quick double taps both count. */
function stepped(previousText: string, delta: number): string {
  const current = parseWeight(previousText);
  const base = weightSchema.safeParse(current).success ? current : MIN_WEIGHT_KG;
  return formatWeight(Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, base + delta)));
}

export function OrderForm({ prices, addresses }: { prices: Prices; addresses: Address[] }) {
  const { gps, retry } = useLocation();
  const [pending, startTransition] = useTransition();

  const [service, setService] = useState<Service>("cuci_setrika");
  const [weightText, setWeightText] = useState(formatWeight(MIN_WEIGHT_KG));
  const [addressChoice, setAddressChoice] = useState(addresses[0]?.id ?? NEW_ADDRESS);
  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const [saveAddress, setSaveAddress] = useState(true);
  const [notes, setNotes] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);

  const weight = parseWeight(weightText);
  const weightCheck = weightSchema.safeParse(weight);
  const weightError = weightCheck.success ? undefined : weightCheck.error.issues[0].message;

  const fix = gps.status === "ok" ? gps.fix : null;
  // Rounded like the server does, so the fee never differs by a rupiah at a km boundary.
  const distanceM = fix ? Math.round(distanceMeters(LAUNDRY_LOCATION, fix)) : null;
  const inaccurate = fix !== null && fix.accuracyM > MAX_ACCURACY_M;

  const price = quote(
    { service, weightKg: weightCheck.success ? weight : MIN_WEIGHT_KG, distanceM: distanceM ?? 0 },
    prices,
  );
  const outOfRange = distanceM !== null && price.zone === "out";

  const usingNewAddress = addressChoice === NEW_ADDRESS;
  const input = {
    service,
    weightKg: weight,
    address: usingNewAddress
      ? { kind: "new" as const, label, detail, save: saveAddress }
      : { kind: "saved" as const, savedId: addressChoice },
    location: fix,
    notes,
  };
  const addressCheck = orderInputSchema.shape.address.safeParse(input.address);
  const addressError = addressCheck.success ? undefined : addressCheck.error.issues[0].message;

  const locationProblem = describeLocationProblem(gps.status, fix?.accuracyM ?? 0, inaccurate, outOfRange, distanceM);
  const blocker = weightError ?? locationProblem?.short ?? addressError ?? null;

  const breakdown =
    price.zone === "out"
      ? "Di luar area layanan"
      : `Cucian ${formatRupiah(price.subtotal)} + antar ${
          distanceM === null ? "(menunggu lokasi)" : price.deliveryFee === 0 ? "gratis" : formatRupiah(price.deliveryFee)
        }`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocker || pending) return;
    setServerError(null);
    startTransition(async () => {
      const result = await createOrderAction(input);
      if (result) setServerError(result.message);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      <fieldset className="space-y-3">
        <legend className="mb-3 text-lg font-bold">Jenis layanan</legend>
        {SERVICES.map((option) => (
          <label
            key={option}
            className={`press flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 transition-colors duration-150 ${
              service === option ? "border-brand bg-brand-wash" : "border-line bg-surface"
            }`}
          >
            <input
              type="radio"
              name="service"
              value={option}
              checked={service === option}
              onChange={() => setService(option)}
              className="size-5 accent-brand"
            />
            <span className="flex-1">
              <span className="block font-semibold">{SERVICE_LABELS[option]}</span>
              <span className="block text-sm text-ink-soft">{SERVICE_HINTS[option]}</span>
            </span>
            <span className="font-mono text-sm font-semibold">{formatRupiah(pricePerKg(option, prices))}/kg</span>
          </label>
        ))}
      </fieldset>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Perkiraan berat</h2>
        <Field
          id="weight"
          label="Berat cucian (kg)"
          hint={`Minimal ${MIN_WEIGHT_KG} kg. Berat pasti ditimbang saat dijemput, harga mengikuti hasil timbangan.`}
          error={weightError}
        >
          <div className="flex items-center gap-2">
            <StepButton label="Kurangi 0,5 kg" onClick={() => setWeightText((text) => stepped(text, -WEIGHT_STEP_KG))}>
              −
            </StepButton>
            <input
              id="weight"
              inputMode="decimal"
              value={weightText}
              onChange={(event) => setWeightText(event.target.value)}
              aria-invalid={Boolean(weightError)}
              aria-describedby="weight-note"
              className={`${inputClass} text-center font-mono text-lg font-semibold`}
            />
            <StepButton label="Tambah 0,5 kg" onClick={() => setWeightText((text) => stepped(text, WEIGHT_STEP_KG))}>
              +
            </StepButton>
          </div>
        </Field>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Alamat jemput</h2>
        {addresses.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="sr-only">Pilih alamat</legend>
            {[...addresses.map((a) => ({ id: a.id, title: a.label, body: a.detail })), { id: NEW_ADDRESS, title: "Alamat baru", body: "" }].map((option) => (
              <label
                key={option.id}
                className={`press flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-colors duration-150 ${
                  addressChoice === option.id ? "border-brand bg-brand-wash" : "border-line bg-surface"
                }`}
              >
                <input
                  type="radio"
                  name="address"
                  value={option.id}
                  checked={addressChoice === option.id}
                  onChange={() => setAddressChoice(option.id)}
                  className="mt-1 size-5 accent-brand"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{option.title}</span>
                  {option.body && <span className="block break-words text-sm text-ink-soft">{option.body}</span>}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {usingNewAddress && (
          <div className="space-y-4">
            <Field id="address-label" label="Nama alamat">
              <input
                id="address-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Rumah, Kantor, Kos…"
                maxLength={40}
                className={inputClass}
              />
            </Field>
            <Field id="address-detail" label="Alamat lengkap" hint="Nama jalan, nomor rumah, RT/RW, dan patokan.">
              <textarea
                id="address-detail"
                value={detail}
                onChange={(event) => setDetail(event.target.value)}
                rows={3}
                maxLength={300}
                className={inputClass}
              />
            </Field>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={saveAddress}
                onChange={(event) => setSaveAddress(event.target.checked)}
                className="size-5 accent-brand"
              />
              <span className="text-sm font-medium">Simpan ke profil untuk pesanan berikutnya</span>
            </label>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Lokasi jemput</h2>
        <div className="isolate overflow-hidden rounded-2xl border border-line">
          <ZoneMap position={fix} />
        </div>
        <div aria-live="polite" className="space-y-3">
          <LocationStatus
            problem={locationProblem}
            distanceM={distanceM}
            fee={price.zone === "paid" ? price.deliveryFee : 0}
            locating={gps.status === "locating"}
          />
          {gps.status !== "locating" && (
            <button type="button" onClick={retry} className={`${secondaryButtonClass} w-full`}>
              Cari lokasi lagi
            </button>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Catatan</h2>
        <Field id="notes" label="Pesan untuk kami (boleh dikosongkan)">
          <textarea
            id="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={MAX_NOTES_LENGTH}
            placeholder="Contoh: pisahkan baju putih, jangan pakai pewangi"
            className={inputClass}
          />
        </Field>
        <p className="text-right text-sm text-ink-soft">
          <span className="font-mono">
            {notes.length}/{MAX_NOTES_LENGTH}
          </span>
        </p>
      </section>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-4 space-y-3 border-t border-line bg-surface px-4 py-4">
        <div>
          <div className="flex items-baseline justify-between text-base font-bold">
            <span>Perkiraan total</span>
            <span className="font-mono">{price.zone === "out" ? "—" : formatRupiah(price.total)}</span>
          </div>
          <p className="text-sm text-ink-soft">{breakdown}</p>
        </div>

        {(blocker || serverError) && (
          <p role="alert" className="text-sm font-medium text-bad">
            {serverError ?? blocker}
          </p>
        )}

        <button type="submit" disabled={Boolean(blocker) || pending} className={primaryButtonClass}>
          {pending ? "Mengirim pesanan…" : "Pesan sekarang"}
        </button>
      </div>
    </form>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="press flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-2xl font-semibold hover:bg-brand-wash"
    >
      {children}
    </button>
  );
}

/** `text` explains in the location panel; `short` is what the order bar shows. */
type LocationProblem = { text: string; short: string } | null;

function describeLocationProblem(
  status: "locating" | "ok" | "denied" | "unavailable" | "timeout",
  accuracyM: number,
  inaccurate: boolean,
  outOfRange: boolean,
  distanceM: number | null,
): LocationProblem {
  switch (status) {
    case "locating":
      return { text: "Mendeteksi lokasimu…", short: "Menunggu lokasi terdeteksi" };
    case "denied":
      return {
        text: "Izin lokasi ditolak. Buka pengaturan browser, izinkan lokasi untuk situs ini, lalu tekan Cari lokasi lagi.",
        short: "Izinkan akses lokasi dulu",
      };
    case "unavailable":
      return {
        text: "Lokasi tidak tersedia di perangkat ini. Aktifkan GPS lalu tekan Cari lokasi lagi.",
        short: "Aktifkan GPS dulu",
      };
    case "timeout":
      return {
        text: "Lokasi terlalu lama dicari. Coba lagi di dekat jendela atau di luar ruangan.",
        short: "Lokasi belum terdeteksi",
      };
    case "ok":
      if (inaccurate) {
        return { text: ORDER_MESSAGES.location_inaccurate(accuracyM), short: "Lokasi kurang akurat, cari lagi" };
      }
      if (outOfRange && distanceM !== null) {
        return { text: ORDER_MESSAGES.out_of_range(formatKm(distanceM)), short: "Di luar area layanan" };
      }
      return null;
  }
}

function LocationStatus({
  problem,
  distanceM,
  fee,
  locating,
}: {
  problem: LocationProblem;
  distanceM: number | null;
  fee: number;
  locating: boolean;
}) {
  if (problem) {
    const color = locating ? "bg-warn-wash text-warn" : "bg-bad-wash text-bad";
    return <p className={`rounded-xl px-4 py-3 text-sm font-medium ${color}`}>{problem.text}</p>;
  }
  if (distanceM === null) return null;
  return fee === 0 ? (
    <p className="rounded-xl bg-ok-wash px-4 py-3 text-sm font-medium text-ok">
      Lokasimu {formatKm(distanceM)} dari Alen Laundry. Jemput dan antar gratis.
    </p>
  ) : (
    <p className="rounded-xl bg-warn-wash px-4 py-3 text-sm font-medium text-warn">
      Lokasimu {formatKm(distanceM)} dari Alen Laundry. Ongkos jemput antar {formatRupiah(fee)}.
    </p>
  );
}
