import { getI18n } from "@/i18n/server";
import { ButtonLink, EmptyState } from "@/components/ui";

export default async function NotFound() {
  const { t } = await getI18n();
  return <EmptyState title={t.app.notFound.title} body={t.app.notFound.body} action={<ButtonLink href="/dashboard">{t.app.notFound.back}</ButtonLink>} />;
}
