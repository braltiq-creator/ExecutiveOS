"use client";

import { cn } from "@/lib/utils/cn";

type ForecastPoint = {
  period: string;
  forecast: number;
  actual: number;
  variancePct?: number | null;
};

type CapacityRow = {
  id: string;
  factory: string;
  loadPct: number | null;
  capacity: number | null;
  demand: number | null;
};

/** Demand vs forecast — SVG area/line from evidenced national series. */
export function ForecastTrendChart({
  series,
  sourceLabel,
  className,
}: {
  series: ForecastPoint[];
  sourceLabel?: string;
  className?: string;
}) {
  if (series.length === 0) {
    return (
      <p className={cn("text-sm text-[var(--eos-text-muted)]", className)}>
        Forecast series not established in this evidence set.
      </p>
    );
  }

  const w = 640;
  const h = 180;
  const pad = { t: 16, r: 12, b: 28, l: 40 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const max = Math.max(
    1,
    ...series.flatMap((p) => [p.forecast, p.actual]),
  );
  const x = (i: number) =>
    pad.l + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;

  const forecastPath = series
    .map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.forecast).toFixed(1)}`)
    .join(" ");
  const actualPath = series
    .map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.actual).toFixed(1)}`)
    .join(" ");
  const areaPath = `${forecastPath} L ${x(series.length - 1).toFixed(1)} ${y(0).toFixed(1)} L ${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`;

  return (
    <figure className={cn("w-full", className)} data-chart="forecast-trend">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
            Demand versus forecast
          </p>
          <h3 className="mt-0.5 text-[0.95rem] font-semibold tracking-tight text-[var(--eos-text)]">
            National actual vs forecast
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[0.68rem] text-[var(--eos-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-[var(--eos-blue,#356b9b)]" /> Forecast
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-[var(--eos-cyan,#4b9cd3)]" /> Actual
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="mt-3 w-full"
        role="img"
        aria-label="National forecast versus actual over recent periods"
      >
        <path d={areaPath} fill="rgba(53,107,155,0.08)" />
        <path
          d={forecastPath}
          fill="none"
          stroke="#356b9b"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d={actualPath}
          fill="none"
          stroke="#4b9cd3"
          strokeWidth={2.25}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {series.map((p, i) => (
          <g key={p.period}>
            <circle cx={x(i)} cy={y(p.actual)} r={3.2} fill="#4b9cd3" />
            <text
              x={x(i)}
              y={h - 8}
              textAnchor="middle"
              className="fill-[var(--eos-text-muted,#8291a3)]"
              fontSize={10}
            >
              {p.period.slice(2)}
            </text>
          </g>
        ))}
      </svg>
      {sourceLabel ? (
        <figcaption className="mt-1 text-[0.65rem] text-[var(--eos-text-muted)]">
          {sourceLabel}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Plant utilisation — horizontal bars from evidenced capacity rows. */
export function CapacityPressureChart({
  rows,
  sourceLabel,
  className,
}: {
  rows: CapacityRow[];
  sourceLabel?: string;
  className?: string;
}) {
  if (rows.length === 0) {
    return (
      <p className={cn("text-sm text-[var(--eos-text-muted)]", className)}>
        Capacity pressure not established in this evidence set.
      </p>
    );
  }

  const maxLoad = Math.max(100, ...rows.map((r) => r.loadPct ?? 0));

  return (
    <figure className={cn("w-full", className)} data-chart="capacity-pressure">
      <div>
        <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
          Capacity and operational pressure
        </p>
        <h3 className="mt-0.5 text-[0.95rem] font-semibold tracking-tight text-[var(--eos-text)]">
          Plant load versus capacity
        </h3>
      </div>
      <ul className="mt-4 space-y-3">
        {rows.map((r) => {
          const pct = r.loadPct ?? 0;
          const width = Math.min(100, (pct / maxLoad) * 100);
          const tone =
            pct >= 100 ? "attention" : pct >= 85 ? "watching" : "ok";
          return (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[0.8rem] font-medium text-[var(--eos-text)]">
                  {r.factory}
                </span>
                <span
                  className={cn(
                    "text-[0.8rem] font-semibold tabular-nums",
                    tone === "attention"
                      ? "text-[#c08a3e]"
                      : tone === "watching"
                        ? "text-[var(--eos-blue,#356b9b)]"
                        : "text-[var(--eos-text-secondary)]",
                  )}
                >
                  {r.loadPct == null ? "n/a" : `${r.loadPct}%`}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--eos-surface-tertiary,#dfe8f1)]">
                <div
                  className={cn(
                    "h-full rounded-full",
                    tone === "attention"
                      ? "bg-[#c08a3e]"
                      : tone === "watching"
                        ? "bg-[var(--eos-blue,#356b9b)]"
                        : "bg-[var(--eos-cyan,#4b9cd3)]",
                  )}
                  style={{ width: `${width}%` }}
                />
              </div>
              {r.capacity != null && r.demand != null ? (
                <p className="mt-1 text-[0.65rem] text-[var(--eos-text-muted)]">
                  Capacity {r.capacity} · demand {r.demand}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {sourceLabel ? (
        <figcaption className="mt-3 text-[0.65rem] text-[var(--eos-text-muted)]">
          {sourceLabel}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Compact confidence meter for decision instruments. */
export function ConfidenceMeter({
  label,
  score,
  status,
  accent = "#356b9b",
  className,
}: {
  label: string;
  score: number | null;
  status: string;
  accent?: string;
  className?: string;
}) {
  const pct = score ?? 0;
  return (
    <div className={cn("", className)} data-chart="confidence-meter">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[0.6rem] uppercase tracking-[0.08em]" style={{ color: accent }}>
          {label}
        </p>
        <p className="text-[0.85rem] font-semibold tabular-nums text-[var(--eos-text)]">
          {score == null ? "—" : `${score}%`}
          <span className="ml-1.5 text-[0.65rem] font-medium text-[var(--eos-text-muted)]">
            {status}
          </span>
        </p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--eos-surface-tertiary,#dfe8f1)]">
        <div
          className="h-full rounded-full"
          style={{
            width: score == null ? "0%" : `${Math.min(100, pct)}%`,
            background: accent,
          }}
        />
      </div>
    </div>
  );
}
