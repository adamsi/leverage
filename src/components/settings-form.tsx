"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CURRENCIES } from "@/domain/money";
import { updateSettingsAction } from "@/server/actions/settings";
import { Button } from "./ui";

export function SettingsForm({
  initial,
  profiles,
}: {
  initial: { name: string; industryProfile: string; currency: string; aiEnabled: boolean };
  profiles: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await updateSettingsAction({ ...v, currency: v.currency as (typeof CURRENCIES)[number] });
          setMsg(res.ok ? { ok: true, text: res.data.reanalyzed ? "Saved. Analysis re-run with the new settings." : "Saved." } : { ok: false, text: res.error.message });
          router.refresh();
        });
      }}
    >
      <label className="block">
        <span className="mb-1 block font-medium">Business name</span>
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} className="w-full rounded-xl border border-line px-4 py-3 text-lg" />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block font-medium">Industry profile</span>
          <select value={v.industryProfile} onChange={(e) => setV({ ...v, industryProfile: e.target.value })} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-lg">
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <span className="mt-1 block text-sm text-muted">Sets thresholds and which checks apply. Demo data is regenerated to match.</span>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Currency</span>
          <select value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value })} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-lg">
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label className="flex items-start gap-3 rounded-2xl border border-line p-4">
        <input type="checkbox" checked={v.aiEnabled} onChange={(e) => setV({ ...v, aiEnabled: e.target.checked })} className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
        <span>
          <span className="block font-medium">AI-written explanations</span>
          <span className="text-sm text-muted">AI only writes the words. Every number comes from the calculations and is checked. When off, standard explanations are used.</span>
        </span>
      </label>
      <div className="flex items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button>
        {msg && <p role="status" className={msg.ok ? "text-good" : "text-bad"}>{msg.text}</p>}
      </div>
    </form>
  );
}
