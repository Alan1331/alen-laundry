"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthFormState } from "@/app/actions/auth";
import { Field, PasswordInput } from "@/components/ui";
import { inputClass, primaryButtonClass } from "@/components/styles";

const initial: AuthFormState = {};

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Masuk</h1>
        <p className="mt-1 text-ink-soft">Pakai nomor WhatsApp dan kata sandi kamu.</p>
      </div>

      {state.message && (
        <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
          {state.message}
        </p>
      )}

      <input type="hidden" name="next" value={next} />

      <Field id="phone" label="Nomor WhatsApp">
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          defaultValue={state.values?.phone}
          className={inputClass}
        />
      </Field>

      <Field id="password" label="Kata sandi">
        <PasswordInput id="password" name="password" autoComplete="current-password" />
      </Field>

      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Memeriksa…" : "Masuk"}
      </button>

      <p className="text-center text-sm text-ink-soft">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-semibold text-brand underline-offset-2 hover:underline">
          Daftar
        </Link>
      </p>
    </form>
  );
}
