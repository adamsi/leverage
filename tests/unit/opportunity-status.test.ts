import { describe, expect, it } from "vitest";
import { allowedActions, nextStatus, type StatusAction } from "@/domain/opportunity-status";
import type { OpportunityStatus } from "@/domain/types";

const STATUSES: OpportunityStatus[] = ["new", "accepted", "rejected", "implemented"];
const ACTIONS: StatusAction[] = ["accept", "reject", "implement", "reopen"];

// Full table: every (status, action) pair and the expected result (null = not allowed).
const EXPECTED: Record<OpportunityStatus, Record<StatusAction, OpportunityStatus | null>> = {
  new: { accept: "accepted", reject: "rejected", implement: null, reopen: null },
  accepted: { accept: null, reject: "rejected", implement: "implemented", reopen: "new" },
  rejected: { accept: null, reject: null, implement: null, reopen: "new" },
  implemented: { accept: null, reject: null, implement: null, reopen: "new" },
};

describe("opportunity status machine", () => {
  for (const from of STATUSES)
    for (const action of ACTIONS)
      it(`${from} --${action}--> ${EXPECTED[from][action] ?? "invalid"}`, () => expect(nextStatus(from, action)).toBe(EXPECTED[from][action]));

  it("allowedActions lists exactly the valid actions", () => {
    for (const s of STATUSES) expect(allowedActions(s)).toEqual(ACTIONS.filter((a) => EXPECTED[s][a] !== null));
  });
});
