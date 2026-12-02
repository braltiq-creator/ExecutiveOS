"use client";

import dynamic from "next/dynamic";
import type { ImmersionNetworkModel } from "@/experience/immersion/types";

const KnowledgeNetworkExplorer = dynamic(
  () =>
    import("@/experience/immersion/KnowledgeNetworkExplorer").then(
      (m) => m.KnowledgeNetworkExplorer,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex h-[360px] items-center justify-center rounded-[10px] border border-[var(--eos-panel-border,#d8e1ea)] bg-[var(--eos-panel-bg,#ffffff)]"
        data-knowledge-network="loading"
      >
        <p className="eos-type-caption text-[var(--eos-color-text-muted)]">
          Loading knowledge network…
        </p>
      </div>
    ),
  },
);

type Props = {
  model: ImmersionNetworkModel;
  className?: string;
  initialSelectedId?: string | null;
};

export function KnowledgeNetworkExplorerLazy(props: Props) {
  return <KnowledgeNetworkExplorer {...props} />;
}
