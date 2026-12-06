"use client";
import type { Level } from "@/domain/types";
import { useI18n } from "@/i18n/client";
import { Chip } from "./ui";

const LEVEL_TONE: Record<Level, string> = {
  low: "bg-good/10 text-good",
  medium: "bg-warn/10 text-warn",
  high: "bg-bad/10 text-bad",
};
const CONF_TONE: Record<Level, string> = {
  high: "bg-good/10 text-good",
  medium: "bg-warn/10 text-warn",
  low: "bg-bad/10 text-bad",
};

export function RiskChip({ level }: { level: Level }) {
  const { t } = useI18n();
  return <Chip className={LEVEL_TONE[level]}>{t.common.risk(t.common.level[level])}</Chip>;
}

export function ConfidenceChip({ level, score }: { level: Level; score?: number }) {
  const { t } = useI18n();
  return (
    <Chip className={CONF_TONE[level]}>
      {t.common.confidence(t.common.level[level])}
      {score != null && <span className="num opacity-70">· {score}</span>}
    </Chip>
  );
}

export function SimulatedBadge() {
  const { t } = useI18n();
  return <Chip className="border border-dashed border-violet/50 bg-violet/5 text-violet">{t.common.simulated}</Chip>;
}
