import type { DataPoint, MonthMetrics, Unit } from "@/domain/types";
import { formatMoney, formatQuantity } from "@/domain/money";
import { cx } from "./ui";

const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" });

/** Revenue and operating profit over the last 12 months. */
export function TrendChart({ trend, currency }: { trend: MonthMetrics[]; currency: string }) {
  if (trend.length < 2) return <p className="text-muted">Not enough months yet to draw a trend.</p>;
  const W = 480, H = 260, P = { l: 58, r: 8, t: 12, b: 30 };
  const values = trend.flatMap((t) => [t.netRevenue, t.operatingProfit]);
  const max = Math.max(...values, 0), min = Math.min(...values, 0);
  const x = (i: number) => P.l + (i * (W - P.l - P.r)) / (trend.length - 1);
  const y = (v: number) => P.t + ((max - v) * (H - P.t - P.b)) / (max - min || 1);
  const line = (k: "netRevenue" | "operatingProfit") => trend.map((t, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(t[k]).toFixed(1)}`).join(" ");
  const ticks = [max, (max + min) / 2, min];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Revenue and operating profit by month">
        <defs>
          <linearGradient id="rev-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#0a6cf4" stopOpacity="0.18" />
            <stop offset="1" stopColor="#0a6cf4" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#e3e7f1" />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[14px]">{formatMoney(t, currency, { compact: true })}</text>
          </g>
        ))}
        {min < 0 && <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#94a0b8" strokeDasharray="3 3" />}
        <path d={`${line("netRevenue")} L${x(trend.length - 1)},${y(min)} L${x(0)},${y(min)} Z`} fill="url(#rev-fill)" />
        <path d={line("netRevenue")} fill="none" stroke="#0a6cf4" strokeWidth="3" strokeLinejoin="round" />
        <path d={line("operatingProfit")} fill="none" stroke="#5a2bcb" strokeWidth="3" strokeLinejoin="round" />
        {trend.map((t, i) =>
          (trend.length - 1 - i) % 3 === 0 ? (
            <text key={t.month} x={x(i)} y={H - 8} textAnchor={i === trend.length - 1 ? "end" : "middle"} className="fill-muted text-[14px]">{monthLabel(t.month)}</text>
          ) : null,
        )}
      </svg>
      <figcaption className="mt-2 flex gap-5 text-sm text-muted">
        <span className="flex items-center gap-2"><i className="h-1 w-5 rounded bg-brand" /> Revenue</span>
        <span className="flex items-center gap-2"><i className="h-1 w-5 rounded bg-violet" /> Operating profit</span>
      </figcaption>
    </figure>
  );
}

/** Profit bridge: today's operating profit + each opportunity = potential. Steps are hatched estimates. */
export function BridgeChart({ start, steps, currency }: { start: number; steps: { label: string; value: number }[]; currency: string }) {
  const ends = steps.map((_, i) => start + steps.slice(0, i + 1).reduce((t, x) => t + x.value, 0));
  const bars = [
    { label: "Profit today", from: 0, to: start, kind: "base" as const },
    ...steps.map((s, i) => ({ label: s.label, from: i ? ends[i - 1] : start, to: ends[i], kind: "step" as const })),
    { label: "Potential", from: 0, to: ends.at(-1) ?? start, kind: "end" as const },
  ];
  const lo = Math.min(0, ...bars.map((b) => Math.min(b.from, b.to)));
  const hi = Math.max(1, ...bars.map((b) => Math.max(b.from, b.to)));
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="flex items-stretch gap-2 pt-8 sm:gap-4" role="img" aria-label="Profit bridge from today's operating profit to potential">
      {bars.map((b) => (
        <div key={b.label} className="flex min-w-0 flex-1 flex-col items-center">
          <div className="relative h-48 w-full sm:h-56">
            <div
              className={cx(
                "absolute inset-x-[12%] rounded-lg",
                b.kind === "base" ? "bg-ink" : b.kind === "end" ? "bg-violet" : "hatch border-2 border-dashed border-brand/70",
              )}
              style={{ bottom: `${pct(Math.min(b.from, b.to))}%`, height: `max(4px, ${pct(Math.max(b.from, b.to)) - pct(Math.min(b.from, b.to))}%)` }}
            >
              <span className="num absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[0.8rem] font-semibold text-ink sm:text-sm">
                {b.kind === "step" ? "+" : ""}{formatMoney(b.to - b.from, currency, { compact: true })}
              </span>
            </div>
          </div>
          <span className="mt-2 text-center text-[0.8rem] leading-tight text-muted sm:text-sm">{b.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Horizontal bars that handle negative values (e.g. channels that lose money). */
export function BarList({ points, currency }: { points: DataPoint[]; currency: string }) {
  const max = Math.max(...points.map((p) => Math.abs(p.value)), 1);
  const hasNeg = points.some((p) => p.value < 0);
  return (
    <ul className="space-y-3">
      {points.map((p) => (
        <li key={p.label} className="grid grid-cols-[minmax(7rem,11rem)_1fr_auto] items-center gap-3">
          <span className={cx("truncate", p.highlight ? "font-semibold text-ink" : "text-ink-soft")}>{p.label}</span>
          <span className={cx("relative h-7 rounded-lg bg-surface", hasNeg && "overflow-hidden")}>
            <span
              className={cx("absolute top-0 h-full rounded-lg", p.value < 0 ? "bg-bad/80" : p.highlight ? "bg-brand" : "bg-brand/45")}
              style={
                hasNeg
                  ? p.value < 0
                    ? { right: "50%", width: `${(Math.abs(p.value) / max) * 50}%` }
                    : { left: "50%", width: `${(p.value / max) * 50}%` }
                  : { left: 0, width: `${(Math.abs(p.value) / max) * 100}%` }
              }
            />
            {hasNeg && <span className="absolute left-1/2 top-0 h-full w-px bg-ink/30" />}
          </span>
          <span className={cx("num text-right font-semibold", p.value < 0 ? "text-bad" : "text-ink")}>{fmt(p.value, p.unit, currency)}</span>
        </li>
      ))}
    </ul>
  );
}

const fmt = (v: number, unit: Unit, currency: string) => formatQuantity({ value: v, unit }, currency);

/** Estimated (hatched, neutral) vs verified (solid brand) — distinguished by pattern and label, not colour alone. */
export function EstimateVsVerified({ rows, currency }: { rows: { label: string; expected: number; actual: number }[]; currency: string }) {
  const max = Math.max(...rows.flatMap((r) => [Math.abs(r.expected), Math.abs(r.actual)]), 1);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-5 text-sm text-muted">
        <span className="flex items-center gap-2"><i className="hatch h-4 w-6 rounded border border-dashed border-estimate" /> Estimated (not verified)</span>
        <span className="flex items-center gap-2"><i className="h-4 w-6 rounded bg-brand" /> Verified result</span>
      </div>
      {rows.map((r) => (
        <div key={r.label}>
          <p className="mb-2 font-medium">{r.label}</p>
          <div className="space-y-1.5">
            <Bar value={r.expected} max={max} currency={currency} estimate />
            <Bar value={r.actual} max={max} currency={currency} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Bar({ value, max, currency, estimate }: { value: number; max: number; currency: string; estimate?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative h-6 flex-1 rounded-md bg-surface">
        <span
          className={cx("absolute left-0 top-0 h-full rounded-md", estimate ? "hatch border border-dashed border-estimate" : value < 0 ? "bg-bad" : "bg-brand")}
          style={{ width: `${Math.max(1, (Math.abs(value) / max) * 100)}%` }}
        />
      </span>
      <span className={cx("num w-28 text-right text-sm", estimate ? "text-muted" : "font-semibold")}>
        {estimate ? "Est. " : ""}{formatMoney(value, currency)}
      </span>
    </div>
  );
}
