"use client";

import { cn } from "@/lib/utils/cn";
import { APEX_INDUSTRIAL_GROUP } from "@/experience/demonstration/organisation";
import {
  DEMONSTRATION_SCENARIOS,
  getScenarioDefinition,
} from "@/experience/demonstration/scenarios";
import type { DemonstrationScenarioId } from "@/experience/demonstration/types";

type Props = {
  scenarioId: DemonstrationScenarioId;
  activeTab?: string;
  onReset: () => void;
  className?: string;
};

export function DemonstrationControls({
  scenarioId,
  activeTab = "briefing",
  onReset,
  className,
}: Props) {
  const active = getScenarioDefinition(scenarioId);

  return (
    <section
      className={cn(
        "rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-4 shadow-[var(--eos-shadow-1)]",
        className,
      )}
      data-demonstration-controls="true"
      aria-label="Demonstration controls"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[0.62rem] font-medium uppercase tracking-[0.12em] text-[var(--eos-blue,#356b9b)]">
            Demonstration environment
          </p>
          <h2 className="mt-1 text-[1.05rem] font-semibold tracking-tight text-[var(--eos-text,#23364b)]">
            {APEX_INDUSTRIAL_GROUP.tradingName}
          </h2>
          <p className="mt-1 max-w-2xl text-[0.78rem] leading-relaxed text-[var(--eos-text-secondary,#586b80)]">
            {APEX_INDUSTRIAL_GROUP.disclosure}
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="rounded-md border border-[var(--eos-panel-border,#d8e1ea)] px-3 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)] hover:border-[var(--eos-blue,#356b9b)]"
          data-demo-reset="true"
        >
          Reset demonstration
        </button>
      </div>

      <div className="mt-4">
        <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
          Active scenario
        </p>
        <p className="mt-1 text-[0.95rem] font-semibold text-[var(--eos-text,#23364b)]">
          {active.label}
        </p>
        <p className="mt-1 text-[0.8rem] text-[var(--eos-text-secondary,#586b80)]">
          {active.synopsis}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="list">
        {DEMONSTRATION_SCENARIOS.map((s) => {
          const selected = s.id === scenarioId;
          const href = `/dev/demonstration?scenario=${s.id}&tab=${activeTab}`;
          return (
            <a
              key={s.id}
              href={href}
              role="listitem"
              className={cn(
                "min-w-[7.5rem] rounded-md border px-3 py-2.5 text-left text-[0.78rem] transition-colors",
                selected
                  ? "border-[var(--eos-blue,#356b9b)] bg-[color-mix(in_srgb,var(--eos-blue,#356b9b)_8%,transparent)] text-[var(--eos-text,#23364b)]"
                  : "border-[var(--eos-panel-border,#d8e1ea)] text-[var(--eos-text-secondary,#586b80)] hover:border-[var(--eos-blue,#356b9b)]",
              )}
              data-demo-scenario={s.id}
              data-selected={selected ? "true" : "false"}
              aria-current={selected ? "true" : undefined}
            >
              <span className="block font-semibold">{s.shortLabel}</span>
              <span className="mt-0.5 block text-[0.68rem] opacity-80">
                {s.label}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
