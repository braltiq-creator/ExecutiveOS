"use client";

import dynamic from "next/dynamic";
import type { MapViewPresetId } from "@/experience/immersion/map/basemap";
import type { IntelligenceMapLayerId } from "@/experience/immersion/map/layers";
import type { ManufacturingOperationsMapModel } from "@/experience/immersion/types";

const ManufacturingOperationsMap = dynamic(
  () =>
    import("@/experience/immersion/ManufacturingOperationsMap").then(
      (m) => m.ManufacturingOperationsMap,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex h-[360px] items-center justify-center rounded-[10px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)]"
        data-manufacturing-operations-map="loading"
      >
        <p className="eos-type-caption text-[var(--eos-color-text-muted)]">
          Loading global intelligence map…
        </p>
      </div>
    ),
  },
);

type Props = {
  model: ManufacturingOperationsMapModel;
  className?: string;
  compact?: boolean;
  initialSelectedId?: string | null;
  initialView?: MapViewPresetId;
  forceLayers?: Partial<Record<IntelligenceMapLayerId, boolean>>;
};

export function ManufacturingOperationsMapLazy(props: Props) {
  return <ManufacturingOperationsMap {...props} />;
}
