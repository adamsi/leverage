import type { Finding, Msg } from "@/domain/types";

export type AnalyzerOutcome =
  | { status: "finding"; finding: Finding }
  | { status: "no_issue" | "not_applicable"; reason: Msg };
