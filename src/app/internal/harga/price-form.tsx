"use client";

import { useActionState } from "react";
import { savePricesAction, type PricesFormState } from "@/app/actions/prices";
import { inputClass, primaryButtonClass } from "@/components/styles";
import { Field } from "@/components/ui";
import type { Prices } from "@/lib/pricing";

const initial: PricesFormState = {};

const GROUPS: { title: string; fields: { name: keyof Prices; label: string; hint?: string }[] }[] = [
  {
    title: "Harga cucian",
    fields: [
      { name: "washPerKg", label: "Harga Cuci per KG" },
      { name: "ironPerKg", label: "Harga Setrika per KG" },
      { name: "washIronPerKg", label: "Harga Bundling Cuci & Setrika per KG" },
    ],
  },
  {
    title: "Ongkos jemput antar",
    fields: [
      {
        name: "deliveryStarter",
        label: "Harga Starter Delivery (di atas 5 KM)",
        hint: "Dikenakan sekali per pesanan jika lokasi 5–10 km. Di bawah 5 km gratis.",
      },
      {
        name: "deliveryPerKm",
        label: "Harga Tambahan Delivery per KM",
        hint: "Ditambahkan untuk setiap km di atas 5 km (sisa kurang dari 1 km dihitung 1 km penuh).",
      },
    ],
  },
];

export function PriceForm({ prices }: { prices: Prices }) {
  const [state, formAction, pending] = useActionState(savePricesAction, initial);

  return (
    <form action={formAction} className="space-y-8">
      {GROUPS.map((group) => (
        <fieldset key={group.title} className="space-y-4">
          <legend className="mb-1 text-lg font-bold">{group.title}</legend>
          {group.fields.map((field) => (
            <Field
              key={field.name}
              id={field.name}
              label={field.label}
              hint={field.hint}
              error={state.field === field.name ? state.message : undefined}
            >
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-mono text-ink-soft">
                  Rp
                </span>
                <input
                  id={field.name}
                  name={field.name}
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  defaultValue={state.values?.[field.name] ?? String(prices[field.name])}
                  aria-invalid={state.field === field.name}
                  aria-describedby={`${field.name}-note`}
                  className={`${inputClass} pl-12 font-mono text-lg font-semibold`}
                />
              </div>
            </Field>
          ))}
        </fieldset>
      ))}

      {state.message && !state.field && (
        <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
          {state.message}
        </p>
      )}

      <div className="space-y-2">
        <button type="submit" disabled={pending} className={primaryButtonClass}>
          {pending ? "Menyimpan…" : "Simpan harga"}
        </button>
        <p aria-live="polite" className="text-center text-sm font-medium text-ok">
          {state.saved && !state.message ? "Harga tersimpan. Pesanan baru memakai harga ini." : ""}
        </p>
      </div>
    </form>
  );
}
