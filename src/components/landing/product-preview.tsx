import type { Dictionary } from "@/i18n/dictionaries";
import { CountUp } from "./count-up";

const MAX = 24547;
// Each bar spans from → to (whole currency units); MAX sets the chart height.
const bridge = [
  { key: "today", from: 0, to: 10337, kind: "base" },
  { key: "ads", from: 10337, to: 14009, kind: "step" },
  { key: "inventory", from: 14009, to: 21914, kind: "step" },
  { key: "smallOrders", from: 21914, to: 24547, kind: "step" },
  { key: "potential", from: 0, to: 24547, kind: "total" },
] as const;

const barClass = {
  base: "bg-ink",
  step: "bg-brand-gradient",
  total: "hatch border-2 border-dashed border-brand/60",
};

/** Hero product preview: an example business's KPIs and profit bridge. */
export function ProductPreview({ t }: { t: Dictionary["landing"] }) {
  const p = t.preview;
  const kpis = [
    { label: p.revenue, value: 168229, prefix: t.cur },
    { label: p.profit, value: 10337, prefix: t.cur },
    { label: p.margin, value: 6.1, suffix: "%", decimals: 1 },
  ];
  return (
    <div className="rounded-[1.75rem] border border-white/15 bg-white/10 p-2 shadow-[0_40px_120px_-30px_rgb(10_108_244_/_0.6)] backdrop-blur-xl sm:p-3">
      <div className="rounded-[1.35rem] bg-card p-4 text-ink sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-lg font-semibold">{p.business}</p>
            <p className="text-sm text-muted">{p.context}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-semibold tracking-wide text-ink-soft uppercase ring-1 ring-line">
            <span className="h-2 w-2 rounded-full bg-estimate" aria-hidden="true" />
            {p.simulated}
          </span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="min-w-0 rounded-2xl bg-surface p-3 ring-1 ring-line sm:p-4">
              <dt className="text-sm text-muted">{k.label}</dt>
              <dd className="mt-1 font-display text-[clamp(1.1rem,5.5vw,1.5rem)] font-semibold whitespace-nowrap sm:text-3xl">
                <CountUp value={k.value} prefix={k.prefix} suffix={k.suffix} decimals={k.decimals} />
              </dd>
            </div>
          ))}
          <div className="min-w-0 rounded-2xl bg-brand-gradient p-3 text-white shadow-lift sm:p-4">
            <dt className="text-sm text-white/85">{p.recoverable}</dt>
            <dd className="mt-1 font-display text-[clamp(1.1rem,5.5vw,1.5rem)] font-semibold whitespace-nowrap sm:text-3xl">
              <CountUp value={14210} prefix={t.cur} />
            </dd>
          </div>
        </dl>

        <figure data-reveal className="mt-6 rounded-2xl p-1 sm:p-2">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-display text-lg font-semibold">{p.bridgeTitle}</span>
            <span className="text-sm text-muted">{p.bridgeCaption}</span>
          </figcaption>
          <div className="mt-6 grid grid-cols-5 gap-2 sm:gap-5">
            {bridge.map((b, i) => (
              <div key={b.key} className="flex flex-col">
                <div className="relative h-44 sm:h-60">
                  {i > 0 && i < 4 && (
                    <span
                      aria-hidden="true"
                      className="absolute -inset-s-2 w-2 border-t border-dashed border-ink/30 sm:-inset-s-5 sm:w-5"
                      style={{ bottom: `${(b.from / MAX) * 100}%` }}
                    />
                  )}
                  <div
                    className="absolute inset-x-0 flex flex-col justify-end"
                    style={{ bottom: `${(b.from / MAX) * 100}%`, height: `${((b.to - b.from) / MAX) * 100}%` }}
                  >
                    <span
                      className={`lv-bar block h-full rounded-md sm:rounded-lg ${barClass[b.kind]}`}
                      style={{ "--d": `${i * 180}ms` } as React.CSSProperties}
                    />
                    <span
                      className={`num lv-fade absolute -top-6 left-1/2 -translate-x-1/2 text-[0.7rem] font-semibold whitespace-nowrap sm:text-sm ${b.kind === "step" ? "text-good" : "text-ink"}`}
                      style={{ "--d": `${i * 180 + 500}ms` } as React.CSSProperties}
                    >
                      <bdi dir="ltr">{b.kind === "step" ? t.money(b.to - b.from, true) : t.money(b.to)}</bdi>
                    </span>
                  </div>
                </div>
                <span className="mt-2 border-t border-line pt-2 text-center text-[0.7rem] leading-tight text-ink-soft sm:text-sm">
                  {p.bars[b.key]}
                </span>
              </div>
            ))}
          </div>
        </figure>
      </div>
    </div>
  );
}
