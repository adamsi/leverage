"use client";
import { useState } from "react";
import { resyncDemoAction } from "@/server/actions/analysis";
import { ActionButton } from "./action-button";
import { GmailPanel } from "./gmail-panel";
import { ImportWizard } from "./import-wizard";
import { cx } from "./ui";

type Tab = "upload" | "gmail" | "demo";
const TABS: { id: Tab; label: string; sub: string }[] = [
  { id: "upload", label: "Upload a file", sub: "CSV or Excel exports" },
  { id: "gmail", label: "From Gmail", sub: "Reports sent by email" },
  { id: "demo", label: "Demo data", sub: "A simulated business" },
];

export function AddData({ initial, gmailConfigured, hasDemo }: { initial: Tab; gmailConfigured: boolean; hasDemo: boolean }) {
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cx("rounded-2xl border p-4 text-left transition", tab === t.id ? "border-brand bg-white shadow-[var(--shadow-lift)]" : "border-line bg-white/60 hover:bg-white")}
          >
            <span className="block text-lg font-semibold">{t.label}</span>
            <span className="text-sm text-muted">{t.sub}</span>
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-card p-5 sm:p-6" role="tabpanel">
        {tab === "upload" && <ImportWizard source={{ type: "file" }} />}
        {tab === "gmail" && <GmailPanel configured={gmailConfigured} />}
        {tab === "demo" && (
          <div className="space-y-3">
            <p className="text-ink-soft">
              Demo data is a realistic, simulated business shaped by your industry. It is always labelled <strong>Simulated</strong> and
              never mixed with your own files.
            </p>
            <ActionButton action={resyncDemoAction} label={hasDemo ? "Refresh demo data" : "Load demo data"} pendingLabel="Generating…" variant="secondary" />
          </div>
        )}
      </div>
    </div>
  );
}
