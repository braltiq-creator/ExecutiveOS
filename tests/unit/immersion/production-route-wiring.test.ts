import { describe, expect, it } from "vitest";
import { analyseManufacturingSnapshot } from "@/executive-snapshot-studio/intelligence/manufacturing-analysis";
import { portfolioFromManufacturingAnalysis } from "@/executive-snapshot-studio/intelligence/manufacturing-portfolio-bridge";
import {
  projectManufacturingDecisionIntelligence,
  projectManufacturingExecutiveBriefing,
} from "@/experience/immersion";
import { findPriorityManufacturingDecision } from "@/experience/immersion/phase2/phase2PreviewPortfolio";
import type { UdgCanonicalRecord } from "@/data-gateway";

const FIXTURE = [
  {
    recordId: "wire-1",
    rowIndex: 1,
    fields: {
      period: "2026-06",
      region: "QLD",
      dealer: "Northside Motors",
      model: "Model H",
      factory: "Plant 2",
      forecastQuantity: 100,
      actualQuantity: 140,
      productionCapacity: 420,
      forecastVersion: "FY26-Q1-DEMO",
    },
  },
  {
    recordId: "wire-2",
    rowIndex: 2,
    fields: {
      period: "2026-06",
      region: "NSW",
      dealer: "Harbour Autos",
      model: "Model H",
      factory: "Plant 2",
      forecastQuantity: 90,
      actualQuantity: 120,
      productionCapacity: 420,
      forecastVersion: "FY26-Q1-DEMO",
    },
  },
] as UdgCanonicalRecord[];

describe("production route immersion wiring", () => {
  it("projects briefing with production /decisions href (not /dev preview)", () => {
    const analysis = analyseManufacturingSnapshot(FIXTURE);
    const portfolio = portfolioFromManufacturingAnalysis(analysis, "Executive");
    const decisionModel = projectManufacturingDecisionIntelligence(analysis);
    const live = findPriorityManufacturingDecision(
      portfolio,
      decisionModel.decisionId,
    );
    const decisionHref = decisionModel.decisionId
      ? `/decisions?from=executive_briefing&select=${encodeURIComponent(decisionModel.decisionId)}`
      : "/decisions?from=executive_briefing";

    const briefing = projectManufacturingExecutiveBriefing(analysis, {
      liveDecision: live,
      decisionHref,
    });

    expect(briefing.priorityDecision?.href).toContain("/decisions");
    expect(briefing.priorityDecision?.href).not.toContain("/dev/");
    expect(analysis.demonstrationData).toBe(true);
    expect(briefing.demonstrationData).toBe(true);
  });

  it("decision intelligence model exposes recordable decision id from analysis", () => {
    const analysis = analyseManufacturingSnapshot(FIXTURE);
    const decisionModel = projectManufacturingDecisionIntelligence(analysis);
    expect(decisionModel.decisionId).toBeTruthy();
    expect(decisionModel.map.markers.length + decisionModel.map.regions.length).toBeGreaterThan(0);
  });
});
