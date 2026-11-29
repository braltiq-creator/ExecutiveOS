"use client";

import { IntelligenceProvenanceBadge } from "@/experience/immersion/IntelligenceProvenanceBadge";
import type { DemonstrationCommercialSummary } from "@/experience/demonstration/types";
import type { DemonstrationScenarioDefinition } from "@/experience/demonstration/types";
import type { ManufacturingAnalysis } from "@/executive-snapshot-studio/intelligence/manufacturing-analysis";
import type { OutcomePortfolio } from "@/lib/outcomes/types";
import { cn } from "@/lib/utils/cn";

type InsightsProps = {
  analysis: ManufacturingAnalysis;
  scenario: DemonstrationScenarioDefinition;
};

export function DemonstrationInsightsPanel({ analysis, scenario }: InsightsProps) {
  return (
    <section
      className="space-y-4"
      data-demonstration-panel="insights"
      aria-label="Demonstration insights"
    >
      <header className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
            Insights
          </p>
          <IntelligenceProvenanceBadge provenance="derived" />
          <span className="text-[0.62rem] uppercase tracking-[0.06em] text-[#c4785a]">
            Demonstration fixture
          </span>
        </div>
        <h2 className="mt-2 text-[1.25rem] font-semibold tracking-tight">
          {scenario.label} — derived signals
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-[var(--eos-text-secondary,#586b80)]">
          Insights are produced by the existing manufacturing intelligence engine
          from the active Apex scenario dataset.
        </p>
      </header>
      <ul className="grid gap-3 md:grid-cols-2">
        {analysis.insights.map((insight) => (
          <li
            key={insight.id}
            className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.58rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                {insight.category.replace(/_/g, " ")}
              </span>
              <span
                className={cn(
                  "text-[0.58rem] uppercase tracking-[0.06em]",
                  insight.posture === "act"
                    ? "text-[#c08a3e]"
                    : "text-[var(--eos-blue,#356b9b)]",
                )}
              >
                {insight.posture}
              </span>
            </div>
            <p className="mt-2 text-[0.95rem] font-semibold leading-snug">
              {insight.title}
            </p>
            <p className="mt-1 text-[0.78rem] text-[var(--eos-text-secondary,#586b80)]">
              {insight.detail}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

type ActionsProps = {
  portfolio: OutcomePortfolio;
  scenario: DemonstrationScenarioDefinition;
  onOpenDecision: () => void;
};

export function DemonstrationActionsPanel({
  portfolio,
  scenario,
  onOpenDecision,
}: ActionsProps) {
  const actions = portfolio.outcomes.flatMap((o) =>
    (o.pendingActions ?? []).map((a) => ({
      ...a,
      outcomeName: o.name,
    })),
  );
  const recorded = portfolio.decisions.filter((d) => d.executiveRecording);

  return (
    <section
      className="space-y-4"
      data-demonstration-panel="actions"
      aria-label="Demonstration actions"
    >
      <header className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-5">
        <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
          Actions & outcomes
        </p>
        <h2 className="mt-2 text-[1.25rem] font-semibold tracking-tight">
          Follow-up from recorded decisions
        </h2>
        <p className="mt-2 text-sm text-[var(--eos-text-secondary,#586b80)]">
          Scenario: {scenario.label}. Recordings stay in the demonstration UI
          cache for this session and reset with the demonstration.
        </p>
        <button
          type="button"
          onClick={onOpenDecision}
          className="mt-4 inline-flex rounded-md border border-[#c4a35a]/70 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[#c4a35a]"
        >
          Open Decision Intelligence →
        </button>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-white p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
            Recorded decisions
          </p>
          {recorded.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--eos-text-secondary,#586b80)]">
              No executive decision recorded yet in this scenario.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {recorded.map((d) => (
                <li
                  key={d.id}
                  className="rounded-lg border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-inset,#eaf0f6)] px-3 py-2 text-sm"
                >
                  <p className="font-medium">{d.question}</p>
                  <p className="mt-1 text-[0.75rem] text-[var(--eos-text-secondary,#586b80)]">
                    {d.selectedAlternativeLabel ?? "Recorded"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-white p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
            Pending actions
          </p>
          {actions.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--eos-text-secondary,#586b80)]">
              No follow-up actions linked yet. Record a decision to create the
              next step.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {actions.map((a) => (
                <li
                  key={a.id}
                  className="rounded-lg border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-inset,#eaf0f6)] px-3 py-2 text-sm"
                >
                  <p className="font-medium">{a.actionLabel}</p>
                  <p className="mt-1 text-[0.75rem] text-[var(--eos-text-secondary,#586b80)]">
                    {a.outcomeName} · {a.status}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

type ReportsProps = {
  analysis: ManufacturingAnalysis;
  commercial: DemonstrationCommercialSummary;
  scenario: DemonstrationScenarioDefinition;
};

export function DemonstrationReportsPanel({
  analysis,
  commercial,
  scenario,
}: ReportsProps) {
  const latest = analysis.nationalSeries[analysis.nationalSeries.length - 1];

  return (
    <section
      className="space-y-4"
      data-demonstration-panel="reports"
      aria-label="Demonstration reports"
    >
      <header className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
            Reports
          </p>
          <span className="text-[0.62rem] uppercase tracking-[0.06em] text-[#c4785a]">
            Demonstration fixture
          </span>
        </div>
        <h2 className="mt-2 text-[1.25rem] font-semibold tracking-tight">
          Apex scenario snapshot — {scenario.label}
        </h2>
        <p className="mt-2 text-sm text-[var(--eos-text-secondary,#586b80)]">
          Summary figures derived from the active synthetic dataset. Not audited
          financial statements.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Records",
            value: String(analysis.recordCount),
          },
          {
            label: "Latest actual",
            value: latest ? String(latest.actual) : "—",
          },
          {
            label: "Latest forecast",
            value: latest ? String(latest.forecast) : "—",
          },
          {
            label: "Variance",
            value:
              latest?.variancePct != null ? `${latest.variancePct}%` : "—",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-white p-4"
          >
            <p className="text-[0.62rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
              {kpi.label}
            </p>
            <p className="mt-2 text-[1.35rem] font-semibold tracking-tight">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-white p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
            Capacity pressure
          </p>
          <ul className="mt-3 space-y-2">
            {analysis.capacity.map((c) => (
              <li
                key={c.factory}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span>{c.factory}</span>
                <span
                  className={cn(
                    "font-semibold",
                    c.loadPct != null && c.loadPct > 100
                      ? "text-[#c08a3e]"
                      : "text-[var(--eos-text,#23364b)]",
                  )}
                >
                  {c.loadPct != null ? `${c.loadPct}%` : "—"}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-white p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
            Synthetic commercial overlay
          </p>
          <p className="mt-2 text-[0.72rem] text-[#c4785a]">
            {commercial.disclosure}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex justify-between gap-3">
              <span>Avg unit contribution</span>
              <span className="font-semibold">
                {commercial.averageUnitContribution != null
                  ? `$${commercial.averageUnitContribution.toLocaleString()}`
                  : "—"}
              </span>
            </li>
            <li className="flex justify-between gap-3">
              <span>Avg input cost index</span>
              <span className="font-semibold">
                {commercial.averageInputCostIndex ?? "—"}
              </span>
            </li>
            <li className="flex justify-between gap-3">
              <span>Max supplier lead days</span>
              <span className="font-semibold">
                {commercial.maxSupplierLeadDays ?? "—"}
              </span>
            </li>
            <li className="flex justify-between gap-3">
              <span>Critical supplier</span>
              <span className="font-semibold">
                {commercial.criticalSupplier ?? "—"}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
