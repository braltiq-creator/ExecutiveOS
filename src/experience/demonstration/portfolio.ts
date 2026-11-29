import type { ManufacturingAnalysis } from "@/executive-snapshot-studio/intelligence/manufacturing-analysis";
import { portfolioFromManufacturingAnalysis } from "@/executive-snapshot-studio/intelligence/manufacturing-portfolio-bridge";
import {
  APEX_DEMO_INTENT_ID,
  APEX_DEMO_SNAPSHOT_PREFIX,
} from "@/experience/demonstration/organisation";
import type { DemonstrationScenarioId } from "@/experience/demonstration/types";
import type { OutcomePortfolio } from "@/lib/outcomes/types";
import { mockPortfolioRepository } from "@/services/portfolio/mock-repository";

export function apexDemoSnapshotId(scenarioId: DemonstrationScenarioId): string {
  return `${APEX_DEMO_SNAPSHOT_PREFIX}-${scenarioId}`;
}

export function isApexDemonstrationPortfolio(
  portfolio: OutcomePortfolio | null | undefined,
): boolean {
  return portfolio?.intent?.id === APEX_DEMO_INTENT_ID;
}

const SCENARIO_STORAGE_KEY = "eos.apex-demo.active-scenario";

export function readStoredScenarioId(): DemonstrationScenarioId | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SCENARIO_STORAGE_KEY);
    if (
      raw === "demand_surge" ||
      raw === "supply_disruption" ||
      raw === "margin_compression" ||
      raw === "regional_opportunity" ||
      raw === "capital_allocation"
    ) {
      return raw;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function writeStoredScenarioId(id: DemonstrationScenarioId): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SCENARIO_STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

/**
 * Seed / refresh Apex demonstration portfolio.
 * Uses UI-cache only (no organisation activation) — never customer durable SoT.
 * Force reseed on scenario change or explicit reset.
 */
export function resolveApexDemonstrationPortfolio(
  analysis: ManufacturingAnalysis,
  scenarioId: DemonstrationScenarioId,
  options?: { forceReseed?: boolean },
): OutcomePortfolio {
  const cached = mockPortfolioRepository.load();
  if (
    !options?.forceReseed &&
    isApexDemonstrationPortfolio(cached) &&
    cached.intent?.narrative?.includes(`scenario:${scenarioId}`)
  ) {
    const paper = cached.decisions.find((d) => d.id.startsWith("decision-demand"));
    if (paper?.executiveRecording || paper?.selectedAlternativeId) {
      return cached;
    }
  }

  const portfolio = portfolioFromManufacturingAnalysis(analysis, "Executive");
  portfolio.intent = {
    ...portfolio.intent,
    id: APEX_DEMO_INTENT_ID,
    title: "Apex Industrial Group — demonstration",
    narrative: `Synthetic demonstration portfolio · scenario:${scenarioId} · not customer intelligence`,
  };
  return portfolio;
}

/** Clear UI cache when resetting the demonstration (session-local only). */
export function clearApexDemonstrationCache(): void {
  const cached = mockPortfolioRepository.load();
  if (isApexDemonstrationPortfolio(cached)) {
    mockPortfolioRepository.reset();
  }
}
