"use client";
import { useState } from "react";
import { formatMoney, formatPercent } from "@/domain/money";
import type { DomainSnapshot, SnapshotPart } from "@/domain/snapshot";
import { intlLocale } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { SimulatedBadge } from "./chips";
import { DomainIcon } from "./domain-icon";
import { ButtonLink, Chip, cx } from "./ui";

/** Fixed order, checked for colour-blind separation; "everything else" is always grey. */
const COLORS = ["#0a6cf4", "#f47230", "#00b894", "#f2a600", "#ee7fac"];
const OTHER = "#8a93a8";
const color = (p: SnapshotPart, i: number) => (p.label === null ? OTHER : COLORS[i]);

/**
 * Where each area of data stands: its total, the months it covers and how it splits, as a pie or a table.
 * `current` is the latest full month ("YYYY-MM"); data that stops before it needs an update.
 * `compact` (dashboard) drops the pie/table switch and links to the data sources page instead.
 */
export function Snapshot({ items, currency, current, simulated, compact = false }: {
  items: DomainSnapshot[];
  currency: string;
  current: string;
  simulated: boolean;
  compact?: boolean;
}) {
  const { locale, t } = useI18n();
  const s = t.app.snapshot;
  const c = t.app.checklist;
  const [view, setView] = useState<"chart" | "table">("chart");
  const month = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleString(intlLocale(locale), { month: "short", year: "numeric", timeZone: "UTC" });
  const money = (v: number) => formatMoney(v, currency, { compact: true });
  return (
    <section aria-labelledby="snapshot-h">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="snapshot-h" className="text-2xl font-semibold">{s.title}</h2>
            {simulated && <SimulatedBadge />}
          </div>
          <p className="text-muted">{s.line}</p>
        </div>
        {compact ? (
          <ButtonLink href="/data-sources" variant="ghost">{s.manage} {t.app.arrow}</ButtonLink>
        ) : (
          <div className="no-print inline-flex rounded-full border border-line bg-surface p-1" role="group" aria-label={s.view}>
            {(["chart", "table"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={cx("rounded-full px-4 py-1.5 font-semibold transition", view === v ? "bg-ink text-white" : "text-ink-soft hover:bg-white")}>
                {s[v]}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map((d) => (
          <li key={d.category} data-category={d.category} className="min-w-0 rounded-[var(--radius-card)] border border-line bg-card p-5 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center gap-3">
              <DomainIcon category={d.category} />
              <h3 className="min-w-0 flex-1 text-xl font-semibold">{t.app.categories[d.category].label}</h3>
              {!d.lastMonth ? <Chip className="bg-surface text-muted">{c.missing}</Chip>
                : d.lastMonth < current ? <Chip className="bg-warn/10 text-warn">{c.outdated}</Chip>
                : <Chip className="bg-good/10 text-good">{c.inPlace}</Chip>}
            </div>
            {!d.firstMonth || !d.lastMonth ? (
              <p className="mt-3 text-muted">{c.unlocks[d.category]}</p>
            ) : (
              <>
                <p className="num mt-4 font-display text-3xl font-semibold leading-none"><bdi>{money(d.total)}</bdi></p>
                <p className="mt-1 text-sm text-muted">
                  {s.measure[d.category]} · {d.category === "inventory" ? s.asOf(month(d.lastMonth)) : s.period(month(d.firstMonth), month(d.lastMonth))}
                </p>
                {d.parts.length > 0 && (view === "chart" ? (
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                    <Donut parts={d.parts} label={s.measure[d.category]} other={s.other} />
                    <ul className="min-w-40 flex-1 space-y-1.5">
                      {d.parts.map((p, i) => (
                        <li key={p.label ?? ""} className="flex items-center gap-2">
                          <i className="h-3 w-3 shrink-0 rounded-full" style={{ background: color(p, i) }} />
                          <span className="min-w-0 flex-1 truncate text-ink-soft"><bdi>{p.label ?? s.other}</bdi></span>
                          <bdi className="num font-semibold">{formatPercent(p.share)}</bdi>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <table className="mt-4 w-full">
                    <thead>
                      <tr className="border-b border-line text-sm text-muted">
                        <th scope="col" className="py-1.5 text-start font-medium">{s.part[d.category]}</th>
                        <th scope="col" className="py-1.5 text-end font-medium">{s.amount}</th>
                        <th scope="col" className="py-1.5 ps-4 text-end font-medium">{s.share}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.parts.map((p) => (
                        <tr key={p.label ?? ""}>
                          <th scope="row" className="py-1.5 text-start font-normal text-ink-soft [overflow-wrap:anywhere]"><bdi>{p.label ?? s.other}</bdi></th>
                          <td className="num py-1.5 text-end font-semibold"><bdi>{money(p.value)}</bdi></td>
                          <td className="num py-1.5 ps-4 text-end text-muted"><bdi>{formatPercent(p.share)}</bdi></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A ring cut into parts, starting at 12 o'clock, with a thin gap between neighbours. The circle is 100 units around. */
function Donut({ parts, label, other }: { parts: SnapshotPart[]; label: string; other: string }) {
  const gap = parts.length > 1 ? 1 : 0;
  return (
    <svg viewBox="0 0 42 42" className="h-28 w-28 shrink-0 -rotate-90" role="img" aria-label={label}>
      {parts.map((p, i) => {
        const length = p.share * 100;
        const start = parts.slice(0, i).reduce((sum, x) => sum + x.share * 100, 0);
        return (
          <circle key={p.label ?? ""} cx="21" cy="21" r="15.915" fill="none" stroke={color(p, i)} strokeWidth="7"
            strokeDasharray={`${Math.max(length - gap, 0.5)} 100`} strokeDashoffset={-start}>
            <title>{`${p.label ?? other}: ${formatPercent(p.share)}`}</title>
          </circle>
        );
      })}
    </svg>
  );
}
