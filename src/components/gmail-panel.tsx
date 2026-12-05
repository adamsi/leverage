"use client";
import { useUser } from "@clerk/nextjs";
import { useState, useTransition } from "react";
import { listGmailAction } from "@/server/actions/imports";
import type { GmailAttachment } from "@/server/services/gmail";
import { ImportWizard } from "./import-wizard";
import { Button } from "./ui";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export function GmailPanel({ configured }: { configured: boolean }) {
  const { user } = useUser();
  const [items, setItems] = useState<GmailAttachment[] | null>(null);
  const [picked, setPicked] = useState<GmailAttachment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!configured)
    return (
      <div className="rounded-2xl border border-dashed border-warn/40 bg-warn/5 p-5">
        <p className="text-lg font-semibold text-warn">Setup required</p>
        <p className="mt-1 text-ink-soft">
          Reading Gmail attachments needs a one-time setup by the app owner: Google OAuth credentials in Clerk with the
          read-only Gmail permission. Until then, download the attachment and upload it as a file.
        </p>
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
        setError((e as Error).message || "Couldn't start the Google connection.");
      }
    });

  const find = () =>
    start(async () => {
      setError(null);
      const res = await listGmailAction();
      if (res.ok) setItems(res.data);
      else setError(res.error.message);
    });

  if (picked)
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setPicked(null)} className="text-muted hover:text-ink">← Back to attachments</button>
        <ImportWizard source={{ type: "gmail", messageId: picked.messageId, attachmentId: picked.attachmentId, fileName: picked.fileName }} />
      </div>
    );

  return (
    <div className="space-y-4">
      {!connected ? (
        <Button onClick={connect} disabled={pending || !user}>{pending ? "Opening Google…" : "Connect Gmail (read-only)"}</Button>
      ) : (
        <Button onClick={find} disabled={pending}>{pending ? "Searching…" : "Find CSV/Excel attachments"}</Button>
      )}
      <p className="text-sm text-muted">We only read emails with .csv or .xlsx attachments from the last year, and only when you ask. Nothing is sent or deleted.</p>
      {items && items.length === 0 && <p className="text-ink-soft">No CSV or Excel attachments found in the last year.</p>}
      {items && items.length > 0 && (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {items.map((a) => (
            <li key={`${a.messageId}-${a.attachmentId}`} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-semibold">{a.fileName}</p>
                <p className="truncate text-sm text-muted">{a.subject} · {a.from}</p>
              </div>
              <Button variant="secondary" onClick={() => setPicked(a)}>Import</Button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-bad">{error}</p>}
    </div>
  );
}
