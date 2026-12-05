"use client";
import { Button, Card } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto max-w-xl py-12 text-center">
      <h1 className="text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-muted">We couldn&apos;t load this page. Your data is safe. Try again in a moment.</p>
      {error.digest && <p className="mt-2 font-mono text-sm text-muted">Error code: {error.digest}</p>}
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </Card>
  );
}
