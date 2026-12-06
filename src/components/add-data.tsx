"use client";
import { useState } from "react";
import { resyncDemoAction } from "@/server/actions/analysis";
import { ActionButton } from "./action-button";
import { GmailPanel } from "./gmail-panel";
import { ImportWizard } from "./import-wizard";
import { PriorityPanel, type PriorityState } from "./priority-panel";
import { useI18n } from "@/i18n/client";
import { MoreDetails, cx } from "./ui";

type Tab = "upload" | "gmail" | "priority" | "demo";
const TABS: Tab[] = ["upload", "gmail", "priority", "demo"];

export function AddData({ initial, gmailConfigured, priority, hasDemo }: { initial: Tab; gmailConfigured: boolean; priority: PriorityState; hasDemo: boolean }) {
  const [tab, setTab] = useState<Tab>(initial);
  const { t } = useI18n();
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="tablist">
        {TABS.map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cx("min-w-0 rounded-2xl border-2 p-4 text-start transition sm:p-5", tab === id ? "border-brand bg-white shadow-[var(--shadow-lift)]" : "border-line bg-white/60 hover:bg-white")}
          >
            <span className="block text-lg font-semibold sm:text-xl">{t.app.addData[id].label}</span>
            <span className="text-sm text-muted">{t.app.addData[id].sub}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 min-w-0 rounded-[var(--radius-card)] border border-line bg-card p-4 sm:p-6" role="tabpanel">
        {tab === "upload" && <ImportWizard source={{ type: "file" }} />}
        {tab === "gmail" && <GmailPanel configured={gmailConfigured} />}
        {tab === "priority" && <PriorityPanel {...priority} />}
        {tab === "demo" && (
          <div className="space-y-3">
            <p className="text-ink-soft">{t.app.addData.demoLine}</p>
            <ActionButton action={resyncDemoAction} label={hasDemo ? t.app.addData.refreshDemo : t.app.addData.loadDemo} pendingLabel={t.app.addData.generating} variant="secondary" />
            <MoreDetails label={t.app.moreDetails}>
              <p>{t.app.addData.demoBody1} <strong>{t.common.simulated}</strong> {t.app.addData.demoBody2}</p>
            </MoreDetails>
          </div>
        )}
      </div>
    </div>
  );
}
