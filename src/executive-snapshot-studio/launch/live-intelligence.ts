/**
 * Production Truth Boundary — live Command Centre intelligence.
 *
 * Empty portfolios (including manufacturing-with-empty-outcomes) are
 * studio/preview state only. They must not be activated as live Home /
 * Decision intelligence, and must not present healthy Outcome Health scores.
 */

import type { OutcomePortfolio } from "@/lib/outcomes/types";

export type LiveIntelligenceInput = {
  portfolio: OutcomePortfolio;
  /**
   * Manufacturing analysis may accompany a live book, but presence alone is
   * not enough — ranked outcomes are required for live activation.
   */
  manufacturingAnalysis?: unknown | null;
};

/**
 * True when a snapshot context is safe to treat as live executive intelligence.
 * Requires at least one ranked outcome. Manufacturing analysis without outcomes
 * stays preview-only so empty books cannot look populated or healthy.
 */
export function isLiveExecutiveIntelligence(
  input: LiveIntelligenceInput,
): boolean {
  return (
    Array.isArray(input.portfolio?.outcomes) &&
    input.portfolio.outcomes.length > 0
  );
}
