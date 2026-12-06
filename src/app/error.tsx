"use client";
import { useI18n } from "@/i18n/client";
import { Button, Card } from "@/components/ui";

/** Catches errors on every page outside the signed-in shell (which has its own), so no page ends blank. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <main className="p-6">
      <Card className="mx-auto max-w-xl py-12 text-center">
        <h1 className="text-3xl font-semibold">{t.app.error.title}</h1>
        <p className="mt-3 text-muted">{t.app.error.body}</p>
        {error.digest && <p className="mt-2 font-mono text-sm text-muted">{t.app.error.code} <bdi>{error.digest}</bdi></p>}
        <Button className="mt-6" onClick={reset}>{t.app.error.retry}</Button>
      </Card>
    </main>
  );
}
