import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { getOrgForUser } from "@/server/stores/org";
import { Questionnaire } from "@/components/questionnaire";

export const metadata = { title: "Set up your business" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getOrgForUser(user.userId)) redirect("/dashboard");
  return <Questionnaire />;
}
