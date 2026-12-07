"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CURRENCIES } from "@/domain/money";
import { CATEGORIES, type Category } from "@/domain/types";
import { updateSettingsAction } from "@/server/actions/settings";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { DomainIcon } from "./domain-icon";
import { actionError } from "./format";
import { Button, MoreDetails, cx } from "./ui";

export function SettingsForm({
  initial,
  profiles,
}: {
  initial: { name: string; industryProfile: string; currency: string; aiEnabled: boolean; domains: Category[] };
  profiles: { id: string; label: string }[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const s = t.app.settings;
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await callAction(() => updateSettingsAction({ ...v, currency: v.currency as (typeof CURRENCIES)[number] }));
          setMsg(res.ok ? { ok: true, text: res.data.reanalyzed ? s.savedRerun : s.saved } : { ok: false, text: actionError(t, res.error) });
          router.refresh();
        });
      }}
    >
      <label className="block">
        <span className="mb-1 block font-medium">{s.name}</span>
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} className="w-full min-w-0 rounded-xl border border-line px-4 py-3 text-lg" />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block font-medium">{s.industry}</span>
          <select value={v.industryProfile} onChange={(e) => setV({ ...v, industryProfile: e.target.value })} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-lg">
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <span className="mt-1 block text-sm text-muted">{s.industryHint}</span>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">{s.currency}</span>
          <select value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value })} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-lg">
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 font-medium">{s.domains}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CATEGORIES.map((c) => {
            const on = v.domains.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                disabled={on && v.domains.length === 1}
                onClick={() => setV({ ...v, domains: CATEGORIES.filter((x) => (x === c ? !on : v.domains.includes(x))) })}
                className={cx("flex min-w-0 items-center gap-2 rounded-2xl border px-3 py-2.5 text-start font-semibold transition", on ? "border-brand bg-brand/5 ring-2 ring-brand/30" : "border-line bg-white text-muted hover:border-brand/40")}
              >
                <DomainIcon category={c} className="h-8 w-8 bg-brand/10 text-brand" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{t.app.categories[c].label}</span>
              </button>
            );
          })}
        </div>
        <span className="mt-1 block text-sm text-muted">{s.domainsHint}</span>
      </fieldset>
      <div className="rounded-2xl border border-line p-4">
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={v.aiEnabled} onChange={(e) => setV({ ...v, aiEnabled: e.target.checked })} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-brand)]" />
          <span className="min-w-0">
            <span className="block font-medium">{s.ai}</span>
            <span className="text-sm text-muted">{s.aiHint}</span>
          </span>
        </label>
        <MoreDetails label={t.app.moreDetails} className="ms-8 mt-2">
          <p>{s.aiMore}</p>
        </MoreDetails>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>{pending ? s.saving : s.save}</Button>
        {msg && <p role="status" className={msg.ok ? "text-good" : "text-bad"}>{msg.text}</p>}
      </div>
    </form>
  );
}
