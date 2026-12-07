"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import type { Level, OpportunityKind, OpportunityStatus } from "@/domain/types";
import { cx } from "./ui";

export type OpportunitySearch = { status?: string; type?: string; risk?: string; sort?: string };

/** One compact bar: three filters, the sort order, how many are shown and a way to clear. The choices live in the URL. */
export function OpportunityFilters({ value, shown, total }: { value: OpportunitySearch; shown: number; total: number }) {
  const { t } = useI18n();
  const router = useRouter();
  // The new list comes from the server; until it arrives the bar shows a spinner and the old list is dimmed.
  const [pending, startTransition] = useTransition();
  const p = t.app.opportunities;
  const set = (patch: OpportunitySearch) => {
    const qs = new URLSearchParams(Object.entries({ ...value, ...patch }).filter(([, v]) => v) as [string, string][]).toString();
    startTransition(() => router.push(`/opportunities${qs ? `?${qs}` : ""}`));
  };
  const filtered = Boolean(value.status || value.type || value.risk);

  return (
    <div data-pending={pending} aria-busy={pending} className="peer no-print mb-6 flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border border-line bg-card p-3 shadow-[var(--shadow-soft)]">
      <Select label={p.status} value={value.status} onChange={(status) => set({ status })} any={p.openAndDone}
        options={(Object.keys(t.common.status) as OpportunityStatus[]).map((s) => [s, t.common.status[s]])} />
      <Select label={p.type} value={value.type} onChange={(type) => set({ type })} any={p.all}
        options={(Object.keys(t.common.kind) as OpportunityKind[]).map((k) => [k, t.common.kind[k]])} />
      <Select label={p.risk} value={value.risk} onChange={(risk) => set({ risk })} any={p.any}
        options={(["low", "medium", "high"] as Level[]).map((r) => [r, t.common.level[r]])} />
      {filtered && <button type="button" onClick={() => set({ status: undefined, type: undefined, risk: undefined })} className="px-2 text-sm font-semibold text-brand hover:underline">{p.clear}</button>}
      <span role="status" className="ms-auto flex items-center gap-2 px-2 text-sm text-muted">
        {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-hidden />}
        {pending ? p.loading : p.showing(shown, total)}
      </span>
      <Select label={p.sort} value={value.sort === "confidence" ? "confidence" : undefined} onChange={(sort) => set({ sort })} any={p.biggest} options={[["confidence", p.confident]]} plain />
    </div>
  );
}

function Select({ label, value, onChange, any, options, plain = false }: {
  label: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  any: string; // the "no filter" choice
  options: [string, string][];
  plain?: boolean; // sorting is never "active"
}) {
  const active = !plain && Boolean(value);
  return (
    <label className={cx("relative flex min-w-0 items-center gap-1.5 rounded-full border py-2 ps-4 pe-9 text-[0.95rem] transition focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25", active ? "border-brand bg-brand/5" : "border-line bg-white hover:border-ink/30")}>
      <span className="shrink-0 text-muted">{label}</span>
      <span className={cx("truncate font-semibold", active ? "text-brand" : "text-ink")}>{options.find(([v]) => v === value)?.[1] ?? any}</span>
      {/* The real control covers the whole pill, invisibly, so a click anywhere opens the list. */}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        <option value="">{any}</option>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute end-3 h-4 w-4 fill-current text-muted" aria-hidden>
        <path d="M12 15.4 6.6 10 8 8.6l4 4 4-4 1.4 1.4-5.4 5.4Z" />
      </svg>
    </label>
  );
}
