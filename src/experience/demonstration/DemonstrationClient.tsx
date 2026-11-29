"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { analyseManufacturingSnapshot } from "@/executive-snapshot-studio/intelligence/manufacturing-analysis";
import type { UdgCanonicalRecord } from "@/data-gateway";
import {
  ManufacturingOperationsMapLazy,
  KnowledgeNetworkExplorerLazy,
  ExecutiveBriefingImmersion,
  DecisionIntelligenceImmersion,
  projectManufacturingEvidenceNetwork,
  projectManufacturingOperationsMap,
  projectManufacturingExecutiveBriefing,
  projectManufacturingDecisionIntelligence,
} from "@/experience/immersion";
import { buildApexBaseRecords } from "@/experience/demonstration/apexBaseRecords";
import { projectDemonstrationCommercial } from "@/experience/demonstration/commercialSummary";
import { DemonstrationControls } from "@/experience/demonstration/DemonstrationControls";
import {
  DemonstrationActionsPanel,
  DemonstrationInsightsPanel,
  DemonstrationReportsPanel,
} from "@/experience/demonstration/DemonstrationPanels";
import {
  APEX_INDUSTRIAL_GROUP,
} from "@/experience/demonstration/organisation";
import {
  applyDemonstrationScenario,
  getScenarioDefinition,
} from "@/experience/demonstration/scenarios";
import {
  apexDemoSnapshotId,
  clearApexDemonstrationCache,
  readStoredScenarioId,
  resolveApexDemonstrationPortfolio,
  writeStoredScenarioId,
} from "@/experience/demonstration/portfolio";
import type { DemonstrationScenarioId } from "@/experience/demonstration/types";
import { findPriorityManufacturingDecision } from "@/experience/immersion/phase2/phase2PreviewPortfolio";
import { usePortfolioStore } from "@/store/portfolio-store";
import { cn } from "@/lib/utils/cn";

type Tab =
  | "briefing"
  | "decisions"
  | "insights"
  | "actions"
  | "knowledge"
  | "map"
  | "reports";

const DEFAULT_SCENARIO: DemonstrationScenarioId = "demand_surge";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "briefing", label: "Executive briefing" },
  { id: "decisions", label: "Decision intelligence" },
  { id: "insights", label: "Insights" },
  { id: "actions", label: "Actions" },
  { id: "knowledge", label: "Knowledge" },
  { id: "map", label: "Geography" },
  { id: "reports", label: "Reports" },
];

function parseTab(raw: string | null): Tab {
  const match = TABS.find((t) => t.id === raw);
  return match?.id ?? "briefing";
}

function parseScenario(raw: string | null): DemonstrationScenarioId | null {
  if (
    raw === "demand_surge" ||
    raw === "supply_disruption" ||
    raw === "margin_compression" ||
    raw === "regional_opportunity" ||
    raw === "capital_allocation"
  ) {
    return raw;
  }
  return null;
}

/**
 * Customer-ready Apex demonstration environment.
 * Reuses manufacturing analysis + immersion projectors; scenario-local UI cache only.
 */
