"use client";
import { useState } from "react";
import { resyncDemoAction } from "@/server/actions/analysis";
import { ActionButton } from "./action-button";
import { GmailPanel } from "./gmail-panel";
import { ImportWizard } from "./import-wizard";
import { useI18n } from "@/i18n/client";
import { cx } from "./ui";

type Tab = "upload" | "gmail" | "demo";
const TABS: Tab[] = ["upload", "gmail", "demo"];

export function AddData({ initial, gmailConfigured, hasDemo }: { initial: Tab; gmailConfigured: boolean; hasDemo: boolean }) {
  const [tab, setTab] = useState<Tab>(initial);
  const { t } = useI18n();
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3" role="tablist">
        {TABS.map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cx("rounded-2xl border p-4 text-start transition", tab === id ? "border-brand bg-white shadow-[var(--shadow-lift)]" : "border-line bg-white/60 hover:bg-white")}
          >
            <span className="block text-lg font-semibold">{t.app.addData[id].label}</span>
            <span className="text-sm text-muted">{t.app.addData[id].sub}</span>
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-card p-5 sm:p-6" role="tabpanel">
        {tab === "upload" && <ImportWizard source={{ type: "file" }} />}
        {tab === "gmail" && <GmailPanel configured={gmailConfigured} />}
        {tab === "demo" && (
          <div className="space-y-3">
            <p className="text-ink-soft">
              {t.app.addData.demoBody1} <strong>{t.common.simulated}</strong> {t.app.addData.demoBody2}
            </p>
            <ActionButton action={resyncDemoAction} label={hasDemo ? t.app.addData.refreshDemo : t.app.addData.loadDemo} pendingLabel={t.app.addData.generating} variant="secondary" />
          </div>
        )}
      </div>
    </div>
  );
}
