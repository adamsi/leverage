"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { allowedActions, type StatusAction } from "@/domain/opportunity-status";
import type { OpportunityStatus } from "@/domain/types";
import { deleteOutcomeAction, recordOutcomeAction, transitionAction } from "@/server/actions/opportunities";
import type { ActionResult } from "@/server/actions/result";
import { Button } from "./ui";

const LABEL: Record<StatusAction, string> = { accept: "Accept", reject: "Reject", implement: "Mark as implemented", reopen: "Reopen" };

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult<unknown>>, onOk?: () => void) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error.message);
      else onOk?.();
      router.refresh();
    });
  return { pending, error, run };
}

export function WorkflowControls({ id, status }: { id: string; status: OpportunityStatus }) {
  const { pending, error, run } = useAction();
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const actions = allowedActions(status);
  return (
    <div className="space-y-4">
      {actions.includes("implement") && (
        <label className="block">
          <span className="mb-1 block font-medium">Implementation date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-line px-4 py-2.5" />
        </label>
      )}
      <label className="block">
        <span className="mb-1 block font-medium">Note (optional)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why, who, or what changed" maxLength={500} className="w-full rounded-xl border border-line px-4 py-2.5" />
      </label>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button
            key={a}
            disabled={pending}
            variant={a === "reject" ? "danger" : a === "reopen" ? "secondary" : "primary"}
            onClick={() => run(() => transitionAction({ id, action: a, note, implementedOn: a === "implement" ? date : undefined }), () => setNote(""))}
          >
            {LABEL[a]}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-bad">{error}</p>}
    </div>
  );
}

export function OutcomeForm({ id, minMonth }: { id: string; minMonth: string }) {
  const { pending, error, run } = useAction();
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
          <span className="mb-1 block font-medium">Month</span>
          <input type="month" required min={minMonth} value={month} onChange={(e) => setMonth(e.target.value)} className="w-full rounded-xl border border-line px-4 py-2.5" />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Actual gain that month</span>
          <input inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 3200" className="num w-full rounded-xl border border-line px-4 py-2.5" />
        </label>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="How you measured it (optional)" maxLength={300} className="w-full rounded-xl border border-line px-4 py-2.5" />
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Record verified result"}</Button>
      {error && <p role="alert" className="text-bad">{error}</p>}
    </form>
  );
}

export function DeleteOutcome({ id }: { id: string }) {
  const { pending, run } = useAction();
  return (
    <button type="button" disabled={pending} onClick={() => run(() => deleteOutcomeAction(id))} className="text-sm text-muted underline hover:text-bad">
      Remove
    </button>
  );
}
