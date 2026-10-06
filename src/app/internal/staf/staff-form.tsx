"use client";

import { useActionState, useEffect, useRef } from "react";
import { createStaffAction, type StaffFormState } from "@/app/actions/staff-accounts";
import { inputClass, primaryButtonClass } from "@/components/styles";
import { Field, PasswordInput } from "@/components/ui";
import { ROLE_LABELS, STAFF_ROLE_OPTIONS } from "@/lib/staff";

const initial: StaffFormState = {};

export function StaffForm() {
  const [state, formAction, pending] = useActionState(createStaffAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  const error = (field: NonNullable<StaffFormState["field"]>) => (state.field === field ? state.message : undefined);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <Field id="staff-name" label="Nama" error={error("name")}>
        <input
          id="staff-name"
          name="name"
          autoComplete="off"
          required
          defaultValue={state.values?.name}
          aria-invalid={state.field === "name"}
          aria-describedby="staff-name-note"
          className={inputClass}
        />
      </Field>

      <Field id="staff-phone" label="Nomor WhatsApp" hint="Dipakai untuk masuk." error={error("phone")}>
        <input
          id="staff-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          required
          defaultValue={state.values?.phone}
          aria-invalid={state.field === "phone"}
          aria-describedby="staff-phone-note"
          className={inputClass}
        />
      </Field>

      <Field id="staff-role" label="Peran" error={error("role")}>
        <select
          id="staff-role"
          name="role"
          required
          defaultValue={state.values?.role ?? "employee"}
          aria-invalid={state.field === "role"}
          aria-describedby="staff-role-note"
          className={inputClass}
        >
          {STAFF_ROLE_OPTIONS.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </Field>

      <Field
        id="staff-password"
        label="Kata sandi awal"
        hint="Minimal 8 karakter. Beri tahu kata sandi ini langsung ke yang bersangkutan."
        error={error("password")}
      >
        <PasswordInput id="staff-password" name="password" autoComplete="new-password" invalid={state.field === "password"} />
      </Field>

      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Menyimpan…" : "Tambah staf"}
      </button>
      <p aria-live="polite" className="text-center text-sm font-medium text-ok">
        {state.saved && !state.message ? "Staf ditambahkan." : ""}
      </p>
    </form>
  );
}
