"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { compactRupiah, labelIndexes, nearestIndex, niceAxis } from "@/lib/chart";
import { formatRupiah } from "@/lib/format";
import { formatDayLong, formatDayShort } from "@/lib/period";
import { useWidth } from "./use-width";

const HEIGHT = 220;
const MARGIN = { top: 10, right: 14, bottom: 26, left: 46 };
const TOOLTIP_WIDTH = 176;

type Series = { name: string; color: string; values: number[] };
type Unit = "rupiah" | "count";

const show = (value: number, unit: Unit) => (unit === "rupiah" ? formatRupiah(value) : String(value));

/**
 * Hover, touch and keyboard all drive one "active day". The same facts are read out for screen
 * readers and are available in the table beside each chart, so nothing depends on the pointer.
 */
function useActiveDay(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const onKeyDown = (event: KeyboardEvent) => {
    const last = count - 1;
    const step: Record<string, number | undefined> = {
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      Home: 0,
      End: last,
    };
    if (event.key === "Escape") return setActive(null);
    if (step[event.key] === undefined) return;
    event.preventDefault();
    setActive(step[event.key]!);
  };
  return { active, setActive, onKeyDown };
}

function Tooltip({ x, width, dates, active, series, unit }: { x: number; width: number; dates: string[]; active: number; series: Series[]; unit: Unit }) {
  const left = x + 14 + TOOLTIP_WIDTH > width ? x - 14 - TOOLTIP_WIDTH : x + 14;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-md"
      style={{ left: Math.max(0, left), width: TOOLTIP_WIDTH }}
    >
      <p className="mb-1 text-xs text-ink-soft">{formatDayLong(dates[active])}</p>
      {series.map((item) => (
        <p key={item.name} className="flex items-center gap-2 text-sm">
          <span className="h-0.5 w-4 shrink-0 rounded-full" style={{ background: item.color }} />
          <span className="font-semibold">{show(item.values[active], unit)}</span>
          <span className="truncate text-ink-soft">{item.name}</span>
        </p>
      ))}
    </div>
  );
}

function spokenSummary(dates: string[], active: number | null, series: Series[], unit: Unit) {
  if (active === null) return "";
  return `${formatDayLong(dates[active])}: ${series.map((item) => `${item.name} ${show(item.values[active], unit)}`).join(", ")}`;
}

function Frame({
  label,
  dates,
  series,
  unit,
  mode,
  draw,
  integer,
}: {
  label: string;
  dates: string[];
  series: Series[];
  unit: Unit;
  mode: "points" | "bands";
  integer: boolean;
  draw: (g: { x: (index: number) => number; y: (value: number) => number; innerW: number; innerH: number; active: number | null }) => React.ReactNode;
}) {
  const { ref, width } = useWidth();
  const { active, setActive, onKeyDown } = useActiveDay(dates.length);

  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const axis = niceAxis(Math.max(0, ...series.flatMap((item) => item.values)), 4, integer);
  const count = dates.length;

  const x = (index: number) =>
    mode === "points"
      ? MARGIN.left + (count === 1 ? innerW / 2 : (innerW * index) / (count - 1))
      : MARGIN.left + (innerW / count) * (index + 0.5);
  const y = (value: number) => MARGIN.top + innerH * (1 - value / axis.max);

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(nearestIndex(event.clientX - box.left, MARGIN.left, innerW, count, mode));
  };

  const labelCount = Math.max(2, Math.floor(innerW / 64));

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={`${label}. Tekan tombol panah kiri dan kanan untuk membaca tiap hari.`}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
      className="relative rounded-xl outline-offset-4"
      style={{ height: HEIGHT }}
    >
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          aria-hidden="true"
          onPointerMove={onPointerMove}
          onPointerDown={onPointerMove}
          onPointerLeave={() => setActive(null)}
          style={{ touchAction: "pan-y", display: "block" }}
        >
          {axis.ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? "var(--line)" : "var(--viz-grid)"} strokeWidth={1} />
              <text x={MARGIN.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--ink-soft)">
                {unit === "rupiah" ? compactRupiah(tick) : tick}
              </text>
            </g>
          ))}

          {labelIndexes(count, labelCount).map((index, position, all) => (
            <text
              key={dates[index]}
              x={x(index)}
              y={HEIGHT - 6}
              fontSize={11}
              fill="var(--ink-soft)"
              textAnchor={position === 0 && count > 1 ? "start" : position === all.length - 1 && count > 1 ? "end" : "middle"}
            >
              {formatDayShort(dates[index])}
            </text>
          ))}

          {draw({ x, y, innerW, innerH, active })}
        </svg>
      )}

      {width > 0 && active !== null && <Tooltip x={x(active)} width={width} dates={dates} active={active} series={series} unit={unit} />}
      <p className="sr-only" aria-live="polite">
        {spokenSummary(dates, active, series, unit)}
      </p>
    </div>
  );
}

/** Two or more lines over the days of a period, on one axis. */
export function DayLines({ label, dates, series, unit }: { label: string; dates: string[]; series: Series[]; unit: Unit }) {
  return (
    <Frame
      label={label}
      dates={dates}
      series={series}
      unit={unit}
      mode="points"
      integer={unit === "count"}
      draw={({ x, y, innerH, active }) => (
        <>
          {active !== null && <line x1={x(active)} x2={x(active)} y1={MARGIN.top} y2={MARGIN.top + innerH} stroke="var(--ink-soft)" strokeOpacity={0.45} strokeWidth={1} />}
          {series.map((item) => (
            <g key={item.name}>
              {dates.length > 1 && (
                <path
                  d={item.values.map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(" ")}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {/* The end of the line is always marked; the hovered day gets a marker too. 2px surface ring keeps them clear of the line. */}
              <circle cx={x(dates.length - 1)} cy={y(item.values[dates.length - 1])} r={4} fill={item.color} stroke="var(--surface)" strokeWidth={2} />
              {active !== null && active !== dates.length - 1 && (
                <circle cx={x(active)} cy={y(item.values[active])} r={4} fill={item.color} stroke="var(--surface)" strokeWidth={2} />
              )}
            </g>
          ))}
        </>
      )}
    />
  );
}

/** One column per day. Columns are at most 24px wide, round at the top and square on the baseline. */
export function DayColumns({ label, dates, series, unit }: { label: string; dates: string[]; series: Series[]; unit: Unit }) {
  const [item] = series;
  return (
    <Frame
      label={label}
      dates={dates}
      series={series}
      unit={unit}
      mode="bands"
      integer={unit === "count"}
      draw={({ x, y, innerW, active }) => {
        const band = innerW / dates.length;
        const barWidth = Math.max(2, Math.min(24, band - 2));
        const radius = Math.min(4, barWidth / 2);
        return (
          <>
            {item.values.map((value, index) => {
              if (value <= 0) return null;
              const left = x(index) - barWidth / 2;
              const top = y(value);
              const bottom = y(0);
              const r = Math.min(radius, bottom - top);
              return (
                <path
                  key={dates[index]}
                  d={`M${left} ${bottom} V${top + r} Q${left} ${top} ${left + r} ${top} H${left + barWidth - r} Q${left + barWidth} ${top} ${left + barWidth} ${top + r} V${bottom} Z`}
                  fill={item.color}
                  fillOpacity={active === null || active === index ? 1 : 0.55}
                />
              );
            })}
          </>
        );
      }}
    />
  );
}
