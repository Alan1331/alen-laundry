"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthFormState } from "@/app/actions/auth";
import { Field, PasswordInput } from "@/components/ui";
import { inputClass, primaryButtonClass } from "@/components/styles";

const initial: AuthFormState = {};

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initial);
  const error = (field: NonNullable<AuthFormState["field"]>) => (state.field === field ? state.message : undefined);

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Daftar</h1>
        <p className="mt-1 text-ink-soft">Buat akun untuk pesan laundry jemput antar.</p>
      </div>

      <Field id="name" label="Nama" error={error("name")}>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          defaultValue={state.values?.name}
          aria-invalid={state.field === "name"}
          aria-describedby="name-note"
          className={inputClass}
        />
      </Field>

      <Field
        id="phone"
        label="Nomor WhatsApp"
        hint="Dipakai untuk masuk. Contoh: 0812 3456 7890"
        error={error("phone")}
      >
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          defaultValue={state.values?.phone}
          aria-invalid={state.field === "phone"}
          aria-describedby="phone-note"
          className={inputClass}
        />
      </Field>

      <Field id="password" label="Kata sandi" hint="Minimal 8 karakter" error={error("password")}>
        <PasswordInput id="password" name="password" autoComplete="new-password" invalid={state.field === "password"} />
      </Field>

      {state.message && !state.field && (
        <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
          {state.message}
        </p>
      )}

      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Mendaftarkan…" : "Daftar"}
      </button>

      <p className="text-center text-sm text-ink-soft">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="font-semibold text-brand underline-offset-2 hover:underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}
