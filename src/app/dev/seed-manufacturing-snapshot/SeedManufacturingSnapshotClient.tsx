"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { analyseManufacturingSnapshot } from "@/executive-snapshot-studio/intelligence/manufacturing-analysis";
import { portfolioFromManufacturingAnalysis } from "@/executive-snapshot-studio/intelligence/manufacturing-portfolio-bridge";
import { activateExecutiveSnapshotContext } from "@/executive-snapshot-studio/launch";
import type { UdgCanonicalRecord } from "@/data-gateway";
import type { StudioReadiness } from "@/executive-snapshot-studio/types";
import { DEMO_MANUFACTURING_RECORDS } from "@/app/dev/phase2-preview/demo-records";

function minimalReadiness(): StudioReadiness {
  return {
    dataQuality: 70,
    coverage: 70,
    freshness: 70,
    confidence: 70,
    relationshipIntegrity: 70,
    evidenceCoverage: 70,
    commercialDatasetReadiness: 0,
    executiveReadiness: 70,
    judgementReadiness: {
      forecastOpportunityEvidence: "constrained",
      activityBasedJudgement: "constrained",
      concentrationJudgement: "constrained",
      narrative: ["Demonstration fixture — not live customer intelligence"],
    },
    recommendations: [],
    scoredAt: new Date().toISOString(),
  };
}

function SeedInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const records =
        DEMO_MANUFACTURING_RECORDS as unknown as UdgCanonicalRecord[];
      const analysis = analyseManufacturingSnapshot(records);
      const portfolio = portfolioFromManufacturingAnalysis(
        analysis,
        "Executive",
      );
      activateExecutiveSnapshotContext({
        studioId: "studio_rc_visual_manufacturing",
        snapshotId: "snapshot_rc_visual_manufacturing",
        organisationId: "org_rc_visual_demo",
        organisationName: "Demonstration Manufacturing",
        profileId: "manufacturing",
        profileLabel: "Manufacturing Forecast Intelligence",
        sourceKind: "csv",
        filename: "demo-manufacturing-forecast.csv",
        recordCount: records.length,
        confidenceOverall: analysis.confidenceSlices[0]?.score ?? 70,
        readiness: minimalReadiness(),
        portfolio,
        manufacturingAnalysis: analysis,
        councilSeats: ["CEO", "CFO", "COO", "CRO", "CSO"],
        advisorNames: [
          "Demand Planning Advisor",
          "Production Planning Advisor",
          "Inventory Advisor",
        ],
      });

      const next = searchParams.get("next");
      const target =
        next === "decisions"
          ? "/decisions"
          : next === "knowledge"
            ? "/knowledge"
            : "/today";
      router.replace(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Seed failed");
    }
  }, [router, searchParams]);

  return (
    <div className="mx-auto max-w-lg p-8 text-[var(--eos-text-secondary,#586b80)]">
      <p className="text-[0.7rem] uppercase tracking-[0.12em] text-[var(--eos-blue,#356b9b)]">
        Development seed · demonstration fixture
      </p>
      <p className="mt-2">
        {error
          ? `Unable to seed manufacturing snapshot: ${error}`
          : "Activating manufacturing demonstration snapshot…"}
      </p>
    </div>
  );
}

/**
 * Seeds sessionStorage with a manufacturing demonstration Executive Snapshot,
 * hydrates the Decision Engine portfolio, then routes into /today or /decisions.
 */
export function SeedManufacturingSnapshotClient() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-[var(--eos-text-secondary,#586b80)]">
          Preparing seed…
        </div>
      }
    >
      <SeedInner />
    </Suspense>
  );
}
