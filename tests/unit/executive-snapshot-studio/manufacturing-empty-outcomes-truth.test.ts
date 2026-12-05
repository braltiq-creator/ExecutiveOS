import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isLiveExecutiveIntelligence } from "@/executive-snapshot-studio/launch/live-intelligence";
import { deriveBriefingFromPortfolio } from "@/lib/outcomes/derive";
import type { OutcomePortfolio } from "@/lib/outcomes/types";

/** Mirrors post-fix manufacturing bridge output when insights yield no outcomes. */
function emptyManufacturingPortfolio(): OutcomePortfolio {
  return {
    overallScore: 0,
    statusLabel:
      "Manufacturing forecast has no ranked outcomes yet — not live Command Centre intelligence.",
    refreshedAt: "2026-12-05T00:00:00.000Z",
    executiveName: "Executive",
    outcomes: [],
    decisions: [],
    intent: {
      id: "intent-mfg-empty",
      title: "Establish manufacturing priorities",
      narrative: "No ranked outcomes yet",
      priority: "high",
      horizon: "This quarter",
      reviewDate: "2026-12-05",
      reviewCadence: "Weekly",
      focusOutcomeIds: [],
      watchingOutcomeIds: [],
      nonFocusOutcomeIds: [],
      constraints: [],
      successSignals: [],
      status: "active",
      history: [],
    },
    intentHistory: [],
  };
}

describe("manufacturing-with-empty-outcomes truth boundary", () => {
  it("bridge encodes zero score and non-live status for empty outcome books", () => {
    const source = readFileSync(
      resolve(
        process.cwd(),
        "src/executive-snapshot-studio/intelligence/manufacturing-portfolio-bridge.ts",
      ),
      "utf8",
    );
    expect(source).toContain("outcomes.length === 0");
    expect(source).toMatch(/overallScore\s*=\s*\n?\s*outcomes\.length === 0\s*\n?\s*\? 0/);
    expect(source).toMatch(/no ranked outcomes/i);
  });

  it("is not activatable as live intelligence even with manufacturingAnalysis present", () => {
    const portfolio = emptyManufacturingPortfolio();
    expect(
      isLiveExecutiveIntelligence({
        portfolio,
        manufacturingAnalysis: { id: "mfg-empty", insights: [] },
      }),
    ).toBe(false);
  });

  it("briefing derive stays explicit empty with zero confidence", () => {
    const briefing = deriveBriefingFromPortfolio(emptyManufacturingPortfolio());
    expect(briefing.summary.headline).toMatch(/Strategic priorities/i);
    expect(briefing.summary.recommendation.confidence).toBe(0);
    expect(briefing.summary.outcomeId).toBe("");
    expect(briefing.leadJudgement.primaryOutcomeId).toBe("");
  });

  it("live gate source no longer treats manufacturingAnalysis alone as live", () => {
    const source = readFileSync(
      resolve(
        process.cwd(),
        "src/executive-snapshot-studio/launch/live-intelligence.ts",
      ),
      "utf8",
    );
    expect(source).toContain("outcomes.length > 0");
    expect(source).not.toMatch(
      /if \(input\.manufacturingAnalysis\) \{\s*return true;/,
    );
  });
});
