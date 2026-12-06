import "server-only";
import { presetProfile, type OnboardingAnswers } from "@/domain/onboarding";
import { mapIndustryText } from "@/ai/industry";
import { createOrg, getOrgForUser, type Org } from "../stores/org";
import { syncSimulated } from "./sources";
import { runAnalysis } from "./analysis";

/** Creates the org once from questionnaire answers. Demo start seeds simulated data and runs analysis. */
export async function completeOnboarding(userId: string, answers: OnboardingAnswers): Promise<Org> {
  const existing = await getOrgForUser(userId);
  if (existing) return existing.org;
  const preset = presetProfile(answers.industry);
  const mapped = preset ? { profile: preset, source: "preset" } : await mapIndustryText(answers.industry);
  const org = await createOrg(userId, {
    name: answers.businessName,
    industryProfile: mapped.profile,
    currency: answers.currency,
    answers: { ...answers, profileMappedBy: mapped.source },
    dataMode: answers.start === "demo" ? "simulated" : "real",
  });
  if (answers.start === "demo") {
    await syncSimulated(org);
    await runAnalysis(org);
  }
  return org;
}
