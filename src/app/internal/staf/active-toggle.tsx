"use client";

import { useActionState, useState } from "react";
import { setActiveAction, type ToggleState } from "@/app/actions/staff-accounts";
import { secondaryButtonClass } from "@/components/styles";

const initial: ToggleState = {};

/** Switching someone off takes a second tap. Switching them back on does not. */
export function ActiveToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState(setActiveAction, initial);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={String(!active)} />
      {active && !asking ? (
        <button
          type="button"
          onClick={() => setAsking(true)}
          aria-label={`Nonaktifkan ${name}`}
          className="press min-h-11 rounded-xl px-4 text-sm font-semibold text-bad hover:bg-bad-wash"
        >
          Nonaktifkan
        </button>
      ) : active ? (
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={pending}
            aria-label={`Ya, nonaktifkan ${name}`}
            className="press min-h-11 rounded-xl bg-bad px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {pending ? "Menyimpan…" : "Ya, nonaktifkan"}
          </button>
          <button type="button" onClick={() => setAsking(false)} className={`${secondaryButtonClass} min-h-11 px-4 text-sm`}>
            Batal
          </button>
        </div>
      ) : (
        <button
          type="submit"
          disabled={pending}
          aria-label={`Aktifkan ${name}`}
          className={`${secondaryButtonClass} min-h-11 px-4 text-sm`}
        >
          {pending ? "Menyimpan…" : "Aktifkan lagi"}
        </button>
      )}
      {state.message && (
        <p role="alert" className="text-sm font-medium text-bad">
          {state.message}
        </p>
      )}
    </form>
  );
}
