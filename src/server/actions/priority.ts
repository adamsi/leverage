"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizeServiceUrl } from "@/integrations/priority";
import { requireContext } from "../auth";
import { overLimit } from "../stores/analysis";
import { deleteConnection, saveConnection } from "../stores/priority";
import { PriorityError, encryptSecret, priorityConfigured, syncPriority, testPriority } from "../services/priority";
import { FORBIDDEN, TOO_MANY, fail, ok, type ActionResult } from "./result";

const ConnectInput = z.object({
  serviceUrl: z.string().max(300),
  username: z.string().trim().min(1).max(200),
  password: z.string().max(200),
});

/** Saves the Priority login after checking it works. With an access token, the password is left empty. */
export async function connectPriorityAction(input: z.input<typeof ConnectInput>): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (!priorityConfigured()) return fail("priority_setup_required", "The Priority connection needs a one-time setup by the app owner.");
  const p = ConnectInput.safeParse(input);
  if (!p.success) return fail("invalid_input", "Please check the form.");
  const serviceUrl = normalizeServiceUrl(p.data.serviceUrl);
  if (!serviceUrl) return fail("priority_bad_url", "That doesn't look like a Priority API address.");
  const password = p.data.password || "PAT";
  try {
    await testPriority({ serviceUrl, username: p.data.username, password });
  } catch (err) {
    console.error(JSON.stringify({ event: "priority_connect", org: org.id, outcome: "failed", error: (err as Error).message }));
    return fail(err instanceof PriorityError ? err.code : "priority_failed", "We couldn't connect to Priority.");
  }
  await saveConnection(org.id, { serviceUrl, username: p.data.username, secret: encryptSecret(password) });
  revalidatePath("/data-sources");
  return ok(null);
}

/** Reading from Priority can take most of a request's 60 seconds, so the caller runs the analysis after, with `finishImports`. */
export async function syncPriorityAction(): Promise<ActionResult<{ records: number }>> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (await overLimit(org.id)) return TOO_MANY;
  const res = await syncPriority(org);
  revalidatePath("/", "layout");
  return res.ok ? ok({ records: res.records }) : fail(res.code, "We couldn't sync from Priority.");
}

/** Forgets the saved login. Rows already synced stay until their sources are removed. */
export async function disconnectPriorityAction(): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  await deleteConnection(org.id);
  revalidatePath("/data-sources");
  return ok(null);
}
