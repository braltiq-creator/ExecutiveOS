/**
 * Production Truth Boundary — live Command Centre intelligence.
 *
 * Empty non-manufacturing portfolios are studio/preview state only.
 * They must not be activated as live Home/Decision intelligence.
 */

import type { OutcomePortfolio } from "@/lib/outcomes/types";

export type LiveIntelligenceInput = {
  portfolio: OutcomePortfolio;
  /** Manufacturing analysis enables the immersive briefing path without outcomes. */
  manufacturingAnalysis?: unknown | null;
};

/**
 * True when a snapshot context is safe to treat as live executive intelligence.
 * Manufacturing with analysis may proceed even when outcomes are still empty.
 * Non-manufacturing requires at least one ranked outcome.
 */
export function isLiveExecutiveIntelligence(
  input: LiveIntelligenceInput,
): boolean {
  if (input.manufacturingAnalysis) {
    return true;
  }
  return Array.isArray(input.portfolio?.outcomes) && input.portfolio.outcomes.length > 0;
}
