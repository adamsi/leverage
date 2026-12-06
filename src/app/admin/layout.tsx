import { requireAdmin } from "@/server/auth";
import { getI18n } from "@/i18n/server";
import { AdminRail } from "@/components/admin-rail";

export async function generateMetadata() {
  return { title: (await getI18n()).t.admin.title, robots: { index: false } };
}

/** Internal tool. Every page under it is admin-only and checks that itself. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <AdminRail email={email} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}
