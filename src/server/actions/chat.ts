"use server";
import { z } from "zod";
import { getLocale } from "@/i18n/server";
import { requireContext } from "../auth";
import { sendChat, type Proposal } from "../services/chat";
import { clearMessages, listMessages, type ChatMessage } from "../stores/chat";
import { fail, ok, type ActionResult } from "./result";

const Text = z.string().trim().min(1).max(1000);

/** Asks the assistant. Open to every role: it only reads, and its suggestions go through the normal, role-checked actions. */
export async function sendChatAction(text: string): Promise<ActionResult<{ reply: string; proposals: Proposal[] }>> {
  const [{ org, role, userId }, locale] = await Promise.all([requireContext(), getLocale()]);
  const p = Text.safeParse(text);
  if (!p.success) return fail("invalid_input", "Write a question of up to 1,000 characters.");
  const res = await sendChat({ org, role, userId, locale }, p.data);
  return res.ok ? ok({ reply: res.reply, proposals: res.proposals }) : fail(res.code, "The assistant couldn't answer. Please try again.");
}

/** The signed-in person's own conversation in this business. */
export async function loadChatAction(): Promise<ActionResult<ChatMessage[]>> {
  const { org, userId } = await requireContext();
  return ok(await listMessages({ orgId: org.id, userId, mode: org.dataMode }, 40));
}

export async function clearChatAction(): Promise<ActionResult> {
  const { org, userId } = await requireContext();
  await clearMessages({ orgId: org.id, userId, mode: org.dataMode });
  return ok(null);
}
