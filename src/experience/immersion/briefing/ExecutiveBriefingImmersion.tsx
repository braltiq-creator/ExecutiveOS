"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { IntelligenceProvenanceBadge } from "@/experience/immersion/IntelligenceProvenanceBadge";
import { ManufacturingOperationsMapLazy } from "@/experience/immersion/ManufacturingOperationsMapLazy";
import { KnowledgeNetworkExplorerLazy } from "@/experience/immersion/KnowledgeNetworkExplorerLazy";
import type { ExecutiveBriefingImmersionModel } from "@/experience/immersion/briefing/projectManufacturingBriefing";

const TONE: Record<string, string> = {
  attention: "text-[#c08a3e]",
  watching: "text-[#356b9b]",
  improving: "text-[#2a8a7c]",
  intelligence: "text-[#4b9cd3]",
};

type Props = {
  model: ExecutiveBriefingImmersionModel;
  className?: string;
  /** When set, priority decision CTAs call this instead of navigating away. */
  onOpenDecision?: () => void;
};

/**
 * Stage 2 — immersive Executive Briefing attention environment.
 * Presentation composition over existing evidence projectors — no fabricated KPIs.
 */
export function ExecutiveBriefingImmersion({
  model,
  className,
  onOpenDecision,
}: Props) {
  const [timelineFocus, setTimelineFocus] = useState<string | null>(
    model.timeline[0]?.id ?? null,
  );
  const focusedEvent =
    model.timeline.find((e) => e.id === timelineFocus) ?? model.timeline[0];

  return (
    <div
      className={cn("space-y-6 text-[var(--eos-text,#23364b)]", className)}
      data-executive-briefing-immersion="true"
      data-demonstration={model.demonstrationData ? "true" : "false"}
    >
      {/* Attention field — first viewport */}
      <section
        className="relative overflow-hidden rounded-[14px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] shadow-[var(--eos-shadow-1)]"
        data-briefing-section="attention"
        aria-label="Organisation intelligence"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              "radial-gradient(ellipse at 12% 0%, rgba(53,107,155,0.08), transparent 45%), radial-gradient(ellipse at 88% 20%, rgba(75,156,211,0.07), transparent 40%), linear-gradient(180deg, #ffffff 0%, #f3f6fa 100%)",
          }}
          aria-hidden
        />
        <div className="relative grid gap-8 p-5 md:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.85fr)] md:p-7 lg:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[0.65rem] font-medium uppercase tracking-[0.14em] text-[var(--eos-blue,#356b9b)]">
                {model.kicker}
              </p>
              <IntelligenceProvenanceBadge provenance="derived" />
              {model.demonstrationData ? (
                <span className="text-[0.62rem] uppercase tracking-[0.06em] text-[#c4785a]">
                  Demonstration fixture
                </span>
              ) : null}
            </div>
            <p className="mt-3 text-[0.75rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
              {model.question}
            </p>
            <h2 className="mt-3 max-w-3xl text-[clamp(1.45rem,2.4vw,2.15rem)] font-semibold leading-[1.15] tracking-tight text-[var(--eos-text,#23364b)]">
              {model.leadJudgement}
            </h2>
            <p className="mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-[var(--eos-text-secondary,#586b80)]">
              {model.whyItMatters}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {model.priorityDecision ? (
                onOpenDecision ? (
                  <button
                    type="button"
                    onClick={onOpenDecision}
                    className="inline-flex items-center rounded-md border border-[#c4a35a]/70 px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[#c4a35a] transition-colors hover:bg-[#c4a35a]/10"
                  >
                    {model.priorityDecision.recorded
                      ? "Review recorded decision →"
                      : "Open Decision Intelligence →"}
                  </button>
                ) : (
                  <Link
                    href={model.priorityDecision.href}
                    className="inline-flex items-center rounded-md border border-[#c4a35a]/70 px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[#c4a35a] transition-colors hover:bg-[#c4a35a]/10"
                  >
                    Open decision →
                  </Link>
                )
              ) : null}
              <a
                href="#briefing-map"
                className="inline-flex items-center rounded-md border border-[var(--eos-panel-border,#d8e1ea)] px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)] hover:border-[var(--eos-blue,#356b9b)]"
              >
                Inspect geography
              </a>
              <a
                href="#briefing-knowledge"
                className="inline-flex items-center rounded-md border border-[var(--eos-panel-border,#d8e1ea)] px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)] hover:border-[var(--eos-blue,#356b9b)]"
              >
                Explore knowledge
              </a>
            </div>
          </div>

          <div className="relative">
            <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
              Strategic signals
            </p>
            <ul className="mt-3 space-y-2">
              {model.metrics.map((m) => (
                <li
                  key={m.id}
                  className="rounded-xl border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-inset,#eaf0f6)] px-3.5 py-3 backdrop-blur-sm"
                >
                  <p className="text-[0.62rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                    {m.label}
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-[1.05rem] font-semibold tracking-tight",
                      TONE[m.tone],
                    )}
                  >
                    {m.value}
                  </p>
                  {m.caption ? (
                    <p className="mt-1 text-[0.72rem] text-[var(--eos-text-muted,#8291a3)]">{m.caption}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Priority decision + signals — denser decision panel */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="rounded-[12px] border border-[color-mix(in_srgb,#c4a35a_28%,transparent)] bg-[var(--eos-panel-bg,#ffffff)] p-4"
          data-briefing-section="priority-decision"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[#c4a35a]">
              Priority decision
            </p>
            {model.priorityDecision ? (
              <div className="flex flex-wrap gap-1.5 text-[0.62rem] uppercase tracking-[0.06em]">
                <span
                  className={cn(
                    "rounded border px-1.5 py-0.5",
                    model.priorityDecision.recorded
                      ? "border-[var(--eos-cyan,#4b9cd3)]/45 text-[var(--eos-cyan,#4b9cd3)]"
                      : "border-[#c08a3e]/40 text-[#c08a3e]",
                  )}
                >
                  {model.priorityDecision.statusLabel}
                </span>
                <IntelligenceProvenanceBadge provenance="derived" />
              </div>
            ) : null}
          </div>
          {model.priorityDecision ? (
            <>
              <h3 className="mt-2 text-[1.05rem] font-semibold leading-snug tracking-tight">
                {model.priorityDecision.question}
              </h3>
              <p className="mt-1 text-[0.72rem] text-[var(--eos-text-secondary,#586b80)]">
                {model.priorityDecision.confidenceLabel}
              </p>
              {model.priorityDecision.selectedOptionLabel ? (
                <p className="mt-2 text-[0.8rem] text-[var(--eos-text-secondary,#586b80)]">
                  Selected: {model.priorityDecision.selectedOptionLabel}
                </p>
              ) : null}
              {model.recommendations.length > 0 &&
              !model.priorityDecision.recorded ? (
                <ul className="mt-3 grid gap-1.5 sm:grid-cols-1">
                  {model.recommendations.slice(0, 4).map((r) => (
                    <li
                      key={r}
                      className="rounded-md border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-inset,#eaf0f6)] px-2.5 py-1.5 text-[0.78rem] text-[var(--eos-text-secondary,#586b80)]"
                    >
                      {r}
                    </li>
                  ))}
                </ul>
              ) : null}
              {onOpenDecision ? (
                <button
                  type="button"
                  onClick={onOpenDecision}
                  className="mt-3 inline-flex text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[#c4a35a]"
                >
                  {model.priorityDecision.recorded
                    ? "Open recorded Decision Intelligence →"
                    : "Continue to Decision Intelligence →"}
                </button>
              ) : (
                <Link
                  href={model.priorityDecision.href}
                  className="mt-3 inline-flex text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[#c4a35a]"
                >
                  Continue to Decision Intelligence →
                </Link>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-[var(--eos-text-secondary,#586b80)]">
              No decision frame established from current evidence.
            </p>
          )}
        </section>

        <section
          className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-4"
          data-briefing-section="signals"
        >
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
            Emerging risks & opportunities
          </p>
          <ul className="mt-2.5 max-h-[16rem] space-y-2 overflow-y-auto pr-1">
            {model.signals.map((s) => (
              <li
                key={s.id}
                className="rounded-lg border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-inset,#eaf0f6)] px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "text-[0.58rem] uppercase tracking-[0.08em]",
                      s.kind === "risk"
                        ? "text-[#c4a35a]"
                        : s.kind === "opportunity"
                          ? "text-[var(--eos-cyan,#4b9cd3)]"
                          : "text-[var(--eos-blue,#356b9b)]",
                    )}
                  >
                    {s.kind}
                  </span>
                  <IntelligenceProvenanceBadge provenance={s.provenance} />
                </div>
                <p className="mt-1 text-[0.85rem] font-medium leading-snug">
                  {s.title}
                </p>
                <p className="mt-0.5 text-[0.7rem] text-[var(--eos-text-secondary,#586b80)]">{s.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Forecast — taller, labelled values */}
      <section
        className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-5"
        data-briefing-section="forecast"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
              Forecast intelligence
            </p>
            <h3 className="mt-1 text-[1.05rem] font-semibold tracking-tight">
              National forecast vs actual
            </h3>
          </div>
          <div className="flex items-center gap-3 text-[0.68rem]">
            <span className="inline-flex items-center gap-1.5 text-[var(--eos-text-secondary,#586b80)]">
              <span className="h-2 w-3 rounded-sm bg-[var(--eos-blue,#356b9b)]" /> Forecast
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--eos-cyan,#4b9cd3)]">
              <span className="h-2 w-3 rounded-sm bg-[var(--eos-cyan,#4b9cd3)]" /> Actual
            </span>
            <IntelligenceProvenanceBadge provenance="derived" />
          </div>
        </div>
        <div className="mt-5 flex h-44 items-end gap-2 md:gap-3">
          {model.forecast.map((p) => {
            const max = Math.max(
              1,
              ...model.forecast.flatMap((x) => [x.forecast, x.actual]),
            );
            const fH = Math.max(8, (p.forecast / max) * 100);
            const aH = Math.max(8, (p.actual / max) * 100);
            return (
              <div
                key={p.period}
                className="group flex flex-1 flex-col items-center justify-end gap-1.5"
              >
                <div className="flex min-h-[1.1rem] w-full justify-center gap-1 text-[0.58rem] tabular-nums text-[var(--eos-text-secondary,#586b80)] opacity-0 transition-opacity group-hover:opacity-100 md:opacity-100">
                  <span>{Math.round(p.forecast)}</span>
                  <span className="text-[var(--eos-cyan,#4b9cd3)]">{Math.round(p.actual)}</span>
                </div>
                <div className="flex h-32 w-full items-end justify-center gap-1">
                  <span
                    className="w-[40%] max-w-[1.35rem] rounded-t bg-[var(--eos-blue,#356b9b)]/80"
                    style={{ height: `${fH}%` }}
                  />
                  <span
                    className="w-[40%] max-w-[1.35rem] rounded-t bg-[var(--eos-cyan,#4b9cd3)]"
                    style={{ height: `${aH}%` }}
                  />
                </div>
                <span className="text-[0.62rem] font-medium text-[var(--eos-text-secondary,#586b80)]">
                  {p.period.slice(2)}
                </span>
                {p.variancePct != null ? (
                  <span
                    className={cn(
                      "text-[0.58rem] tabular-nums",
                      Math.abs(p.variancePct) >= 15
                        ? "text-[#c08a3e]"
                        : "text-[var(--eos-text-muted,#8291a3)]",
                    )}
                  >
                    {p.variancePct > 0 ? "+" : ""}
                    {p.variancePct}%
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[0.65rem] text-[var(--eos-text-muted,#8291a3)]">{model.sourceLabel}</p>
      </section>

      {/* Global map — integrated intelligence surface */}
      <section id="briefing-map" data-briefing-section="map">
        <ManufacturingOperationsMapLazy
          model={model.map}
          initialView="australia"
        />
      </section>

      {/* Timeline — inspectable */}
      <section
        className="rounded-[12px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-5"
        data-briefing-section="timeline"
      >
        <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-text-secondary,#586b80)]">
          Executive intelligence timeline
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.85fr)]">
          <ol className="space-y-0">
            {model.timeline.map((ev, idx) => {
              const active = ev.id === (timelineFocus ?? focusedEvent?.id);
              return (
                <li key={ev.id}>
                  <button
                    type="button"
                    className={cn(
                      "relative grid w-full grid-cols-[1.5rem_minmax(0,1fr)] gap-3 rounded-lg px-1 py-2 text-left transition-colors",
                      active ? "bg-[var(--eos-panel-inset,#eaf0f6)]" : "hover:bg-[var(--eos-panel-inset,#eaf0f6)]",
                    )}
                    onClick={() => setTimelineFocus(ev.id)}
                  >
                    <span className="relative flex justify-center">
                      <span
                        className={cn(
                          "mt-1.5 h-2.5 w-2.5 rounded-full",
                          active
                            ? "bg-[var(--eos-blue,#356b9b)]"
                            : "bg-[var(--eos-surface-tertiary,#dfe8f1)]",
                        )}
                      />
                      {idx < model.timeline.length - 1 ? (
                        <span className="absolute top-5 bottom-0 w-px bg-[var(--eos-panel-border,#d8e1ea)]" />
                      ) : null}
                    </span>
                    <span>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[0.88rem] font-medium">
                          {ev.label}
                        </span>
                        <IntelligenceProvenanceBadge provenance={ev.provenance} />
                      </span>
                      <span className="mt-1 block text-[0.75rem] text-[var(--eos-text-secondary,#586b80)]">
                        {ev.detail}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {focusedEvent ? (
            <aside className="rounded-xl border border-[var(--eos-blue,#356b9b)]/25 bg-[color-mix(in_srgb,var(--eos-blue,#356b9b)_8%,transparent)] p-4">
              <p className="text-[0.6rem] uppercase tracking-[0.08em] text-[var(--eos-blue,#356b9b)]">
                Inspect signal
              </p>
              <p className="mt-2 text-[0.95rem] font-semibold leading-snug">
                {focusedEvent.label}
              </p>
              <p className="mt-2 text-[0.8rem] leading-relaxed text-[var(--eos-text-secondary,#586b80)]">
                {focusedEvent.detail}
              </p>
              <p className="mt-3 text-[0.68rem] text-[var(--eos-text-muted,#8291a3)]">
                Derived from manufacturing evidence — not live AI generation.
              </p>
              <a
                href="#briefing-knowledge"
                className="mt-3 inline-flex text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-[var(--eos-blue,#356b9b)]"
              >
                Open related knowledge →
              </a>
            </aside>
          ) : null}
        </div>
      </section>

      {/* Knowledge — preselect org for inspectability */}
      <section id="briefing-knowledge" data-briefing-section="knowledge">
        <KnowledgeNetworkExplorerLazy
          model={model.network}
          initialSelectedId="org"
        />
      </section>
    </div>
  );
}
