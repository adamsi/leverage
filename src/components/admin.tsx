import { intlLocale, type Locale } from "@/i18n/config";
import { Card, Chip, cx } from "./ui";

/** Small building blocks for the admin panel. */

export function AdminHeader({ title, line, action }: { title: string; line?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold">{title}</h1>
        {line && <p className="mt-1 text-muted">{line}</p>}
      </div>
      {action}
    </div>
  );
}

const TONE = { neutral: "text-ink", good: "text-good", bad: "text-bad", warn: "text-warn" };

export function Stat({ label, value, hint, tone = "neutral" }: { label: string; value: string | number; hint?: string; tone?: keyof typeof TONE }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className={cx("num mt-2 font-display text-3xl font-semibold leading-none", TONE[tone])}><bdi>{value}</bdi></p>
      {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
    </Card>
  );
}

const STATUS = {
  succeeded: "bg-good/10 text-good",
  failed: "bg-bad/10 text-bad",
  running: "bg-warn/10 text-warn",
  neutral: "bg-surface text-ink-soft",
  brand: "bg-brand/10 text-brand",
};

export function Tag({ tone = "neutral", children }: { tone?: keyof typeof STATUS; children: React.ReactNode }) {
  return <Chip className={cx("shrink-0 whitespace-nowrap px-2.5 py-0.5 text-xs", STATUS[tone])}>{children}</Chip>;
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: string | false }) {
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-start text-[0.92rem]">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
            {head.map((h) => <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 text-start font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&>tr:not(:last-child)]:border-b [&>tr]:border-line [&_td]:px-4 [&_td]:py-3 [&_td]:align-top">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-10 text-center text-muted">{empty}</p>}
    </Card>
  );
}

/** A plain GET form, so a search is a link you can share. */
export function Search({ q, placeholder, label }: { q: string; placeholder: string; label: string }) {
  return (
    <form className="flex gap-2">
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className="w-64 max-w-full rounded-full border border-line bg-white px-4 py-2 text-[0.95rem]" />
      <button className="rounded-full border border-line bg-white px-4 py-2 text-[0.95rem] font-semibold hover:bg-surface">{label}</button>
    </form>
  );
}

export const when = (d: Date | null, locale: Locale) =>
  d ? new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(d) : "—";
