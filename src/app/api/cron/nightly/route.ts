import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { runNightlyStep } from "@/server/services/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function same(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Called by Vercel Cron once a night with `Authorization: Bearer CRON_SECRET`. Does one step of
 * the nightly work, then calls itself for the next one, so no request comes near the 60 second limit.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret || !same(given, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const hop = Number(url.searchParams.get("n")) || 0;
  const { ran, more } = await runNightlyStep();
  if (more && hop < 200) {
    url.searchParams.set("n", String(hop + 1));
    // Only start the next request: it runs to its end on its own, so there is no need to wait for its answer.
    after(() => fetch(url, { headers: { authorization: given }, cache: "no-store", signal: AbortSignal.timeout(2000) }).catch(() => {}));
  }
  return Response.json({ ok: true, ran, more });
}
