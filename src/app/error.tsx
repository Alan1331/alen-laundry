"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
      <h1 className="text-2xl font-bold">Ada yang tidak beres</h1>
      <p className="text-ink-soft">Halaman ini gagal dimuat. Coba lagi sebentar lagi. Datamu aman.</p>
      <button
        type="button"
        onClick={reset}
        className="press inline-flex min-h-12 w-fit items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-strong"
      >
        Coba lagi
      </button>
    </main>
  );
}
