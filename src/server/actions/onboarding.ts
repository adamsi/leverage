"use server";
import { OnboardingSchema } from "@/domain/onboarding";
import { requireUser } from "../auth";
import { completeOnboarding } from "../services/onboarding";
import { fail, ok, type ActionResult } from "./result";

export async function submitOnboarding(input: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  const user = await requireUser();
  const parsed = OnboardingSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues[0]?.message ?? "Please check your answers.");
  await completeOnboarding(user.userId, parsed.data);
  const start = parsed.data.start;
  return ok({ redirectTo: start === "demo" ? "/dashboard" : start === "gmail" ? "/data-sources?add=gmail" : "/data-sources?add=upload" });
}
