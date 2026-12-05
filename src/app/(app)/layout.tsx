import Link from "next/link";
import { requireContext } from "@/server/auth";
import { Nav } from "@/components/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { org } = await requireContext();
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Nav orgName={org.name} />
      <div className="min-w-0 flex-1">
        {org.dataMode === "simulated" && (
          <div role="status" className="border-b border-violet/20 bg-violet/[0.06] px-4 py-2.5 text-center text-[0.95rem] text-violet sm:px-8">
            <strong className="font-semibold">Demo data.</strong> You&apos;re looking at a simulated business, not your real numbers.{" "}
            <Link href="/data-sources" className="font-semibold underline underline-offset-2">Add your data →</Link>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
