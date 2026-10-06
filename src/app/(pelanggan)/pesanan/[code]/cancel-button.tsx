"use client";

import { useActionState, useState } from "react";
import { cancelOrderAction, type CancelState } from "@/app/actions/cancel-order";
import { secondaryButtonClass } from "@/components/styles";

const initial: CancelState = {};

/** Two taps on purpose: the first asks, the second cancels. */
export function CancelButton({ code }: { code: string }) {
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState(cancelOrderAction, initial);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={`${secondaryButtonClass} w-full text-bad`}>
        Batalkan pesanan
      </button>
    );
  }

  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-bad/30 bg-bad-wash p-4">
      <input type="hidden" name="code" value={code} />
      <p className="font-semibold text-bad">Batalkan pesanan ini?</p>
      <p className="text-sm text-ink-soft">Pesanan yang dibatalkan tidak bisa dikembalikan. Kamu bisa membuat pesanan baru kapan saja.</p>
      {state.message && (
        <p role="alert" className="text-sm font-medium text-bad">
          {state.message}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="press min-h-12 flex-1 rounded-xl bg-bad px-4 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Membatalkan…" : "Ya, batalkan"}
        </button>
        <button type="button" onClick={() => setAsking(false)} className={`${secondaryButtonClass} flex-1`}>
          Tidak
        </button>
      </div>
    </form>
  );
}
