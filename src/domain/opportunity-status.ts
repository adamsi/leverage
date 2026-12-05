import type { OpportunityStatus } from "./types";

export type StatusAction = "accept" | "reject" | "implement" | "reopen";

const TRANSITIONS: Record<StatusAction, { from: OpportunityStatus[]; to: OpportunityStatus }> = {
  accept: { from: ["new"], to: "accepted" },
  reject: { from: ["new", "accepted"], to: "rejected" },
  implement: { from: ["accepted"], to: "implemented" },
  reopen: { from: ["accepted", "rejected", "implemented"], to: "new" },
};

/** Pure state machine for the recommendation workflow. Returns null for an invalid transition. */
export function nextStatus(current: OpportunityStatus, action: StatusAction): OpportunityStatus | null {
  const t = TRANSITIONS[action];
  return t.from.includes(current) ? t.to : null;
}

export function allowedActions(current: OpportunityStatus): StatusAction[] {
  return (Object.keys(TRANSITIONS) as StatusAction[]).filter((a) => TRANSITIONS[a].from.includes(current));
}

export const STATUS_LABELS: Record<OpportunityStatus, string> = {
  new: "To review",
  accepted: "Accepted",
  rejected: "Rejected",
  implemented: "Implemented",
};
