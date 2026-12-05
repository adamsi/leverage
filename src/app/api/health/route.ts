import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db()`select 1`;
    return Response.json({ ok: true, db: "ok", commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" });
  } catch (err) {
    console.error("[health] db check failed:", (err as Error).message);
    return Response.json({ ok: false, db: "unreachable" }, { status: 503 });
  }
}
