"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/server/actions/result";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button } from "./ui";

/** Runs a server action, shows progress and a plain-language error, then refreshes the page. */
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
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const res = await callAction(action);
            if (!res.ok) setError(actionError(t, res.error));
            router.refresh();
          });
        }}
      >
        {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
        {pending ? pendingLabel : label}
      </Button>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}
