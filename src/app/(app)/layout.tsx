import Link from "next/link";
import { requireContext } from "@/server/auth";
import { getI18n } from "@/i18n/server";
import { Nav } from "@/components/nav";
import { ChatPanel } from "@/components/chat-panel";
import { chatAvailable } from "@/server/services/chat";

// Server Actions on these pages run the analysis (AI text can take up to 15 s).
export const maxDuration = 60;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ org, role, isAdmin }, { t }] = await Promise.all([requireContext(), getI18n()]);
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <a href="#main" className="sr-only z-50 rounded-full bg-ink px-5 py-2.5 font-semibold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{t.app.skipToContent}</a>
      <Nav orgName={org.name} role={role} isAdmin={isAdmin} />
      <div className="min-w-0 flex-1">
        {org.dataMode === "simulated" && (
          <div role="status" className="no-print border-b border-violet/20 bg-violet/[0.06] px-4 py-2.5 text-center text-[0.95rem] text-violet sm:px-8">
            <strong className="font-semibold">{t.app.demoBanner.title}</strong> {t.app.demoBanner.body}{" "}
            <Link href="/data-sources" className="font-semibold underline underline-offset-2">{t.app.demoBanner.cta} {t.app.arrow}</Link>
          </div>
        )}
        <main id="main" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
      {chatAvailable(org) && <ChatPanel canAct={role !== "viewer"} />}
    </div>
  );
}
