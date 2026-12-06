import { requireContext } from "@/server/auth";
import { exportOrgData } from "@/server/stores/org";

/** Everything stored for the signed-in user's business, as one JSON file. */
export async function GET() {
  const { org } = await requireContext();
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), business: org, ...(await exportOrgData(org.id)) }, null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="leverage-data.json"', "Cache-Control": "no-store" },
  });
}
