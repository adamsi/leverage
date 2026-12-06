"use server";
import { revalidatePath } from "next/cache";
import { requireContext } from "../auth";
import { runAnalysis } from "../services/analysis";
import { syncSimulated } from "../services/sources";
import { overLimit } from "../stores/analysis";
import { FORBIDDEN, TOO_MANY, fail, ok, type ActionResult } from "./result";

export async function runAnalysisAction(): Promise<ActionResult<{ findings: number }>> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (await overLimit(org.id)) return TOO_MANY;
  const res = await runAnalysis(org);
  revalidatePath("/", "layout");
  return res.ok ? ok({ findings: res.findings }) : fail("analysis_failed", "The analysis failed. Please try again.");
}

export async function resyncDemoAction(): Promise<ActionResult<{ findings: number }>> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (await overLimit(org.id)) return TOO_MANY;
  const sync = await syncSimulated(org);
  if (!sync.ok) {
    revalidatePath("/", "layout");
    return fail("sync_failed", sync.error ?? "Sync failed");
  }
  if (org.dataMode !== "simulated") {
    revalidatePath("/", "layout");
    return ok({ findings: 0 });
  }
  return runAnalysisAction();
}
