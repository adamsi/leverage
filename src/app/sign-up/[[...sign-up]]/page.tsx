import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Create your account" };

export default function Page() {
  return (
    <AuthShell title="Find the profit hiding in your business.">
      <SignUp fallbackRedirectUrl="/onboarding" signInUrl="/sign-in" />
    </AuthShell>
  );
}
