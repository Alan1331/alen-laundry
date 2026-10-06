import type { Metadata } from "next";
import Link from "next/link";
import { EXPENSE_LABELS } from "@/lib/expenses";
import { formatRupiah } from "@/lib/format";
import { formatMonth, jakartaDay, resolveMonth, shiftMonth } from "@/lib/period";
import { getDb } from "@/server/db";
import { listExpenses } from "@/server/expenses";
import { requireStaff } from "@/server/session";
import { ExpenseManager } from "./expense-manager";

export const metadata: Metadata = { title: "Pengeluaran | Alen Laundry" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const user = await requireStaff("/internal/pengeluaran", ["admin"]);
  const now = new Date();
  const { month, from, to } = resolveMonth((await searchParams).bulan, now);
  const currentMonth = jakartaDay(now).slice(0, 7);

  const list = await listExpenses(await getDb(), user, { from, to });
  if (!list.ok) throw new Error(list.message);
  const biggest = Math.max(1, ...list.byCategory.map((row) => row.total));

  const nav = "press flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-brand hover:bg-brand-wash";

  return (
    <main className="space-y-8">
      <h1 className="text-2xl font-bold">Pengeluaran</h1>

      <div className="flex items-center justify-between gap-2">
        <Link href={`/internal/pengeluaran?bulan=${shiftMonth(month, -1)}`} className={nav} aria-label="Bulan sebelumnya">
          ← {formatMonth(shiftMonth(month, -1))}
        </Link>
        {month !== currentMonth && (
          <Link href="/internal/pengeluaran" className={nav}>
            Bulan ini
          </Link>
        )}
        {month < currentMonth && (
          <Link href={`/internal/pengeluaran?bulan=${shiftMonth(month, 1)}`} className={nav} aria-label="Bulan berikutnya">
            {formatMonth(shiftMonth(month, 1))} →
          </Link>
        )}
      </div>

      <section aria-labelledby="total-heading" className="space-y-4 rounded-2xl border border-line bg-surface p-4">
        <div>
          <h2 id="total-heading" className="text-sm font-semibold text-ink-soft">
            Total {formatMonth(month)}
          </h2>
          <p className="text-3xl font-bold">{formatRupiah(list.total)}</p>
        </div>
        {list.byCategory.length > 0 && (
          <ul className="space-y-3">
            {list.byCategory.map((row) => (
              <li key={row.category} className="space-y-1">
                <div className="flex justify-between gap-3 text-sm">
                  <span>{EXPENSE_LABELS[row.category]}</span>
                  <span className="font-mono font-semibold">{formatRupiah(row.total)}</span>
                </div>
                <div className="h-2 rounded-full bg-bg">
                  <div className="h-2 rounded-full bg-viz-orange" style={{ width: `${Math.max(2, (row.total / biggest) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ExpenseManager items={list.items} today={jakartaDay(now)} />
    </main>
  );
}
