import { requireAdmin } from "@/server/auth";
import { AdminRail } from "@/components/admin-rail";

export const metadata = { title: "Admin", robots: { index: false } };

/** Internal tool: English and left-to-right whatever the site language is. Every page under it is admin-only. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();
  return (
    <div dir="ltr" lang="en" className="relative flex min-h-screen flex-col lg:flex-row">
      <AdminRail email={email} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}
