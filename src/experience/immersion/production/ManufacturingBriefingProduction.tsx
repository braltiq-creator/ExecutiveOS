"use client";

import { useMemo } from "react";
import type { ActiveExecutiveSnapshotContext } from "@/executive-snapshot-studio/launch";
import { ConnectedInstrumentsNav } from "@/experience/immersion/ConnectedInstrumentsNav";
import { ExecutiveBriefingImmersion } from "@/experience/immersion/briefing/ExecutiveBriefingImmersion";
import { projectManufacturingExecutiveBriefing } from "@/experience/immersion/briefing/projectManufacturingBriefing";
import { projectManufacturingDecisionIntelligence } from "@/experience/immersion/decision/projectManufacturingDecisionIntelligence";
import { findPriorityManufacturingDecision } from "@/experience/immersion/phase2/phase2PreviewPortfolio";
import { usePortfolioStore } from "@/store/portfolio-store";

type Props = {
  activeSnapshot: ActiveExecutiveSnapshotContext;
};

/**
 * Production Executive Briefing cockpit for manufacturing snapshots.
 * Mounted on /today — uses live analysis + Decision Engine portfolio, not /dev preview.
 */
export function ManufacturingBriefingProduction({ activeSnapshot }: Props) {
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

  const briefingModel = useMemo(() => {
    if (!analysis || !decisionModel) return null;
    const decisionHref = decisionModel.decisionId
      ? `/decisions?from=executive_briefing&select=${encodeURIComponent(decisionModel.decisionId)}`
      : "/decisions?from=executive_briefing";
    return projectManufacturingExecutiveBriefing(analysis, {
      liveDecision,
      decisionHref,
    });
  }, [analysis, decisionModel, liveDecision]);

  if (!analysis || !briefingModel) {
    return null;
  }

  return (
    <div
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 pb-10"
      data-production-briefing="true"
      data-experience-module="manufacturing_forecasting"
      data-demonstration={analysis.demonstrationData ? "true" : "false"}
      aria-label="Executive Briefing"
    >
      <header className="space-y-2">
        <p className="text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[var(--eos-blue,#356b9b)]">
          Executive Briefing
        </p>
        <h1 className="font-display text-[clamp(1.35rem,2vw,1.85rem)] font-semibold tracking-tight text-[var(--eos-text,#23364b)]">
          {activeSnapshot.organisationName
            ? `${activeSnapshot.organisationName} · manufacturing intelligence`
            : "Manufacturing intelligence"}
        </h1>
        <p className="max-w-3xl text-[0.88rem] leading-relaxed text-[var(--eos-text-secondary,#586b80)]">
          Visual briefing from the active Executive Snapshot — derived judgements,
          charts and geography.{" "}
          {analysis.demonstrationData ? (
            <strong className="font-medium text-[var(--eos-amber,#c08a3e)]">
              Demonstration fixture — not live customer intelligence.
            </strong>
          ) : (
            <span>
              Evidence projected from the organisation manufacturing snapshot.
            </span>
          )}
        </p>
      </header>

      <ConnectedInstrumentsNav active="today" mapHref="/today#briefing-map" />

      <ExecutiveBriefingImmersion model={briefingModel} />
    </div>
  );
}
