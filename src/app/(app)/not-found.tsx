import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return <EmptyState title="Not found" body="This page doesn't exist, or it belongs to another business." action={<ButtonLink href="/dashboard">Back to dashboard</ButtonLink>} />;
}
