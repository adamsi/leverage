"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { finishImports } from "@/server/actions/imports";
import { connectPriorityAction, disconnectPriorityAction, syncPriorityAction } from "@/server/actions/priority";
import { useI18n } from "@/i18n/client";
import { intlLocale } from "@/i18n/config";
import { ActionButton } from "./action-button";
import { callAction } from "./call-action";
import { actionError, timeAgo } from "./format";
import { Button, MoreDetails } from "./ui";

export interface PriorityState {
  configured: boolean;
  /** The saved Priority address, when the business is connected. */
  connectedTo: string | null;
  /** Priority refused the saved login, so the nightly sync is on hold. */
  autoPaused: boolean;
  /** The latest nightly sync, if there was one. `error` is an error code, or the raw reason for a surprise. */
  lastAuto: { status: string; at: Date; error: string | null } | null;
}

const INPUT = "w-full min-w-0 rounded-xl border border-line px-4 py-3 text-lg";

export function PriorityPanel({ configured, connectedTo, autoPaused, lastAuto }: PriorityState) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const p = t.app.priority;
  const [v, setV] = useState({ serviceUrl: "", username: "", password: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);

  if (!configured)
    return (
      <div className="rounded-2xl border border-dashed border-warn/40 bg-warn/5 p-5">
        <p className="text-lg font-semibold text-warn">{p.setupTitle}</p>
        <p className="mt-1 text-ink-soft">{p.setupLine}</p>
        <MoreDetails label={t.app.moreDetails} className="mt-2">
          <p>{p.setupBody}</p>
        </MoreDetails>
      </div>
    );

  /** What to say about the nightly sync: paused, never ran, failed, running, or when it last ran. */
  const autoStatus = () => {
    if (autoPaused) return { bad: true, text: p.autoPaused };
    if (!lastAuto) return { bad: false, text: p.autoNever };
    const when = timeAgo(lastAuto.at, locale);
    if (lastAuto.status === "failed") return { bad: true, text: p.autoFailed(when, actionError(t, { code: lastAuto.error ?? "", message: t.app.errors.priority_failed })) };
    return { bad: false, text: lastAuto.status === "succeeded" ? p.autoLast(when) : p.autoRunning };
  };
  const auto = autoStatus();

  if (connectedTo)
    return (
      <div className="space-y-4">
        <p className="text-ink-soft">
          {p.connectedTo} <bdi dir="ltr" className="font-medium text-ink [overflow-wrap:anywhere]">{connectedTo}</bdi>
        </p>
        <div className="flex flex-wrap items-start gap-3">
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                setMsg(null);
                const res = await callAction(syncPriorityAction);
                if (res.ok) await callAction(finishImports);
                setMsg(res.ok ? { ok: true, text: p.synced(res.data.records.toLocaleString(intlLocale(locale))) } : { ok: false, text: actionError(t, res.error) });
                router.refresh();
              })
            }
          >
            {pending ? p.syncing : p.sync}
          </Button>
          <ActionButton action={disconnectPriorityAction} label={p.disconnect} pendingLabel={p.disconnecting} variant="ghost" confirm={p.disconnectConfirm} />
        </div>
        {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-good" : "text-bad"}>{msg.text}</p>}
        <div className="rounded-2xl border border-line bg-surface/60 px-4 py-3">
          <p className="font-semibold">{p.autoTitle}</p>
          <p className={auto.bad ? "text-bad" : "text-ink-soft"}>{auto.text}</p>
        </div>
        <MoreDetails label={t.app.moreDetails}>
          <p>{p.helpAuto}</p>
          <p>{p.helpData}</p>
        </MoreDetails>
      </div>
    );

  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setMsg(null);
          const res = await callAction(() => connectPriorityAction(v));
          if (!res.ok) setMsg({ ok: false, text: actionError(t, res.error) });
          router.refresh();
        });
      }}
    >
      <p className="text-ink-soft">{p.line}</p>
      <MoreDetails label={p.guideTitle}>
        <ol className="list-decimal space-y-1.5 ps-5">
          {p.guideSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="mt-3">{p.guideNeeds}</p>
        <p className="mt-4 font-semibold text-ink">{p.adminMessageTitle}</p>
        <p className="mt-1 whitespace-pre-line rounded-xl bg-surface p-3 [overflow-wrap:anywhere]">{p.adminMessage}</p>
        <div className="mt-2 flex items-center gap-3">
          {/* If the browser refuses, the message above can still be selected and copied by hand. */}
          <Button type="button" variant="secondary" onClick={() => navigator.clipboard.writeText(p.adminMessage).then(() => setCopied(true), () => {})}>
            {p.copyMessage}
          </Button>
          {copied && <span role="status" className="text-good">{p.copied}</span>}
        </div>
      </MoreDetails>
      <label className="block">
        <span className="mb-1 block font-medium">{p.url}</span>
        <input required type="url" dir="ltr" value={v.serviceUrl} onChange={(e) => setV({ ...v, serviceUrl: e.target.value })} maxLength={300} className={INPUT} />
        <span className="mt-1 block text-sm text-muted">{p.urlHint}</span>
      </label>
      <label className="block">
        <span className="mb-1 block font-medium">{p.username}</span>
        <input required dir="ltr" autoComplete="off" value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} maxLength={200} className={INPUT} />
      </label>
      <label className="block">
        <span className="mb-1 block font-medium">{p.password}</span>
        <input type="password" dir="ltr" autoComplete="off" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} maxLength={200} className={INPUT} />
        <span className="mt-1 block text-sm text-muted">{p.passwordHint}</span>
      </label>
      <Button type="submit" disabled={pending}>{pending ? p.connecting : p.connect}</Button>
      {msg && <p role="alert" className="text-bad">{msg.text}</p>}
      <p className="text-sm text-muted">{p.privacyLine}</p>
      <MoreDetails label={t.app.moreDetails}>
        <p>{p.helpData}</p>
      </MoreDetails>
    </form>
  );
}
