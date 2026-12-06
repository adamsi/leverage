"use server";
import { OnboardingSchema } from "@/domain/onboarding";
import { getI18n } from "@/i18n/server";
import { requireUser } from "../auth";
import { completeOnboarding } from "../services/onboarding";
import { fail, ok, type ActionResult } from "./result";

export async function submitOnboarding(input: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  const user = await requireUser();
  const parsed = OnboardingSchema.safeParse(input);
  if (!parsed.success) {
    const { errors } = (await getI18n()).t.onboarding;
    const code = parsed.error.issues[0]?.message;
    return fail("invalid_input", code && code in errors ? errors[code as keyof typeof errors] : errors.invalid);
  }
  await completeOnboarding(user.userId, parsed.data);
  const start = parsed.data.start;
  return ok({ redirectTo: start === "demo" ? "/dashboard" : start === "gmail" ? "/data-sources?add=gmail" : "/data-sources?add=upload" });
}
