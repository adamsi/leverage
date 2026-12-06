"use client";
import { useI18n } from "@/i18n/client";
import { Button, Card } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <Card className="mx-auto max-w-xl py-12 text-center">
      <h1 className="text-3xl font-semibold">{t.app.error.title}</h1>
      <p className="mt-3 text-muted">{t.app.error.body}</p>
      {error.digest && <p className="mt-2 font-mono text-sm text-muted">{t.app.error.code} <bdi>{error.digest}</bdi></p>}
      <Button className="mt-6" onClick={reset}>{t.app.error.retry}</Button>
    </Card>
  );
}
