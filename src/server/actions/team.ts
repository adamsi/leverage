"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireContext } from "../auth";
import { addInvite, deleteOrg, removeInvite, removeMember } from "../stores/org";
import { FORBIDDEN, fail, ok, type ActionResult } from "./result";

const InviteInput = z.object({ email: z.string().trim().toLowerCase().email().max(200), role: z.enum(["editor", "viewer"]) });

/** Team and deletion are owner-only. An invited person joins when they sign in with that email. */
export async function inviteAction(input: z.input<typeof InviteInput>): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role !== "owner") return FORBIDDEN;
  const p = InviteInput.safeParse(input);
  if (!p.success) return fail("email_invalid", "Enter a valid email address.");
  await addInvite(org.id, p.data.email, p.data.role);
  revalidatePath("/settings");
  return ok(null);
}

export async function removeInviteAction(email: string): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role !== "owner") return FORBIDDEN;
  await removeInvite(org.id, String(email));
  revalidatePath("/settings");
  return ok(null);
}

export async function removeMemberAction(userId: string): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role !== "owner") return FORBIDDEN;
  if (!z.string().uuid().safeParse(userId).success) return fail("invalid_input", "Invalid member.");
  await removeMember(org.id, userId);
  revalidatePath("/settings");
  return ok(null);
}

export async function deleteBusinessAction(): Promise<ActionResult> {
  const { org, role, userId } = await requireContext();
  if (role !== "owner") return FORBIDDEN;
  await deleteOrg(org.id);
  console.info(JSON.stringify({ event: "business_deleted", org: org.id, by: userId }));
  revalidatePath("/", "layout");
  return ok(null);
}
