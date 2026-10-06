"use client";

import { useActionState, useState } from "react";
import { saveExpenseAction, voidExpenseAction, type ExpenseFormState, type VoidState } from "@/app/actions/expenses";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { Field } from "@/components/ui";
import { EXPENSE_CATEGORIES, EXPENSE_LABELS, MAX_EXPENSE_NOTE } from "@/lib/expenses";
import { formatRupiah } from "@/lib/format";
import { formatDayShort } from "@/lib/period";
import type { ExpenseItem } from "@/server/expenses";

const initialForm: ExpenseFormState = {};
const initialVoid: VoidState = {};

function ExpenseForm({ today, editing, onDone }: { today: string; editing: ExpenseItem | null; onDone: () => void }) {
  // React clears an uncontrolled form after a successful action; the wrapper tells the parent to stop editing.
  const [state, formAction, pending] = useActionState(async (previous: ExpenseFormState, formData: FormData) => {
    const next = await saveExpenseAction(previous, formData);
    if (next.saved && !next.message) onDone();
    return next;
  }, initialForm);

  const typed = (name: keyof NonNullable<ExpenseFormState["values"]>, fallback: string) => state.values?.[name] ?? fallback;
  const error = (field: string) => (state.field === field ? state.message : undefined);

  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-lg font-bold">{editing ? "Ubah pengeluaran" : "Catat pengeluaran"}</h2>
      {editing && <input type="hidden" name="id" value={editing.id} />}

      <Field id="expense-date" label="Tanggal" error={error("date")}>
        <input
          id="expense-date"
          name="date"
          type="date"
          required
          max={today}
          defaultValue={typed("date", editing?.date ?? today)}
          aria-invalid={state.field === "date"}
          aria-describedby="expense-date-note"
          className={inputClass}
        />
      </Field>

      <Field id="expense-category" label="Untuk apa" error={error("category")}>
        <select
          id="expense-category"
          name="category"
          required
          defaultValue={typed("category", editing?.category ?? "")}
          aria-invalid={state.field === "category"}
          aria-describedby="expense-category-note"
          className={inputClass}
        >
          <option value="" disabled>
            Pilih kategori
          </option>
          {EXPENSE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {EXPENSE_LABELS[category]}
            </option>
          ))}
        </select>
      </Field>

      <Field id="expense-amount" label="Jumlah (Rp)" hint="Contoh: 85.000" error={error("amount")}>
        <input
          id="expense-amount"
          name="amount"
          inputMode="numeric"
          autoComplete="off"
          required
          defaultValue={typed("amount", editing ? String(editing.amount) : "")}
          aria-invalid={state.field === "amount"}
          aria-describedby="expense-amount-note"
          className={`${inputClass} font-mono text-lg font-semibold`}
        />
      </Field>

      <Field id="expense-note" label="Catatan (boleh kosong)" hint="Contoh: pewangi 5 liter" error={error("note")}>
        <input
          id="expense-note"
          name="note"
          maxLength={MAX_EXPENSE_NOTE}
          autoComplete="off"
          defaultValue={typed("note", editing?.note ?? "")}
          aria-invalid={state.field === "note"}
          aria-describedby="expense-note-note"
          className={inputClass}
        />
      </Field>

      {state.message && !state.field && (
        <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
          {state.message}
        </p>
      )}

      <p aria-live="polite" className="text-center text-sm font-medium text-ok">
        {state.saved && !state.message ? "Pengeluaran tersimpan." : ""}
      </p>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={`${primaryButtonClass} flex-1`}>
          {pending ? "Menyimpan…" : editing ? "Simpan perubahan" : "Simpan pengeluaran"}
        </button>
        {editing && (
          <button type="button" onClick={onDone} className={secondaryButtonClass}>
            Batal
          </button>
        )}
      </div>
    </form>
  );
}

/** Voiding can't be undone, so it takes a second tap. */
function VoidButton({ item }: { item: ExpenseItem }) {
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState(voidExpenseAction, initialVoid);

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label={`Batalkan catatan ${EXPENSE_LABELS[item.category]} ${formatRupiah(item.amount)}`}
        className="press min-h-11 rounded-xl px-3 text-sm font-semibold text-bad hover:bg-bad-wash"
      >
        Batalkan
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={item.id} />
      <button type="submit" disabled={pending} className="press min-h-11 rounded-xl bg-bad px-3 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Membatalkan…" : "Ya, batalkan catatan"}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="press min-h-11 rounded-xl px-3 text-sm font-semibold hover:bg-brand-wash">
        Tidak
      </button>
      {state.message && (
        <p role="alert" className="w-full text-sm font-medium text-bad">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function ExpenseManager({ items, today }: { items: ExpenseItem[]; today: string }) {
  const [editing, setEditing] = useState<ExpenseItem | null>(null);

  return (
    <div className="space-y-8">
      <ExpenseForm key={editing?.id ?? "new"} today={today} editing={editing} onDone={() => setEditing(null)} />

      <section aria-labelledby="list-heading" className="space-y-3">
        <h2 id="list-heading" className="text-lg font-bold">
          Daftar pengeluaran
        </h2>
        {items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">Belum ada pengeluaran di bulan ini.</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {items.map((item) => (
              <li key={item.id} className={`space-y-2 p-4 ${editing?.id === item.id ? "bg-brand-wash" : ""}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-semibold">{EXPENSE_LABELS[item.category]}</p>
                  <p className="font-mono font-semibold">{formatRupiah(item.amount)}</p>
                </div>
                <p className="text-sm text-ink-soft">
                  {formatDayShort(item.date)}
                  {item.note ? `, ${item.note}` : ""}
                </p>
                <div className="-ml-3 flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      window.scrollTo({ top: 0 });
                    }}
                    className="press min-h-11 rounded-xl px-3 text-sm font-semibold text-brand hover:bg-brand-wash"
                  >
                    Ubah
                  </button>
                  <VoidButton item={item} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
