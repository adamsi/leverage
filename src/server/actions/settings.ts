"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CURRENCIES } from "@/domain/money";
import { OnboardingSchema } from "@/domain/onboarding";
import { PROFILES } from "@/engine/profiles";
import { requireContext } from "../auth";
import { deleteSource, hasRealData } from "../stores/data";
import { updateOrg } from "../stores/org";
import { runAnalysis } from "../services/analysis";
import { syncSimulated } from "../services/sources";
import { FORBIDDEN, fail, ok, type ActionResult } from "./result";

const SettingsInput = z.object({
  name: z.string().trim().min(1, "Business name is required").max(80),
  industryProfile: z.enum(Object.keys(PROFILES) as [string, ...string[]]),
  currency: z.enum(CURRENCIES),
  aiEnabled: z.boolean(),
  domains: OnboardingSchema.shape.domains,
});

export async function updateSettingsAction(input: z.input<typeof SettingsInput>): Promise<ActionResult<{ reanalyzed: boolean }>> {
  const { org, role } = await requireContext();
  if (role !== "owner") return FORBIDDEN;
  const p = SettingsInput.safeParse(input);
  if (!p.success) {
    const issue = p.error.issues[0];
    return fail(issue?.path[0] === "name" ? "name_required" : "invalid_input", issue?.message ?? "Please check the form.");
  }
  await updateOrg(org.id, p.data);
  const next = { ...org, ...p.data };
  const changed = org.industryProfile !== next.industryProfile || org.currency !== next.currency || org.aiEnabled !== next.aiEnabled;
  // Demo data is shaped by the industry profile, so a profile switch regenerates it.
  if (org.industryProfile !== next.industryProfile) await syncSimulated(next);
  if (changed) await runAnalysis(next);
  revalidatePath("/", "layout");
  return ok({ reanalyzed: changed });
}

export async function setDataModeAction(mode: "simulated" | "real"): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (mode === "real" && !(await hasRealData(org.id))) return fail("no_real_data", "Upload a file or import from Gmail first.");
  await updateOrg(org.id, { dataMode: mode });
  await runAnalysis({ ...org, dataMode: mode });
  revalidatePath("/", "layout");
  return ok(null);
}

export async function removeSourceAction(sourceId: string): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (!z.string().uuid().safeParse(sourceId).success) return fail("invalid_input", "Invalid source.");
  await deleteSource(org.id, sourceId);
  await runAnalysis(org);
  revalidatePath("/", "layout");
  return ok(null);
}
