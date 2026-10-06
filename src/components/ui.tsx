"use client";

import { useState, type ReactNode } from "react";
import { inputClass } from "./styles";

export function Field({
  id,
  label,
  badge,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  /** Small note beside the label, for example that OCR was unsure of this field. */
  badge?: ReactNode;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
        {badge}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-note`} className="text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-note`} role="alert" className="text-sm font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordInput({
  id,
  name,
  autoComplete,
  invalid,
}: {
  id: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  invalid?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        aria-invalid={invalid}
        aria-describedby={`${id}-note`}
        className={`${inputClass} pr-24`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-wash"
      >
        {visible ? "Sembunyikan" : "Tampilkan"}
      </button>
    </div>
  );
}
