/**
 * One headline number. The change against the previous period (named once, at the top of the page)
 * is written with an arrow and a word, so it reads without colour. `upIsGood` is false for money going out.
 */
export function StatTile({
  label,
  value,
  note,
  change,
  upIsGood = true,
}: {
  label: string;
  value: string;
  note?: string;
  /** Percent versus the previous period; null when there is nothing to compare; omit to show no change line. */
  change?: number | null;
  upIsGood?: boolean;
}) {
  return (
    <div className="space-y-1 rounded-2xl border border-line bg-surface p-4">
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
      <p className="break-words text-2xl font-bold leading-tight">{value}</p>
      {note && <p className="text-sm text-ink-soft">{note}</p>}
      {change !== undefined && <ChangeLine change={change} upIsGood={upIsGood} />}
    </div>
  );
}

function ChangeLine({ change, upIsGood }: { change: number | null; upIsGood: boolean }) {
  if (change === null) return <p className="text-sm text-ink-soft">Belum ada pembanding</p>;
  if (change === 0) return <p className="text-sm text-ink-soft">Sama seperti sebelumnya</p>;

  const good = change > 0 === upIsGood;
  return (
    <p className={`text-sm font-semibold ${good ? "text-ok" : "text-bad"}`}>
      <span aria-hidden="true">{change > 0 ? "▲" : "▼"} </span>
      {change > 0 ? "Naik" : "Turun"} {Math.abs(change)}%
    </p>
  );
}
