import Link from "next/link";
import type { Level } from "@/domain/types";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("rounded-[var(--radius-card)] border border-line bg-card p-6 shadow-[var(--shadow-soft)]", className)}>{children}</div>;
}

const BTN = {
  primary: "bg-brand-gradient text-white shadow-[var(--shadow-lift)] hover:brightness-110",
  secondary: "border border-line bg-white text-ink hover:border-brand/40 hover:bg-surface",
  ghost: "text-ink-soft hover:bg-surface",
  danger: "border border-bad/30 bg-white text-bad hover:bg-bad/5",
};
const btnClass = (variant: keyof typeof BTN, size: "md" | "lg") =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
    size === "lg" ? "px-7 py-3.5 text-lg" : "px-5 py-2.5",
    BTN[variant],
  );

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BTN; size?: "md" | "lg" }) {
  return <button {...props} className={cx(btnClass(variant, size), className)} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: { href: string; variant?: keyof typeof BTN; size?: "md" | "lg"; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cx(btnClass(variant, size), className)}>
      {children}
    </Link>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-4xl font-semibold sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-lg text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const LEVEL_TONE: Record<Level, string> = {
  low: "bg-good/10 text-good",
  medium: "bg-warn/10 text-warn",
  high: "bg-bad/10 text-bad",
};
const CONF_TONE: Record<Level, string> = {
  high: "bg-good/10 text-good",
  medium: "bg-warn/10 text-warn",
  low: "bg-bad/10 text-bad",
};

export function Chip({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium", className)}>{children}</span>;
}

export function RiskChip({ level }: { level: Level }) {
  return <Chip className={LEVEL_TONE[level]}>{cap(level)} risk</Chip>;
}

export function ConfidenceChip({ level, score }: { level: Level; score?: number }) {
  return (
    <Chip className={CONF_TONE[level]}>
      {cap(level)} confidence{score != null && <span className="num opacity-70">· {score}</span>}
    </Chip>
  );
}

export function SimulatedBadge() {
  return <Chip className="border border-dashed border-violet/50 bg-violet/5 text-violet">Simulated</Chip>;
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-14 text-center">
      <div className="h-12 w-12 rounded-2xl bg-brand-gradient opacity-90" aria-hidden />
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="max-w-md text-muted">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-2xl bg-line/70", className)} />;
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
