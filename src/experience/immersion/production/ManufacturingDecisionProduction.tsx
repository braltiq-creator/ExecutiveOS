"use client";

import { useMemo } from "react";
import type { ActiveExecutiveSnapshotContext } from "@/executive-snapshot-studio/launch";
import { ConnectedInstrumentsNav } from "@/experience/immersion/ConnectedInstrumentsNav";
import { DecisionIntelligenceImmersion } from "@/experience/immersion/decision/DecisionIntelligenceImmersion";
import { projectManufacturingDecisionIntelligence } from "@/experience/immersion/decision/projectManufacturingDecisionIntelligence";
import { findPriorityManufacturingDecision } from "@/experience/immersion/phase2/phase2PreviewPortfolio";
import { usePortfolioStore } from "@/store/portfolio-store";

type Props = {
  activeSnapshot: ActiveExecutiveSnapshotContext;
};

/**
 * Production Decision Intelligence cockpit for manufacturing snapshots.
 * Mounted on /decisions — records through the existing portfolio → pilot path.
 */
export function ManufacturingDecisionProduction({ activeSnapshot }: Props) {
  const analysis = activeSnapshot.manufacturingAnalysis;
  const portfolio = usePortfolioStore((s) => s.portfolio);

  const decisionModel = useMemo(
    () => (analysis ? projectManufacturingDecisionIntelligence(analysis) : null),
    [analysis],
  );

  const liveDecision = useMemo(
    () =>
      decisionModel
        ? findPriorityManufacturingDecision(
            portfolio,
            decisionModel.decisionId,
          )
        : null,
    [portfolio, decisionModel],
  );

  if (!analysis || !decisionModel) {
    return null;
  }

  return (
    <div
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 pb-10"
      data-production-decision-intelligence="true"
      data-experience-module="manufacturing_forecasting"
      data-demonstration={analysis.demonstrationData ? "true" : "false"}
      aria-label="Decision Intelligence"
    >
      <header className="space-y-2">
        <p className="text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[var(--eos-blue,#356b9b)]">
          Decision Intelligence
        </p>
        <h1 className="font-display text-[clamp(1.35rem,2vw,1.85rem)] font-semibold tracking-tight text-[var(--eos-text,#23364b)]">
          Executive judgement · evidence · options
        </h1>
        <p className="max-w-3xl text-[0.88rem] leading-relaxed text-[var(--eos-text-secondary,#586b80)]">
          Inspect evidence, confidence, options, assumptions and risks, then
          record through the existing Decision Engine persistence pathway when an
          organisation snapshot is active.{" "}
          {analysis.demonstrationData ? (
            <strong className="font-medium text-[var(--eos-amber,#c08a3e)]">
              Demonstration fixture — not live customer intelligence.
            </strong>
          ) : null}
        </p>
      </header>

      <ConnectedInstrumentsNav
        active="decisions"
        mapHref="/today#briefing-map"
      />

      <DecisionIntelligenceImmersion
        model={decisionModel}
        liveDecision={liveDecision}
        briefingHref="/today"
        mapExploreBaseHref="/today#briefing-map"
      />
    </div>
  );
}
