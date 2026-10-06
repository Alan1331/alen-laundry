import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/charts/bar-list";
import { DayColumns, DayLines } from "@/components/charts/day-charts";
import { StatTile } from "@/components/charts/stat-tile";
import { TableView } from "@/components/charts/table-view";
import { primaryButtonClass } from "@/components/styles";
import { formatRupiah } from "@/lib/format";
import { PRESETS, formatDayLong, formatDayShort, formatPeriod, resolvePeriod } from "@/lib/period";
import { SERVICE_LABELS } from "@/lib/pricing";
import { STATUS_LABELS } from "@/lib/status";
import { percentChange } from "@/lib/stats";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { getDashboard } from "@/server/stats";

export const metadata: Metadata = { title: "Dasbor | Alen Laundry" };

type Query = { periode?: string; dari?: string; sampai?: string };

const BLUE = "var(--viz-blue)";
const ORANGE = "var(--viz-orange)";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Query> }) {
  const user = await requireStaff("/internal/dasbor", ["admin"]);
  const query = await searchParams;
  const now = new Date();

  const asked = resolvePeriod(query, now);
  const resolved = asked.ok ? asked : resolvePeriod({}, now);
  if (!resolved.ok) throw new Error(resolved.message);
  const problem = asked.ok ? null : asked.message;

  const dashboard = await getDashboard(await getDb(), user, resolved.period);
  if (!dashboard.ok) throw new Error(dashboard.message);
  const { current, previous } = dashboard;
  const { totals } = current;
  const dates = current.perDay.map((day) => day.date);

  const chip = (active: boolean) =>
    `press flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
      active ? "border-brand bg-brand text-white" : "border-line bg-surface hover:bg-brand-wash"
    }`;

  const nothingYet = totals.orders === 0 && totals.paid === 0 && totals.expenses === 0;

  return (
    <main className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Dasbor</h1>
        <p className="mt-1 text-ink-soft">
          {formatPeriod(current.period)}, dibandingkan dengan {formatPeriod(previous.period)}.
        </p>
      </div>

      <section aria-label="Pilih periode" className="space-y-3">
        <nav aria-label="Periode" className="-mx-4 overflow-x-auto px-4">
          <ul className="flex gap-2 pb-1">
            {PRESETS.map((preset) => (
              <li key={preset.key}>
                <Link href={`/internal/dasbor?periode=${preset.key}`} aria-current={current.period.key === preset.key ? "true" : undefined} className={chip(current.period.key === preset.key)}>
                  {preset.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <details className="rounded-2xl border border-line bg-surface" open={current.period.key === "kustom" || Boolean(problem)}>
          <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Pilih tanggal sendiri</summary>
          <form action="/internal/dasbor" className="flex flex-wrap items-end gap-3 border-t border-line p-4">
            <label className="space-y-1 text-sm font-semibold">
              Dari
              <input type="date" name="dari" required defaultValue={current.period.from} className="block rounded-xl border border-line bg-surface px-3 py-2.5 font-normal" />
            </label>
            <label className="space-y-1 text-sm font-semibold">
              Sampai
              <input type="date" name="sampai" required defaultValue={current.period.to} className="block rounded-xl border border-line bg-surface px-3 py-2.5 font-normal" />
            </label>
            <button type="submit" className={`${primaryButtonClass} w-auto`}>
              Tampilkan
            </button>
            <p className="w-full text-sm text-ink-soft">Paling lama 92 hari.</p>
          </form>
        </details>

        {problem && (
          <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
            {problem} Menampilkan 7 hari terakhir.
          </p>
        )}
      </section>

      {nothingYet && (
        <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">
          Belum ada pesanan, pembayaran atau pengeluaran di periode ini. Coba pilih periode lain.
        </p>
      )}

      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3">
        <StatTile
          label="Pesanan"
          value={String(totals.orders)}
          note={`${totals.online} online, ${totals.offline} langsung di toko`}
          change={percentChange(totals.orders, previous.totals.orders)}
        />
        <StatTile label="Omzet" value={formatRupiah(totals.omzet)} note="Nilai pesanan yang masuk" change={percentChange(totals.omzet, previous.totals.omzet)} />
        <StatTile label="Terbayar" value={formatRupiah(totals.paid)} note="Uang yang sudah diterima" change={percentChange(totals.paid, previous.totals.paid)} />
        <StatTile label="Belum dibayar" value={formatRupiah(totals.unpaid)} note="Dari pesanan di periode ini" />
        <StatTile
          label="Pengeluaran"
          value={formatRupiah(totals.expenses)}
          change={percentChange(totals.expenses, previous.totals.expenses)}
          upIsGood={false}
        />
        <StatTile label="Laba kas" value={formatRupiah(totals.cashProfit)} note="Terbayar dikurangi pengeluaran" change={percentChange(totals.cashProfit, previous.totals.cashProfit)} />
      </section>
      {totals.cancelled > 0 && <p className="-mt-4 text-sm text-ink-soft">{totals.cancelled} pesanan dibatalkan, tidak masuk hitungan di atas.</p>}

      <section aria-labelledby="money-heading" className="space-y-3">
        <h2 id="money-heading" className="text-lg font-bold">
          Uang masuk dan keluar per hari
        </h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <li className="flex items-center gap-2">
            <span className="h-0.5 w-5 rounded-full" style={{ background: BLUE }} />
            Terbayar
          </li>
          <li className="flex items-center gap-2">
            <span className="h-0.5 w-5 rounded-full" style={{ background: ORANGE }} />
            Pengeluaran
          </li>
        </ul>
        <DayLines
          label="Uang masuk dan keluar per hari"
          dates={dates}
          unit="rupiah"
          series={[
            { name: "Terbayar", color: BLUE, values: current.perDay.map((day) => day.paid) },
            { name: "Pengeluaran", color: ORANGE, values: current.perDay.map((day) => day.expenses) },
          ]}
        />
        <TableView
          caption="Uang masuk dan keluar per hari"
          columns={["Tanggal", "Terbayar", "Pengeluaran"]}
          rows={current.perDay.map((day) => [formatDayLong(day.date), formatRupiah(day.paid), formatRupiah(day.expenses)])}
        />
      </section>

      <section aria-labelledby="orders-heading" className="space-y-3">
        <h2 id="orders-heading" className="text-lg font-bold">
          Pesanan per hari
        </h2>
        <DayColumns
          label="Jumlah pesanan per hari"
          dates={dates}
          unit="count"
          series={[{ name: "Pesanan", color: BLUE, values: current.perDay.map((day) => day.orders) }]}
        />
        <TableView
          caption="Pesanan dan omzet per hari"
          columns={["Tanggal", "Pesanan", "Omzet"]}
          rows={current.perDay.map((day) => [formatDayLong(day.date), day.orders, formatRupiah(day.omzet)])}
        />
      </section>

      <section aria-labelledby="service-heading" className="space-y-3">
        <h2 id="service-heading" className="text-lg font-bold">
          Layanan yang dipesan
        </h2>
        <BarList
          empty="Belum ada pesanan."
          items={current.byService.map((row) => ({
            label: SERVICE_LABELS[row.service],
            value: row.orders,
            shown: `${row.orders} pesanan`,
            note: formatRupiah(row.omzet),
          }))}
        />
      </section>

      <section aria-labelledby="source-heading" className="space-y-3">
        <h2 id="source-heading" className="text-lg font-bold">
          Dari mana pesanan datang
        </h2>
        <BarList
          empty="Belum ada pesanan."
          items={current.bySource.map((row) => ({
            label: row.source === "online" ? "Pesan online" : "Langsung di toko",
            value: row.orders,
            shown: `${row.orders} pesanan`,
            note: formatRupiah(row.omzet),
          }))}
        />
      </section>

      <section aria-labelledby="status-heading" className="space-y-3">
        <h2 id="status-heading" className="text-lg font-bold">
          Posisi pesanan sekarang
        </h2>
        <p className="text-sm text-ink-soft">Pesanan yang dibuat di periode ini, menurut tahap terakhirnya.</p>
        <BarList
          empty="Belum ada pesanan."
          items={current.byStatus.map((row) => ({ label: STATUS_LABELS[row.status], value: row.orders, shown: `${row.orders} pesanan` }))}
        />
      </section>

      <details className="rounded-2xl border border-line bg-surface">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Arti angka-angka ini</summary>
        <dl className="space-y-3 border-t border-line p-4 text-sm">
          <div>
            <dt className="font-semibold">Omzet</dt>
            <dd className="text-ink-soft">Jumlah harga semua pesanan yang dibuat di periode ini, tanpa pesanan yang dibatalkan.</dd>
          </div>
          <div>
            <dt className="font-semibold">Terbayar</dt>
            <dd className="text-ink-soft">Uang yang diterima di periode ini, dihitung dari tanggal pembayaran dicatat. Bisa dari pesanan periode sebelumnya.</dd>
          </div>
          <div>
            <dt className="font-semibold">Belum dibayar</dt>
            <dd className="text-ink-soft">Pesanan di periode ini yang sampai sekarang belum ditandai lunas.</dd>
          </div>
          <div>
            <dt className="font-semibold">Laba kas</dt>
            <dd className="text-ink-soft">Terbayar dikurangi pengeluaran. Ini hitungan uang tunai, bukan laba akuntansi.</dd>
          </div>
          <div>
            <dt className="font-semibold">Hari</dt>
            <dd className="text-ink-soft">Semua dihitung menurut hari di Jakarta (WIB), mulai pukul 00.00. Periode sebelumnya sama panjang dan berakhir sehari sebelum periode ini mulai ({formatDayShort(previous.period.from)} sampai {formatDayShort(previous.period.to)}).</dd>
          </div>
        </dl>
      </details>
    </main>
  );
}
