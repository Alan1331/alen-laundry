// Plain module (no "use client") so server components can import these strings.
export const inputClass =
  "block w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink " +
  "placeholder:text-ink-soft/60 aria-[invalid=true]:border-bad";

export const primaryButtonClass =
  "press inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 py-3 " +
  "text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-60";

export const secondaryButtonClass =
  "press inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 py-3 " +
  "text-base font-semibold text-ink hover:bg-brand-wash disabled:opacity-60";
