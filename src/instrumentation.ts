import type { Instrumentation } from "next";

/** One JSON line per uncaught server error, so the digest shown to the user can be found in the logs. */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const e = err as Error & { digest?: string };
  console.error(JSON.stringify({ event: "request_error", path: request.path, method: request.method, route: context.routePath, digest: e.digest, error: e.message }));
};
