import { cx } from "./ui";

export function KpiTile({
  label,
  value,
  change,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  change?: { text: string; good: boolean } | null;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cx(
        "@container flex h-full min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-[var(--radius-card)] p-5",
        accent ? "bg-brand-gradient text-white shadow-[var(--shadow-lift)]" : "border border-line bg-card shadow-[var(--shadow-soft)]",
      )}
    >
      <p className={cx("text-[0.95rem] font-medium", accent ? "text-white/85" : "text-muted")}>{label}</p>
      <p className="num font-display text-[clamp(1.4rem,15cqi,2.4rem)] font-semibold leading-none whitespace-nowrap"><bdi>{value}</bdi></p>
      {change ? (
        <p className={cx("num text-sm font-medium", accent ? "text-white/85" : change.good ? "text-good" : "text-bad")}>{change.text}</p>
      ) : hint ? (
        <p className={cx("text-sm", accent ? "text-white/80" : "text-muted")}>{hint}</p>
      ) : null}
    </div>
  );
}
