/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { OutcomeProvider } from "@/components/providers/OutcomeProvider";
import { deriveLeadJudgement } from "@/lib/briefing/lead-judgement";
import {
  deriveBriefingFromPortfolio,
  pickLeadOutcome,
} from "@/lib/outcomes/derive";
import type { OutcomePortfolio } from "@/lib/outcomes/types";

/** Mirrors studio handoff empty portfolio (server/actions.ts). */
const emptyStudioPortfolio: OutcomePortfolio = {
  overallScore: 50,
  statusLabel:
    "Strategic priorities have not yet been established. Judgement is ranked by materiality from this snapshot.",
  refreshedAt: new Date().toISOString(),
  executiveName: "Executive",
  outcomes: [],
  decisions: [],
  intent: {
    id: "intent-snapshot-pending",
    title: "Establish strategic priorities",
    narrative:
      "Strategic priorities have not yet been established. Judgement is ranked by materiality, evidence, confidence and potential business impact.",
    priority: "high",
    horizon: "This quarter",
    reviewDate: new Date().toISOString().slice(0, 10),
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

describe("D1 — empty portfolio briefing harden", () => {
  it("pickLeadOutcome returns null when outcomes is empty", () => {
    expect(pickLeadOutcome(emptyStudioPortfolio)).toBeNull();
  });

  it("deriveBriefingFromPortfolio does not throw on empty outcomes", () => {
    const briefing = deriveBriefingFromPortfolio(emptyStudioPortfolio);
    expect(briefing.summary.outcomeId).toBe("");
    expect(briefing.summary.headline).toMatch(/Strategic priorities/i);
    expect(briefing.leadJudgement.primaryOutcomeId).toBe("");
  });

  it("deriveLeadJudgement does not throw on empty outcomes", () => {
    const judgement = deriveLeadJudgement(emptyStudioPortfolio);
    expect(judgement.whatRequiresAttention).toMatch(/priorities/i);
    expect(judgement.focusAreas.length).toBeGreaterThan(0);
  });
});

describe("D1 — OutcomeProvider empty portfolio mount", () => {
  it("mounts without throwing lead.name when portfolio outcomes are empty", () => {
    expect(() =>
      render(
        <OutcomeProvider portfolio={emptyStudioPortfolio}>
          <div data-testid="child">ok</div>
        </OutcomeProvider>,
      ),
    ).not.toThrow();
  });
});
