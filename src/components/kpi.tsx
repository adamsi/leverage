import { useId } from "react";
import { cx } from "./ui";

export function KpiTile({
  label,
  value,
  change,
  hint,
  info,
  accent = false,
}: {
  label: string;
  value: string;
  change?: { text: string; good: boolean } | null;
  hint?: string;
  /** Short plain explanation of the number, shown from a small "i" button. */
  info?: string;
  accent?: boolean;
}) {
  const tipId = useId();
  const tile = (
    <div
      className={cx(
        "@container flex h-full min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-[var(--radius-card)] p-5",
        accent ? "bg-brand-gradient text-white shadow-[var(--shadow-lift)]" : "border border-line bg-card shadow-[var(--shadow-soft)]",
      )}
    >
      <p className={cx("text-[0.95rem] font-medium", info && "pe-7", accent ? "text-white/85" : "text-muted")}>{label}</p>
      <p className="num font-display text-[clamp(1.4rem,15cqi,2.4rem)] font-semibold leading-none whitespace-nowrap"><bdi>{value}</bdi></p>
      {change ? (
        <p className={cx("num text-sm font-medium", accent ? "text-white/85" : change.good ? "text-good" : "text-bad")}>{change.text}</p>
      ) : hint ? (
        <p className={cx("text-sm", accent ? "text-white/80" : "text-muted")}>{hint}</p>
      ) : null}
    </div>
  );
  if (!info) return tile;
  // The explanation sits outside the tile (which clips its content) so it can hang below it.
  return (
    <div className="relative h-full">
      {tile}
      <button
        type="button"
        aria-label={info}
        aria-describedby={tipId}
        className={cx(
          "peer no-print absolute end-4 top-4 grid h-6 w-6 cursor-help place-items-center rounded-full transition",
          accent ? "text-white/80 hover:bg-white/15 hover:text-white" : "text-muted hover:bg-surface hover:text-brand",
        )}
      >
        <svg viewBox="0 0 24 24" className="h-[1.15rem] w-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5.5M12 7.6v.1" />
        </svg>
      </button>
      <p
        id={tipId}
        role="tooltip"
        className="pointer-events-none absolute inset-x-2 top-12 z-20 hidden rounded-2xl bg-ink px-3.5 py-2.5 text-sm leading-snug text-white shadow-[var(--shadow-lift)] peer-hover:block peer-focus:block"
      >
        {info}
      </p>
    </div>
  );
}
