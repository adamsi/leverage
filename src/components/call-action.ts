import { unstable_isUnrecognizedActionError } from "next/navigation";
import type { ActionResult } from "@/server/actions/result";

/** Waits before the second and third attempt. */
const WAITS_MS = [1000, 3000];

/**
 * Calls a server action so it can never throw into the page. A dropped connection is retried
 * twice, then reported as a normal failed result ("network"); any other surprise is reported
 * as "unexpected". Answers from the server, good or bad, are never retried.
 */
export async function callAction<T>(action: () => Promise<ActionResult<T>>, onRetry?: () => void): Promise<ActionResult<T>> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await action();
      if (res) return res;
      return { ok: false, error: { code: "unexpected", message: "Something went wrong. Please try again." } };
    } catch (err) {
      // The page was opened before a new version went live; only a reload can call the new server.
      if (unstable_isUnrecognizedActionError(err)) return { ok: false, error: { code: "stale_page", message: "The app was updated. Reload the page and try again." } };
      const offline = err instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false);
      if (!offline) {
        console.error(err);
        return { ok: false, error: { code: "unexpected", message: "Something went wrong. Please try again." } };
      }
      if (attempt >= WAITS_MS.length) return { ok: false, error: { code: "network", message: "Connection problem. Check your internet and try again." } };
      onRetry?.();
      await new Promise((r) => setTimeout(r, WAITS_MS[attempt]));
    }
  }
}
