"use client";

import { useActionState, useState } from "react";
import { advanceAction, markPaidAction, weighAction, type ActionState } from "@/app/actions/staff";
import { primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { Field } from "@/components/ui";
import { WeightInput } from "@/components/weight-input";
import type { OrderStatus } from "@/lib/status";

const initial: ActionState = {};

export type MoveOption = { to: OrderStatus; label: string };

/** Status changes can't be undone, so each one takes a second tap to confirm. */
function MoveButton({ code, move, blockedReason }: { code: string; move: MoveOption; blockedReason?: string }) {
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState(advanceAction, initial);

  if (blockedReason) {
    return (
      <div className="space-y-2">
        <button type="button" disabled className={`${primaryButtonClass}`}>
          {move.label}
        </button>
        <p className="text-sm text-ink-soft">{blockedReason}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="to" value={move.to} />
      {asking ? (
        <div className="flex gap-3">
          <button type="submit" disabled={pending} className={`${primaryButtonClass} flex-1`}>
            {pending ? "Menyimpan…" : `Ya, ${move.label.toLowerCase()}`}
          </button>
          <button type="button" onClick={() => setAsking(false)} className={secondaryButtonClass}>
            Batal
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={primaryButtonClass}>
          {move.label}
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

function WeighForm({ code, defaultWeight, weighed }: { code: string; defaultWeight: string; weighed: boolean }) {
  const [state, formAction, pending] = useActionState(weighAction, initial);
  const [weight, setWeight] = useState(defaultWeight);

  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <input type="hidden" name="code" value={code} />
      <Field
        id="weight"
        label={weighed ? "Ubah berat timbangan (kg)" : "Berat timbangan (kg)"}
        hint="Minimal 2 kg. Tulis dengan koma, misalnya 3,5 atau 3,25. Harga dihitung ulang otomatis."
        error={state.message}
      >
        <WeightInput
          id="weight"
          name="weight"
          value={weight}
          onValueChange={setWeight}
          aria-invalid={Boolean(state.message)}
          aria-describedby="weight-note"
        />
      </Field>
      <button type="submit" disabled={pending} className={weighed ? secondaryButtonClass + " w-full" : primaryButtonClass}>
        {pending ? "Menyimpan…" : weighed ? "Simpan berat baru" : "Simpan berat"}
      </button>
      <p aria-live="polite" className="text-sm font-medium text-ok">
        {state.done && !state.message ? "Berat tersimpan." : ""}
      </p>
    </form>
  );
}

function PayButton({ code }: { code: string }) {
  const [state, formAction, pending] = useActionState(markPaidAction, initial);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="code" value={code} />
      <button type="submit" disabled={pending} className={`${secondaryButtonClass} w-full`}>
        {pending ? "Menyimpan…" : "Tandai lunas"}
      </button>
      {state.message && (
        <p role="alert" className="text-sm font-medium text-bad">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function OrderActions({
  code,
  moves,
  showWeigh,
  weighed,
  defaultWeight,
  canPay,
}: {
  code: string;
  moves: MoveOption[];
  showWeigh: boolean;
  weighed: boolean;
  defaultWeight: string;
  canPay: boolean;
}) {
  if (moves.length === 0 && !showWeigh && !canPay) {
    return <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">Tidak ada tindakan untuk kamu di tahap ini.</p>;
  }

  return (
    <div className="space-y-4">
      {showWeigh && <WeighForm code={code} defaultWeight={defaultWeight} weighed={weighed} />}
      {moves.map((move) => (
        <MoveButton
          key={move.to}
          code={code}
          move={move}
          blockedReason={move.to === "diproses" && !weighed ? "Timbang cucian dulu sebelum mulai dikerjakan." : undefined}
        />
      ))}
      {canPay && <PayButton code={code} />}
    </div>
  );
}
