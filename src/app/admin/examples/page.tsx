import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { EXAMPLES, exampleCategories } from "@/integrations/examples";
import { AdminHeader, Tag } from "@/components/admin";
import { Card } from "@/components/ui";

export default async function AdminExamplesPage() {
  await requireAdmin();
  return (
    <>
      <AdminHeader title="Example businesses" line="Three made-up businesses with ready files, for demos, support and testing imports." />
      <div className="grid gap-6 lg:grid-cols-3">
        {EXAMPLES.map((ex) => (
          <Card key={ex.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Tag tone="brand">{ex.profile.replace(/_/g, " ")}</Tag>
              <Tag>{ex.currency}</Tag>
              <Tag>{exampleCategories(ex).length} files</Tag>
            </div>
            <h2 className="text-2xl font-semibold">{ex.name}</h2>
            <p className="flex-1 text-muted">{ex.description}</p>
            <Link href={`/admin/examples/${ex.id}`} className="font-semibold text-brand hover:underline">Check and download →</Link>
          </Card>
        ))}
      </div>
    </>
  );
}
