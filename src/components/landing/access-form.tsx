"use client";

import { useState } from "react";
import { callAction } from "@/components/call-action";
import { actionError } from "@/components/format";
import { useI18n } from "@/i18n/client";
import { requestAccessAction } from "@/server/actions/access";

const input =
  "mt-1.5 h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink transition placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15";

/** Early-access request: three required fields, two optional, then a thank-you in place of the form. */
export function AccessForm() {
  const { t } = useI18n();
  const f = t.landing.access.form;
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<"name" | "email" | "company" | "website" | "phone" | "trap", string>;
    setState("sending");
    setError(null);
    const res = await callAction(() => requestAccessAction(v));
    setState(res.ok ? "done" : "idle");
    if (!res.ok) setError(actionError(t, res.error));
  }

  if (state === "done") {
    return (
      <div role="status" className="flex min-h-80 flex-col items-center justify-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-good/10 text-good">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L20 7" />
          </svg>
        </span>
        <p className="mt-5 font-display text-2xl font-semibold">{f.doneTitle}</p>
        <p className="mt-2 text-ink-soft">{f.doneBody}</p>
      </div>
    );
  }

  const optional = <span className="font-normal text-muted"> · {f.optional}</span>;
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">
        {f.name}
        <input name="name" required maxLength={120} autoComplete="name" className={input} />
      </label>
      <label className="text-sm font-semibold">
        {f.email}
        <input name="email" type="email" required maxLength={200} autoComplete="email" dir="ltr" className={input} />
      </label>
      <label className="text-sm font-semibold sm:col-span-2">
        {f.company}
        <input name="company" required maxLength={160} autoComplete="organization" className={input} />
      </label>
      <label className="text-sm font-semibold">
        {f.website}
        {optional}
        <input name="website" maxLength={200} inputMode="url" autoComplete="url" dir="ltr" placeholder="shop.example.com" className={input} />
      </label>
      <label className="text-sm font-semibold">
        {f.phone}
        {optional}
        <input name="phone" type="tel" maxLength={40} autoComplete="tel" dir="ltr" className={input} />
      </label>
      <input name="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {error && (
        <p role="alert" className="text-sm font-medium text-bad sm:col-span-2">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={state === "sending"}
        className="h-13 rounded-full bg-ink px-7 text-lg font-semibold text-white transition hover:bg-brand-deep disabled:opacity-60 sm:col-span-2"
      >
        {state === "sending" ? f.sending : f.submit}
      </button>
      <p className="text-center text-sm text-muted sm:col-span-2">{f.privacy}</p>
    </form>
  );
}
