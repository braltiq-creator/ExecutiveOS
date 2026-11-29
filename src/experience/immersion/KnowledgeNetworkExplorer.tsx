"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ForceGraph2D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from "react-force-graph-2d";
import { cn } from "@/lib/utils/cn";
import { IntelligenceProvenanceBadge } from "@/experience/immersion/IntelligenceProvenanceBadge";
import type {
  ImmersionNetworkLink,
  ImmersionNetworkModel,
  ImmersionNetworkNode,
} from "@/experience/immersion/types";

const GROUP_STYLE: Record<
  string,
  { fill: string; ring: string; rank: number; label: string }
> = {
  Organisation: {
    fill: "#356b9b",
    ring: "rgba(53,107,155,0.28)",
    rank: 0,
    label: "Organisation",
  },
  Factory: {
    fill: "#c08a3e",
    ring: "rgba(192,138,62,0.28)",
    rank: 1,
    label: "Factory",
  },
  Region: {
    fill: "#2a8a7c",
    ring: "rgba(42,138,124,0.28)",
    rank: 2,
    label: "Region",
  },
  MachineModel: {
    fill: "#4b9cd3",
    ring: "rgba(75,156,211,0.28)",
    rank: 3,
    label: "Model",
  },
  Dealer: {
    fill: "#6b5b95",
    ring: "rgba(107,91,149,0.28)",
    rank: 4,
    label: "Dealer",
  },
  Decision: {
    fill: "#6b5b95",
    ring: "rgba(107,91,149,0.28)",
    rank: 2,
    label: "Decision",
  },
  Risk: {
    fill: "#c04545",
    ring: "rgba(192,69,69,0.28)",
    rank: 2,
    label: "Risk",
  },
  Opportunity: {
    fill: "#2a8a7c",
    ring: "rgba(42,138,124,0.28)",
    rank: 2,
    label: "Opportunity",
  },
  default: {
    fill: "#8291a3",
    ring: "rgba(130,145,163,0.28)",
    rank: 5,
    label: "Entity",
  },
};

const RELATION_LEGEND = [
  { id: "CONTAINS", meaning: "Organisation owns / includes entity" },
  { id: "DEMANDS", meaning: "Region × model co-occurrence in demand" },
  { id: "PLANNED_AT", meaning: "Factory co-occurs with region" },
  { id: "LOCATED_IN", meaning: "Dealer co-occurs with region" },
];

type Props = {
  model: ImmersionNetworkModel;
  className?: string;
  /** Optional controlled selection for review screenshots. */
  initialSelectedId?: string | null;
};

type GraphNode = NodeObject & ImmersionNetworkNode;
type GraphLink = LinkObject<GraphNode> & ImmersionNetworkLink;

function linkEndId(end: string | GraphNode | undefined): string {
  if (!end) return "";
  if (typeof end === "string") return end;
  return String(end.id ?? "");
}

function nodeRadius(node: GraphNode): number {
  return Math.max(5, Math.sqrt(node.val ?? 4) * 3.8);
}

