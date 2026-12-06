import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { EXAMPLES, exampleCategories } from "@/integrations/examples";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Tag } from "@/components/admin";
import { Card } from "@/components/ui";

export default async function AdminExamplesPage() {
  await requireAdmin();
  const { t } = await getI18n();
  const x = t.admin.examples;
  return (
    <>
      <AdminHeader title={t.admin.nav.examples} line={x.line} />
      <div className="grid gap-6 lg:grid-cols-3">
        {EXAMPLES.map((ex) => (
          <Card key={ex.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Tag tone="brand">{t.common.profile[ex.profile]}</Tag>
              <Tag>{ex.currency}</Tag>
              <Tag>{x.filesCount(exampleCategories(ex).length)}</Tag>
            </div>
            <h2 className="text-2xl font-semibold">{ex.name}</h2>
            <p className="flex-1 text-muted">{x.description[ex.id]}</p>
            <Link href={`/admin/examples/${ex.id}`} className="font-semibold text-brand hover:underline">{x.open}</Link>
          </Card>
        ))}
      </div>
    </>
  );
}
