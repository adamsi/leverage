import { SignIn } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Sign in" };

export default function Page() {
  return (
    <AuthShell title="Welcome back. Your numbers are waiting.">
      <SignIn fallbackRedirectUrl="/dashboard" signUpUrl="/sign-up" />
    </AuthShell>
  );
}
