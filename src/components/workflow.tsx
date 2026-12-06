"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { allowedActions } from "@/domain/opportunity-status";
import type { OpportunityStatus } from "@/domain/types";
import { deleteOutcomeAction, recordOutcomeAction, transitionAction } from "@/server/actions/opportunities";
import type { ActionResult } from "@/server/actions/result";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button } from "./ui";

function useAction() {
  const router = useRouter();
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult<unknown>>, onOk?: () => void) =>
    start(async () => {
      setError(null);
      const res = await callAction(fn);
      if (!res.ok) setError(actionError(t, res.error));
      else onOk?.();
      router.refresh();
    });
  return { pending, error, run };
}

export function WorkflowControls({ id, status }: { id: string; status: OpportunityStatus }) {
  const { pending, error, run } = useAction();
  const w = useI18n().t.app.workflow;
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const actions = allowedActions(status);
  return (
    <div className="space-y-4">
      {actions.includes("implement") && (
        <label className="block">
          <span className="mb-1 block font-medium">{w.date}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-line px-4 py-2.5" />
        </label>
      )}
      <label className="block">
        <span className="mb-1 block font-medium">{w.note}</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={w.notePlaceholder} maxLength={500} className="w-full rounded-xl border border-line px-4 py-2.5" />
      </label>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button
            key={a}
            disabled={pending}
            variant={a === "reject" ? "danger" : a === "reopen" ? "secondary" : "primary"}
            onClick={() => run(() => transitionAction({ id, action: a, note, implementedOn: a === "implement" ? date : undefined }), () => setNote(""))}
          >
            {w.actions[a]}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-bad">{error}</p>}
    </div>
  );
}

export function OutcomeForm({ id, minMonth }: { id: string; minMonth: string }) {
  const { pending, error, run } = useAction();
  const w = useI18n().t.app.workflow;
  const [month, setMonth] = useState(minMonth);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => recordOutcomeAction({ id, month, amount, note }), () => {
          setAmount("");
          setNote("");
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block font-medium">{w.month}</span>
          <input type="month" required min={minMonth} value={month} onChange={(e) => setMonth(e.target.value)} className="w-full rounded-xl border border-line px-4 py-2.5" />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">{w.gain}</span>
          <input inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={w.gainPlaceholder} className="num w-full rounded-xl border border-line px-4 py-2.5" />
        </label>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={w.howMeasured} maxLength={300} className="w-full rounded-xl border border-line px-4 py-2.5" />
      <Button type="submit" disabled={pending}>{pending ? w.saving : w.record}</Button>
      {error && <p role="alert" className="text-bad">{error}</p>}
    </form>
  );
}

export function DeleteOutcome({ id }: { id: string }) {
  const { pending, run } = useAction();
  const { t } = useI18n();
  return (
    <button type="button" disabled={pending} onClick={() => run(() => deleteOutcomeAction(id))} className="text-sm text-muted underline hover:text-bad">
      {t.app.workflow.remove}
    </button>
  );
}
