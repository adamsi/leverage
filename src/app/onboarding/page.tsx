import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { getOrgForUser } from "@/server/stores/org";
import { Questionnaire } from "@/components/questionnaire";
import { getI18n } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.onboarding.meta };
}

export const maxDuration = 60;

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getOrgForUser(user.userId)) redirect("/dashboard");
  return <Questionnaire />;
}
