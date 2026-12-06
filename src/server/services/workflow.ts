import "server-only";
import { nextStatus, type StatusAction } from "@/domain/opportunity-status";
import { getOpportunity, setStatus, upsertOutcome } from "../stores/opportunities";

export type WorkflowError = { code: "not_found" | "invalid_transition" | "conflict" | "missing_date" | "not_implemented" | "month_before_implementation" | "date_in_future"; message: string };

export async function transition(
  orgId: string,
  userId: string,
  id: string,
  action: StatusAction,
  opts: { note?: string; implementedOn?: string },
): Promise<{ ok: true } | { ok: false; error: WorkflowError }> {
  const opp = await getOpportunity(orgId, id);
  if (!opp) return { ok: false, error: { code: "not_found", message: "Opportunity not found." } };
  const to = nextStatus(opp.status, action);
  if (!to) return { ok: false, error: { code: "invalid_transition", message: `Can't ${action} an opportunity that is ${opp.status}.` } };
  if (to === "implemented" && !opts.implementedOn)
    return { ok: false, error: { code: "missing_date", message: "Please choose the implementation date." } };
  if (opts.implementedOn && opts.implementedOn > tomorrow())
    return { ok: false, error: { code: "date_in_future", message: "That date is in the future." } };
  const done = await setStatus(orgId, id, userId, opp.status, to, opts);
  return done ? { ok: true } : { ok: false, error: { code: "conflict", message: "It was just changed by someone else. Refresh and try again." } };
}

export async function recordOutcome(
  orgId: string,
  userId: string,
  id: string,
  input: { month: string; actualImpact: number; note: string | null },
): Promise<{ ok: true } | { ok: false; error: WorkflowError }> {
  const opp = await getOpportunity(orgId, id);
  if (!opp) return { ok: false, error: { code: "not_found", message: "Opportunity not found." } };
  if (opp.status !== "implemented" || !opp.implementedOn)
    return { ok: false, error: { code: "not_implemented", message: "Mark it implemented before recording results." } };
  if (input.month < opp.implementedOn.slice(0, 7))
    return { ok: false, error: { code: "month_before_implementation", message: "Results can only be recorded from the implementation month on." } };
  if (input.month > tomorrow().slice(0, 7))
    return { ok: false, error: { code: "date_in_future", message: "That date is in the future." } };
  await upsertOutcome(orgId, id, userId, input.month, input.actualImpact, input.note);
  return { ok: true };
}

/** Tomorrow in UTC ("YYYY-MM-DD"): the latest date that can already be "today" somewhere. */
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
