"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toCents } from "@/domain/money";
import { requireContext } from "../auth";
import { recordOutcome, transition } from "../services/workflow";
import { deleteOutcome } from "../stores/opportunities";
import { FORBIDDEN, fail, ok, type ActionResult } from "./result";

const TransitionInput = z.object({
  id: z.string().uuid(),
  action: z.enum(["accept", "reject", "implement", "reopen"]),
  note: z.string().trim().max(500).optional(),
  implementedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function transitionAction(input: z.input<typeof TransitionInput>): Promise<ActionResult> {
  const { org, role, userId } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  const p = TransitionInput.safeParse(input);
  if (!p.success) return fail("invalid_input", "Please check the form.");
  const res = await transition(org.id, userId, p.data.id, p.data.action, { note: p.data.note || undefined, implementedOn: p.data.implementedOn });
  revalidatePath("/", "layout");
  return res.ok ? ok(null) : fail(res.error.code, res.error.message);
}

const OutcomeInput = z.object({
  id: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/, "Choose a month"),
  amount: z.string().min(1, "Enter the amount"),
  note: z.string().trim().max(300).optional(),
});

export async function recordOutcomeAction(input: z.input<typeof OutcomeInput>): Promise<ActionResult> {
  const { org, role, userId } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  const p = OutcomeInput.safeParse(input);
  if (!p.success) {
    const issue = p.error.issues[0];
    const code = issue?.path[0] === "month" ? "month_required" : issue?.path[0] === "amount" ? "amount_required" : "invalid_input";
    return fail(code, issue?.message ?? "Please check the form.");
  }
  const cents = toCents(p.data.amount);
  if (cents == null) return fail("amount_invalid", "Enter the amount as a number, e.g. 1250.");
  const res = await recordOutcome(org.id, userId, p.data.id, { month: p.data.month, actualImpact: cents, note: p.data.note || null });
  revalidatePath("/", "layout");
  return res.ok ? ok(null) : fail(res.error.code, res.error.message);
}

export async function deleteOutcomeAction(outcomeId: string): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (!z.string().uuid().safeParse(outcomeId).success) return fail("invalid_input", "Invalid result.");
  await deleteOutcome(org.id, outcomeId);
  revalidatePath("/", "layout");
  return ok(null);
}
