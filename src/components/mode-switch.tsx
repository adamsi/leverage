"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { DataMode } from "@/domain/types";
import { setDataModeAction } from "@/server/actions/settings";
import { cx } from "./ui";

/** Choose which data the analysis uses. Simulated and real data are never mixed. */
export function ModeSwitch({ mode, hasReal, hasDemo }: { mode: DataMode; hasReal: boolean; hasDemo: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const opt = (m: DataMode, label: string, enabled: boolean) => (
    <button
      type="button"
      disabled={!enabled || pending}
      aria-pressed={mode === m}
      onClick={() =>
        start(async () => {
          const res = await setDataModeAction(m);
          setError(res.ok ? null : res.error.message);
          router.refresh();
        })
      }
      className={cx("rounded-full px-5 py-2 font-semibold transition disabled:opacity-50", mode === m ? "bg-ink text-white" : "text-ink-soft hover:bg-white")}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <span className="text-sm font-medium text-muted">Analyze</span>
      <div className="inline-flex rounded-full border border-line bg-surface p-1" role="group" aria-label="Data used for analysis">
        {opt("simulated", "Demo data", hasDemo)}
        {opt("real", "My data", hasReal)}
      </div>
      {pending && <p className="text-sm text-muted">Re-running analysis…</p>}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}
