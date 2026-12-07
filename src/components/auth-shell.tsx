import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { AuthCard } from "./auth-card";
import { Logo } from "./brand";
import { LanguageSwitch } from "./language-switch";

/** Split layout for sign-in / sign-up: brand panel + Clerk form. */
export async function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = await getI18n();
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[#060d22] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -start-24 -top-24 h-96 w-96 rounded-full bg-brand-bright/40 blur-3xl" />
        <div className="absolute -bottom-32 end-0 h-[28rem] w-[28rem] rounded-full bg-violet/40 blur-3xl" />
        <Link href="/join" className="relative">
          <Logo light className="h-9 w-auto" />
        </Link>
        <div className="relative max-w-md">
          <h1 className="text-5xl font-semibold leading-tight">{title}</h1>
          <p className="mt-5 text-lg text-white/75">{t.onboarding.auth.pitch}</p>
        </div>
        <p className="relative text-sm text-white/50">© Leverage</p>
      </section>
      <section className="relative flex flex-col items-center justify-center gap-8 px-4 py-12">
        <LanguageSwitch className="absolute end-4 top-4" />
        <Link href="/join" className="lg:hidden">
          <Logo className="h-9 w-auto" />
        </Link>
        <AuthCard label={t.onboarding.auth.loading}>{children}</AuthCard>
      </section>
    </main>
  );
}
