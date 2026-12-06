"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CURRENCIES } from "@/domain/money";
import { updateSettingsAction } from "@/server/actions/settings";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button, MoreDetails } from "./ui";

export function SettingsForm({
  initial,
  profiles,
}: {
  initial: { name: string; industryProfile: string; currency: string; aiEnabled: boolean };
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