export function DemonstrationClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [scenarioId, setScenarioId] = useState<DemonstrationScenarioId>(
    () =>
      parseScenario(searchParams.get("scenario")) ??
      readStoredScenarioId() ??
      DEFAULT_SCENARIO,
  );
  const [tab, setTab] = useState<Tab>(() => parseTab(searchParams.get("tab")));

  const portfolio = usePortfolioStore((s) => s.portfolio);
  const loadExternalPortfolio = usePortfolioStore((s) => s.loadExternalPortfolio);
  const hydrated = usePortfolioStore((s) => s.hydrated);

  const syncUrl = useCallback(
    (next: { scenario?: DemonstrationScenarioId; tab?: Tab }) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.scenario) params.set("scenario", next.scenario);
      if (next.tab) params.set("tab", next.tab);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const baseRecords = useMemo(() => buildApexBaseRecords(), []);

  const scenarioRecords = useMemo(
    () => applyDemonstrationScenario(baseRecords, scenarioId),
    [baseRecords, scenarioId],
  );

  const analysis = useMemo(
    () =>
      analyseManufacturingSnapshot(
        scenarioRecords as unknown as UdgCanonicalRecord[],
      ),
    [scenarioRecords],
  );

  const commercial = useMemo(
    () => projectDemonstrationCommercial(scenarioRecords, scenarioId),
    [scenarioRecords, scenarioId],
  );

  const scenario = getScenarioDefinition(scenarioId);

  useEffect(() => {
    writeStoredScenarioId(scenarioId);
    const seed = resolveApexDemonstrationPortfolio(analysis, scenarioId);
    loadExternalPortfolio(seed, {
      snapshotId: apexDemoSnapshotId(scenarioId),
      // UI cache only — demonstration must not rely on customer org activation.
      persist: true,
    });
  }, [analysis, scenarioId, loadExternalPortfolio]);

  // Honour deep-links when the presenter changes ?scenario= in the address bar.
  useEffect(() => {
    const fromUrl = parseScenario(searchParams.get("scenario"));
    if (fromUrl && fromUrl !== scenarioId) {
      clearApexDemonstrationCache();
      setScenarioId(fromUrl);
    }
    const tabFromUrl = parseTab(searchParams.get("tab"));
    if (searchParams.get("tab") && tabFromUrl !== tab) {
      setTab(tabFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync from URL only
  }, [searchParams]);

  const resetDemonstration = useCallback(() => {
    clearApexDemonstrationCache();
    setScenarioId(DEFAULT_SCENARIO);
    setTab("briefing");
    syncUrl({ scenario: DEFAULT_SCENARIO, tab: "briefing" });
  }, [syncUrl]);

  const decisionModel = useMemo(
    () => projectManufacturingDecisionIntelligence(analysis),
    [analysis],
  );

  const liveDecision = useMemo(
    () =>
      findPriorityManufacturingDecision(portfolio, decisionModel.decisionId),
    [portfolio, decisionModel.decisionId],
  );

  const mapModel = useMemo(
    () => projectManufacturingOperationsMap(analysis),
    [analysis],
  );
  const networkModel = useMemo(
    () => projectManufacturingEvidenceNetwork(analysis),
    [analysis],
  );
  const briefingModel = useMemo(
    () =>
      projectManufacturingExecutiveBriefing(analysis, {
        liveDecision,
        decisionHref: "/dev/demonstration?tab=decisions",
      }),
    [analysis, liveDecision],
  );

  return (
    <div
      className="min-h-screen bg-[var(--eos-canvas,#f3f6fa)] px-4 py-6 text-[var(--eos-text,#23364b)] md:px-8"
      data-apex-demonstration="true"
      data-demo-scenario={scenarioId}
      data-demo-hydrated={hydrated ? "true" : "false"}
    >
      <header className="mx-auto mb-5 max-w-[1440px]">
        <p className="text-[0.7rem] uppercase tracking-[0.12em] text-[var(--eos-blue,#356b9b)]">
          ExecutiveOS demonstration · {APEX_INDUSTRIAL_GROUP.tradingName}
        </p>
        <h1 className="mt-1 font-display text-xl font-semibold tracking-tight md:text-2xl">
          Connected executive intelligence — synthetic industrial dataset
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--eos-text-secondary,#586b80)]">
          Briefing, Decision Intelligence, Insights, Actions, Knowledge,
          Geography and Reports share one scenario-driven evidence set.{" "}
          <strong className="font-medium text-[#c4785a]">
            Demonstration data only — not live customer intelligence.
          </strong>
        </p>
      </header>

      <div className="mx-auto mb-5 max-w-[1440px]">
        <DemonstrationControls
          scenarioId={scenarioId}
          activeTab={tab}
          onReset={resetDemonstration}
        />
      </div>

      <nav
        className="mx-auto mb-5 flex max-w-[1440px] flex-wrap gap-2"
        aria-label="Demonstration navigation"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm transition-colors",
              tab === t.id
                ? "border-[var(--eos-blue,#356b9b)] bg-[var(--eos-surface,#fff)] text-[var(--eos-text,#23364b)] shadow-[var(--eos-shadow-1)]"
                : "border-[var(--eos-border,#d8e1ea)] bg-transparent text-[var(--eos-text-secondary,#586b80)] hover:border-[var(--eos-blue,#356b9b)]",
            )}
            onClick={() => {
              setTab(t.id);
              syncUrl({ scenario: scenarioId, tab: t.id });
            }}
            data-demo-tab={t.id}
            aria-current={tab === t.id ? "page" : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="mx-auto max-w-[1440px]">
        {tab === "briefing" ? (
          <ExecutiveBriefingImmersion
            model={briefingModel}
            onOpenDecision={() => setTab("decisions")}
          />
        ) : null}
        {tab === "decisions" ? (
          <div className="space-y-4">
            <section className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-white p-4">
              <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
                Scenario framing
              </p>
              <h2 className="mt-1 text-[1.05rem] font-semibold leading-snug">
                {scenario.executiveQuestion}
              </h2>
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {scenario.dataEffects.map((effect) => (
                  <li
                    key={effect}
                    className="rounded-md border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-inset,#eaf0f6)] px-2.5 py-1.5 text-[0.75rem] text-[var(--eos-text-secondary,#586b80)]"
                  >
                    {effect}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[0.72rem] text-[#c4785a]">
                {commercial.disclosure}
              </p>
            </section>
            <DecisionIntelligenceImmersion
              model={decisionModel}
              liveDecision={liveDecision}
              briefingHref="/dev/demonstration?tab=briefing"
            />
          </div>
        ) : null}
        {tab === "insights" ? (
          <DemonstrationInsightsPanel analysis={analysis} scenario={scenario} />
        ) : null}
        {tab === "actions" ? (
          <DemonstrationActionsPanel
            portfolio={portfolio}
            scenario={scenario}
            onOpenDecision={() => setTab("decisions")}
          />
        ) : null}
        {tab === "knowledge" ? (
          <KnowledgeNetworkExplorerLazy model={networkModel} initialSelectedId="org" />
        ) : null}
        {tab === "map" ? (
          <ManufacturingOperationsMapLazy
            model={mapModel}
            initialView="australia"
          />
        ) : null}
        {tab === "reports" ? (
          <DemonstrationReportsPanel
            analysis={analysis}
            commercial={commercial}
            scenario={scenario}
          />
        ) : null}
      </main>
    </div>
  );
}
