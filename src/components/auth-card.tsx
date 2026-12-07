"use client";
import { useAuth } from "@clerk/nextjs";

/**
 * Holds the place of Clerk's sign-in / sign-up card: a quiet loader while Clerk starts, and
 * again after signing in, while the next page loads (Clerk hides its card at both moments).
 */
export function AuthCard({ label, children }: { label: string; children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  return (
    <>
      {(!isLoaded || isSignedIn) && (
        <div role="status" className="flex h-[26rem] w-full max-w-[25rem] flex-col items-center justify-center gap-4 rounded-[var(--radius-card)] border border-line bg-card shadow-soft">
          <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-brand/20 border-t-brand" aria-hidden />
          <p className="text-muted">{label}</p>
        </div>
      )}
      {children}
    </>
  );
}
