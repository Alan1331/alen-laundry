/**
 * Horizontal bars for a few categories that are not in any order. One colour for all of them:
 * length already says "more", so colouring by size would only say it twice.
 */
export function BarList({
  items,
  empty,
  color = "bg-viz-blue",
}: {
  items: { label: string; value: number; shown: string; note?: string }[];
  empty: string;
  color?: string;
}) {
  if (items.length === 0) return <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">{empty}</p>;
  const biggest = Math.max(1, ...items.map((item) => item.value));

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{item.label}</span>
            <span className="text-right">
              <span className="font-mono font-semibold">{item.shown}</span>
              {item.note && <span className="ml-2 text-ink-soft">{item.note}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-bg">
            <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.max(2, (item.value / biggest) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
