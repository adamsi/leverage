"use client";
import { useUser } from "@clerk/nextjs";
import { useState, useTransition } from "react";
import { listGmailAction } from "@/server/actions/imports";
import type { GmailAttachment } from "@/server/services/gmail";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { ImportQueue } from "./import-queue";
import { Button, MoreDetails } from "./ui";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export function GmailPanel({ configured }: { configured: boolean }) {
  const { user } = useUser();
  const { t } = useI18n();
  const [items, setItems] = useState<GmailAttachment[] | null>(null);
  const [picked, setPicked] = useState<GmailAttachment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!configured)
    return (
      <div className="rounded-2xl border border-dashed border-warn/40 bg-warn/5 p-5">
        <p className="text-lg font-semibold text-warn">{t.app.gmail.setupTitle}</p>
        <p className="mt-1 text-ink-soft">{t.app.gmail.setupLine}</p>
        <MoreDetails label={t.app.moreDetails} className="mt-2">
          <p>{t.app.gmail.setupBody}</p>
        </MoreDetails>
      </div>
    );

  const google = user?.externalAccounts.find((a) => a.provider === "google");
  const connected = Boolean(google?.approvedScopes?.includes(SCOPE));

  const connect = () =>
    start(async () => {
      setError(null);
      try {
        const redirectUrl = `${window.location.origin}/data-sources?add=gmail`;
        const acct = google
          ? await google.reauthorize({ additionalScopes: [SCOPE], redirectUrl })
          : await user!.createExternalAccount({ strategy: "oauth_google", additionalScopes: [SCOPE], redirectUrl });
        const url = acct.verification?.externalVerificationRedirectURL;
        if (url) window.location.href = url.toString();
      } catch (e) {
        setError((e as Error).message || t.app.gmail.connectFailed);
      }
    });

  const find = () =>
    start(async () => {
      setError(null);
      const res = await callAction(listGmailAction);
      if (res.ok) setItems(res.data);
      else setError(actionError(t, res.error));
    });

  if (picked)
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setPicked(null)} className="text-muted hover:text-ink">{t.app.backArrow} {t.app.gmail.back}</button>
        <ImportQueue gmail={{ messageId: picked.messageId, attachmentId: picked.attachmentId, fileName: picked.fileName }} />
      </div>
    );

  return (
    <div className="space-y-4">
      {!connected ? (
        <Button onClick={connect} disabled={pending || !user}>{pending ? t.app.gmail.opening : t.app.gmail.connect}</Button>
      ) : (
        <Button onClick={find} disabled={pending}>{pending ? t.app.gmail.searching : t.app.gmail.find}</Button>
      )}
      <p className="text-sm text-muted">{t.app.gmail.privacyLine}</p>
      <MoreDetails label={t.app.moreDetails}>
        <p>{t.app.gmail.privacy}</p>
      </MoreDetails>
      {items && items.length === 0 && <p className="text-ink-soft">{t.app.gmail.none}</p>}
      {items && items.length > 0 && (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {items.map((a) => (
            <li key={`${a.messageId}-${a.attachmentId}`} className="flex flex-col items-start gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-semibold [overflow-wrap:anywhere]">{a.fileName}</p>
                <p className="text-sm text-muted [overflow-wrap:anywhere]">{a.subject} · {a.from}</p>
              </div>
              <Button variant="secondary" onClick={() => setPicked(a)}>{t.app.gmail.import}</Button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-bad [overflow-wrap:anywhere]">{error}</p>}
    </div>
  );
}