export function KnowledgeNetworkExplorer({
  model,
  className,
  initialSelectedId = null,
}: Props) {
  const graphRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(
    undefined,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 900, h: 620 });

  const data = useMemo(() => {
    const byGroup = new Map<string, ImmersionNetworkNode[]>();
    for (const n of model.nodes) {
      const list = byGroup.get(n.group) ?? [];
      list.push(n);
      byGroup.set(n.group, list);
    }
    // Elliptical concentric seed — fill the wide canvas, not a tight cluster.
    const rxStep = Math.max(95, size.w * 0.11);
    const ryStep = Math.max(70, size.h * 0.11);
    const nodes = model.nodes.map((n) => {
      const style = GROUP_STYLE[n.group] ?? GROUP_STYLE.default;
      const peers = byGroup.get(n.group) ?? [n];
      const idx = peers.findIndex((p) => p.id === n.id);
      const rx = 36 + style.rank * rxStep;
      const ry = 28 + style.rank * ryStep;
      const stagger = peers.length > 1 ? (idx / peers.length) * Math.PI * 2 : 0;
      const angle = stagger - Math.PI / 2 + style.rank * 0.22;
      return {
        ...n,
        x: Math.cos(angle) * rx,
        y: Math.sin(angle) * ry,
        fx: style.rank === 0 ? 0 : undefined,
        fy: style.rank === 0 ? 0 : undefined,
      };
    });
    return {
      nodes,
      links: model.links.map((l) => ({ ...l })),
    };
  }, [model.nodes, model.links, size.w, size.h]);

  const neighborIds = useMemo(() => {
    const focus = selectedId ?? hoveredId;
    if (!focus) return new Set<string>();
    const set = new Set<string>([focus]);
    for (const l of model.links) {
      const s = linkEndId(l.source as string);
      const t = linkEndId(l.target as string);
      if (s === focus) set.add(t);
      if (t === focus) set.add(s);
    }
    return set;
  }, [model.links, selectedId, hoveredId]);

  const selected = model.nodes.find((n) => n.id === selectedId) ?? null;
  const selectedLinks = model.links.filter((l) => {
    const s = linkEndId(l.source as string);
    const t = linkEndId(l.target as string);
    return s === selectedId || t === selectedId;
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      setSize({
        w: Math.max(480, Math.floor(rect.width)),
        h: Math.max(520, Math.floor(rect.height)),
      });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;
    const span = Math.min(size.w, size.h);
    const charge = fg.d3Force("charge") as unknown as {
      strength?: (n: number) => unknown;
    } | undefined;
    charge?.strength?.(-Math.max(420, span * 0.85));
    const link = fg.d3Force("link") as unknown as {
      distance?: (n: number | ((l: unknown) => number)) => unknown;
      strength?: (n: number) => unknown;
    } | undefined;
    link?.distance?.((l: unknown) => {
      const linkObj = l as GraphLink;
      const s = linkObj.source as GraphNode;
      const t = linkObj.target as GraphNode;
      const sr = GROUP_STYLE[s?.group ?? ""]?.rank ?? 3;
      const tr = GROUP_STYLE[t?.group ?? ""]?.rank ?? 3;
      return 70 + Math.abs(sr - tr) * Math.max(48, span * 0.08);
    });
    link?.strength?.(0.28);
    const center = fg.d3Force("center") as unknown as {
      strength?: (n: number) => unknown;
    } | undefined;
    center?.strength?.(0.02);
  }, [data, size.w, size.h]);

  const paintNode = useCallback(
    (node: GraphNode, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const style = GROUP_STYLE[node.group] ?? GROUP_STYLE.default;
      const r = nodeRadius(node);
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const isSelected = node.id === selectedId;
      const isHovered = node.id === hoveredId;
      const focusActive = Boolean(selectedId || hoveredId);
      const inFocus = !focusActive || neighborIds.has(String(node.id));
      const alpha = inFocus ? 1 : 0.18;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Soft depth halo for hierarchy
      ctx.beginPath();
      ctx.arc(x, y, r + (isSelected || isHovered ? 7 : 4), 0, Math.PI * 2);
      ctx.fillStyle = style.ring;
      ctx.fill();

      // Core
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      grad.addColorStop(0, "#f2f5fa");
      grad.addColorStop(0.18, style.fill);
      grad.addColorStop(1, style.fill);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = "#23364b";
        ctx.lineWidth = 2.2 / globalScale;
        ctx.stroke();
      } else if (isHovered) {
        ctx.strokeStyle = "rgba(53,107,155,0.75)";
        ctx.lineWidth = 1.4 / globalScale;
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(35,54,75,0.35)";
        ctx.lineWidth = 1 / globalScale;
        ctx.stroke();
      }

      // Labels: always org/factory/region; dealers/models only when focused neighbourhood.
      const showLabel =
        isSelected ||
        isHovered ||
        (focusActive && neighborIds.has(String(node.id))) ||
        node.group === "Organisation" ||
        node.group === "Factory" ||
        node.group === "Region";

      if (showLabel && globalScale > 0.45) {
        const fontSize = Math.max(10, 11.5 / Math.min(globalScale, 1.35));
        ctx.font = `500 ${fontSize}px "IBM Plex Sans", "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        const label = node.label;
        const padX = 5;
        const padY = 2;
        const tw = ctx.measureText(label).width;
        const lx = x - tw / 2 - padX;
        const ly = y + r + 4;
        ctx.fillStyle = "rgba(255,255,255,0.94)";
        ctx.strokeStyle = "rgba(216,225,234,0.95)";
        ctx.lineWidth = 1;
        roundRect(ctx, lx, ly, tw + padX * 2, fontSize + padY * 2, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = inFocus ? "#23364b" : "#8291a3";
        ctx.fillText(label, x, ly + padY);
      }

      ctx.restore();
    },
    [hoveredId, neighborIds, selectedId],
  );

  const paintLink = useCallback(
    (link: GraphLink, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const s = link.source as GraphNode;
      const t = link.target as GraphNode;
      if (s?.x == null || t?.x == null || s.y == null || t.y == null) return;
      const sId = String(s.id);
      const tId = String(t.id);
      const focusActive = Boolean(selectedId || hoveredId);
      const connected =
        !focusActive ||
        (neighborIds.has(sId) && neighborIds.has(tId));
      const hot =
        selectedId != null &&
        (sId === selectedId || tId === selectedId);

      const mx = (s.x + t.x) / 2;
      const my = (s.y + t.y) / 2;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const len = Math.hypot(dx, dy) || 1;
      const curvature = Math.min(28, len * 0.12);
      const cx = mx - (dy / len) * curvature;
      const cy = my + (dx / len) * curvature;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(cx, cy, t.x, t.y);
      ctx.strokeStyle = hot
        ? "rgba(53,107,155,0.9)"
        : connected
          ? "rgba(53,107,155,0.35)"
          : "rgba(53,107,155,0.1)";
      ctx.lineWidth = (hot ? 2.1 : 1.15) / globalScale;
      ctx.stroke();
      ctx.restore();
    },
    [hoveredId, neighborIds, selectedId],
  );

  if (model.emptyReason || model.nodes.length === 0) {
    return (
      <section
        className={cn(
          "rounded-[10px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)] p-6",
          className,
        )}
        data-knowledge-network="empty"
      >
        <IntelligenceProvenanceBadge provenance="insufficient" />
        <p className="mt-3 text-[1.05rem] font-semibold">{model.title}</p>
        <p className="mt-2 text-sm text-[var(--eos-text-secondary,#586b80)]">
          {model.emptyReason ??
            "No verified knowledge graph entities for this organisation yet."}
        </p>
      </section>
    );
  }

  return (
    <section
      className={cn(
        "overflow-hidden rounded-[10px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)]",
        className,
      )}
      data-knowledge-network="true"
      aria-label={model.title}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--eos-panel-border,#d8e1ea)] px-4 py-3">
        <div>
          <p className="text-[0.68rem] font-medium uppercase tracking-[0.1em] text-[var(--eos-blue,#356b9b)]">
            Explore network
          </p>
          <h3 className="mt-1 text-[1.05rem] font-semibold tracking-tight">
            {model.title}
          </h3>
          <p className="mt-1 text-[0.75rem] text-[var(--eos-text-secondary,#586b80)]">{model.sourceLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <IntelligenceProvenanceBadge provenance="derived" />
          {model.demonstrationData ? (
            <span
              className="inline-flex items-center rounded-[4px] border border-[color-mix(in_srgb,#c4785a_50%,transparent)] px-1.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-[0.06em] text-[#c4785a]"
              data-demo-disclosure="true"
            >
              Demonstration fixture · not live customer intelligence
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div
          ref={containerRef}
          className="relative h-[min(72vh,680px)] min-h-[520px] bg-[var(--eos-canvas,#f3f6fa)]"
          data-knowledge-network-canvas="true"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                "radial-gradient(ellipse at 50% 40%, rgba(53,107,155,0.06), transparent 55%), linear-gradient(rgba(53,107,155,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(53,107,155,0.05) 1px, transparent 1px)",
              backgroundSize: "auto, 48px 48px, 48px 48px",
            }}
            aria-hidden
          />
          <ForceGraph2D
            ref={graphRef}
            width={size.w}
            height={size.h}
            graphData={data}
            nodeId="id"
            nodeCanvasObject={paintNode}
            nodeCanvasObjectMode={() => "replace"}
            nodePointerAreaPaint={(node, color, ctx) => {
              const r = nodeRadius(node as GraphNode) + 4;
              ctx.beginPath();
              ctx.arc(node.x ?? 0, node.y ?? 0, r, 0, Math.PI * 2);
              ctx.fillStyle = color;
              ctx.fill();
            }}
            linkCanvasObject={paintLink}
            linkCanvasObjectMode={() => "replace"}
            backgroundColor="rgba(0,0,0,0)"
            onNodeClick={(node) => setSelectedId(String(node.id))}
            onNodeHover={(node) =>
              setHoveredId(node ? String(node.id) : null)
            }
            onBackgroundClick={() => {
              setSelectedId(null);
              setHoveredId(null);
            }}
            cooldownTicks={120}
            warmupTicks={40}
            d3VelocityDecay={0.35}
            enableNodeDrag
            onEngineStop={() => {
              const fg = graphRef.current;
              if (!fg) return;
              // Expand settled positions so the network claims the canvas width.
              for (const raw of data.nodes) {
                const n = raw as GraphNode;
                if (n.fx != null) continue;
                if (typeof n.x === "number") n.x *= 1.35;
                if (typeof n.y === "number") n.y *= 1.15;
              }
              fg.zoomToFit(420, 32);
              window.setTimeout(() => fg.zoomToFit(280, 28), 160);
            }}
          />

          <div
            className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex flex-wrap gap-2"
            aria-label="Network legend"
          >
            <div className="pointer-events-auto rounded-lg border border-[var(--eos-panel-border,#d8e1ea)] bg-white px-3 py-2 backdrop-blur-md">
              <p className="text-[0.62rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                Entity types
              </p>
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                {Object.entries(GROUP_STYLE)
                  .filter(([k]) =>
                    ["Organisation", "Factory", "Region", "MachineModel", "Dealer"].includes(
                      k,
                    ),
                  )
                  .map(([key, style]) => (
                    <li
                      key={key}
                      className="flex items-center gap-1.5 text-[0.7rem] text-[var(--eos-text,#23364b)]"
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ background: style.fill }}
                      />
                      {style.label}
                    </li>
                  ))}
              </ul>
            </div>
            <div className="pointer-events-auto rounded-lg border border-[var(--eos-panel-border,#d8e1ea)] bg-white px-3 py-2 backdrop-blur-md">
              <p className="text-[0.62rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                Relationships
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {RELATION_LEGEND.map((r) => (
                  <li key={r.id} className="text-[0.68rem] text-[var(--eos-text-secondary,#586b80)]">
                    <span className="font-medium text-[var(--eos-blue,#356b9b)]">{r.id}</span>
                    <span className="text-[var(--eos-text-secondary,#586b80)]"> — {r.meaning}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <aside className="max-h-[min(72vh,680px)] overflow-y-auto border-t border-[var(--eos-panel-border,#d8e1ea)] p-4 lg:border-l lg:border-t-0">
          {!selected ? (
            <div className="space-y-3 text-sm text-[var(--eos-text-secondary,#586b80)]">
              <p className="text-[0.65rem] uppercase tracking-[0.08em]">
                Inspection
              </p>
              <p>
                Select an entity to reveal relationships, evidence sources,
                provenance and significance. Hover to preview neighbourhood
                connections.
              </p>
              <p className="text-[0.75rem]">
                {model.nodes.length} entities · {model.links.length} relationships
              </p>
            </div>
          ) : (
            <div className="space-y-4" data-network-provenance-panel="true">
              <div className="flex flex-wrap gap-1.5">
                <IntelligenceProvenanceBadge provenance={selected.provenance} />
                {selected.disclosure ? (
                  <span className="inline-flex items-center rounded-[4px] border border-[color-mix(in_srgb,#c4785a_45%,transparent)] px-1.5 py-0.5 text-[0.62rem] uppercase tracking-[0.06em] text-[#c4785a]">
                    Demo fixture
                  </span>
                ) : null}
              </div>
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                  {selected.group}
                </p>
                <p className="mt-1 text-[1.1rem] font-semibold leading-snug">
                  {selected.label}
                </p>
                {selected.summary ? (
                  <p className="mt-2 text-sm leading-relaxed text-[#b7becc]">
                    {selected.summary}
                  </p>
                ) : null}
              </div>

              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                  Significance
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--eos-text,#23364b)]">
                  {selected.significance ??
                    "Significance not established beyond entity presence."}
                </p>
              </div>

              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                  Evidence sources
                </p>
                <ul className="mt-1.5 space-y-1">
                  {(selected.evidenceSources?.length
                    ? selected.evidenceSources
                    : ["No explicit evidence source list on this node"]
                  ).map((src) => (
                    <li
                      key={src}
                      className="rounded border border-[var(--eos-panel-border,#d8e1ea)] px-2 py-1.5 text-[0.75rem] text-[var(--eos-text-secondary,#586b80)]"
                    >
                      {src}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.08em] text-[var(--eos-text-secondary,#586b80)]">
                  Relationships ({selectedLinks.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {selectedLinks.length === 0 ? (
                    <li className="text-sm text-[var(--eos-text-secondary,#586b80)]">No edges</li>
                  ) : (
                    selectedLinks.map((l, i) => {
                      const sourceId = linkEndId(l.source as string);
                      const targetId = linkEndId(l.target as string);
                      const other =
                        sourceId === selected.id ? targetId : sourceId;
                      const otherNode = model.nodes.find((n) => n.id === other);
                      const otherStyle =
                        GROUP_STYLE[otherNode?.group ?? ""] ??
                        GROUP_STYLE.default;
                      return (
                        <li key={`${sourceId}-${targetId}-${i}`}>
                          <button
                            type="button"
                            className="w-full rounded-lg border border-[var(--eos-panel-border,#d8e1ea)] px-2.5 py-2 text-left transition-colors hover:border-[color-mix(in_srgb,#6a9fd8_45%,transparent)]"
                            onClick={() => setSelectedId(other)}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ background: otherStyle.fill }}
                              />
                              <span className="text-[0.65rem] uppercase tracking-[0.06em] text-[var(--eos-blue,#356b9b)]">
                                {l.label}
                              </span>
                            </span>
                            <span className="mt-1 block text-sm font-medium text-[var(--eos-text,#23364b)]">
                              {otherNode?.label ?? other}
                            </span>
                            {l.basis ? (
                              <span className="mt-1 block text-[0.7rem] leading-snug text-[var(--eos-text-secondary,#586b80)]">
                                {l.basis}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
