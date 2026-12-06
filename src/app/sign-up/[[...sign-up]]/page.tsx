import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth-shell";
import { getI18n } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.onboarding.auth.signUpMeta };
}

export default async function Page() {
  const { t } = await getI18n();
  return (
    <AuthShell title={t.onboarding.auth.signUpTitle}>
      <SignUp fallbackRedirectUrl="/onboarding" signInUrl="/sign-in" />
    </AuthShell>
  );
}
