import { getI18n } from "@/i18n/server";
import { Skeleton } from "@/components/ui";

export default async function Loading() {
  const { t } = await getI18n();
  return (
    <div aria-busy="true" aria-label={t.app.loading}>
      <Skeleton className="mb-3 h-12 w-72" />
      <Skeleton className="mb-8 h-6 w-96 max-w-full" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-32" />)}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
