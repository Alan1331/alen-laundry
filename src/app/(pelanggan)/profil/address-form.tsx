"use client";

import { useActionState, useEffect, useRef } from "react";
import { addAddressAction, type AddressFormState } from "@/app/actions/addresses";
import { Field } from "@/components/ui";
import { inputClass, primaryButtonClass } from "@/components/styles";

const initial: AddressFormState = {};

export function AddressForm() {
  const [state, formAction, pending] = useActionState(addAddressAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  const error = (field: "label" | "detail") => (state.field === field ? state.message : undefined);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <Field id="label" label="Nama alamat" error={error("label")}>
        <input
          id="label"
          name="label"
          placeholder="Rumah, Kantor, Kos…"
          maxLength={40}
          required
          defaultValue={state.values?.label}
          aria-invalid={state.field === "label"}
          aria-describedby="label-note"
          className={inputClass}
        />
      </Field>

      <Field
        id="detail"
        label="Alamat lengkap"
        hint="Nama jalan, nomor rumah, RT/RW, dan patokan."
        error={error("detail")}
      >
        <textarea
          id="detail"
          name="detail"
          rows={3}
          maxLength={300}
          required
          defaultValue={state.values?.detail}
          aria-invalid={state.field === "detail"}
          aria-describedby="detail-note"
          className={inputClass}
        />
      </Field>

      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Menyimpan…" : "Simpan alamat"}
      </button>

      <p aria-live="polite" className="text-center text-sm font-medium text-ok">
        {state.saved && !state.message ? "Alamat tersimpan." : ""}
      </p>
    </form>
  );
}
