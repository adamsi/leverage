import { SignIn } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth-shell";
import { getI18n } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.onboarding.auth.signInMeta };
}

export default async function Page() {
  const { t } = await getI18n();
  return (
    <AuthShell title={t.onboarding.auth.signInTitle}>
      <SignIn fallbackRedirectUrl="/dashboard" signUpUrl="/sign-up" />
    </AuthShell>
  );
}
