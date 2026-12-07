"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { ActionResult } from "@/server/actions/result";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button } from "./ui";

/** Runs a server action, shows progress and a plain-language error, then refreshes the page. With `confirm`, asks first in a small dialog. */
export function ActionButton({
  action,
  label,
  pendingLabel,
  variant = "primary",
  confirm,
}: {
  action: () => Promise<ActionResult<unknown>>;
  label: string;
  pendingLabel: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  confirm?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const run = () => {
    setError(null);
    start(async () => {
      const res = await callAction(action);
      if (!res.ok) setError(actionError(t, res.error));
      router.refresh();
    });
  };
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() => (confirm ? dialog.current?.showModal() : run())}
      >
        {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
        {pending ? pendingLabel : label}
      </Button>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      {confirm && (
        // A native dialog: the browser keeps focus inside it and closes it on Escape. A click on the backdrop closes it too.
        <dialog
          ref={dialog}
          aria-label={label}
          onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
          className="m-auto w-[min(92vw,26rem)] rounded-[var(--radius-card)] border border-line bg-card p-0 text-start text-ink shadow-[var(--shadow-lift)] backdrop:bg-ink/50 backdrop:backdrop-blur-sm open:animate-[fadeUp_.15s_ease-out]"
        >
          <div className="p-6">
            <p className="font-display text-2xl font-semibold">{label}</p>
            <p className="mt-2 text-ink-soft [overflow-wrap:anywhere]">{confirm}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button variant="secondary" autoFocus onClick={() => dialog.current?.close()}>{t.app.cancel}</Button>
              <Button variant="danger" onClick={() => { dialog.current?.close(); run(); }}>{label}</Button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
