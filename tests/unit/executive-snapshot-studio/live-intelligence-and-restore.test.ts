import { beforeEach, describe, expect, it, vi } from "vitest";
import { isLiveExecutiveIntelligence } from "@/executive-snapshot-studio/launch/live-intelligence";
import type { OutcomePortfolio } from "@/lib/outcomes/types";
import { MOCK_OUTCOME_PORTFOLIO } from "@/lib/outcomes/mock-portfolio";

const emptyPortfolio: OutcomePortfolio = {
  ...structuredClone(MOCK_OUTCOME_PORTFOLIO),
  outcomes: [],
  decisions: [],
  intent: {
    ...MOCK_OUTCOME_PORTFOLIO.intent,
    id: "intent-snapshot-pending",
  },
};

describe("D3 — live executive intelligence gate", () => {
  it("rejects empty non-manufacturing portfolios", () => {
    expect(
      isLiveExecutiveIntelligence({ portfolio: emptyPortfolio }),
    ).toBe(false);
  });

  it("accepts portfolios with ranked outcomes", () => {
    expect(
      isLiveExecutiveIntelligence({
        portfolio: MOCK_OUTCOME_PORTFOLIO,
      }),
    ).toBe(true);
  });

  it("rejects manufacturing analysis when outcomes are still empty", () => {
    expect(
      isLiveExecutiveIntelligence({
        portfolio: emptyPortfolio,
        manufacturingAnalysis: { id: "mfg-1", insights: [] },
      }),
    ).toBe(false);
  });
});

describe("D3 — post-logout durable restore prefers live snapshots", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("skips empty non-live durable rows and activates the first live snapshot", async () => {
    const activate = vi.fn((ctx: unknown) => ctx);
    const listPilotSnapshotsAction = vi.fn().mockResolvedValue({
      ok: true,
      snapshots: [
        {
          snapshotId: "snap-empty",
          organisationId: "org-1",
          profileId: "commercial",
          activatedAt: "2026-12-05T12:00:00.000Z",
        },
        {
          snapshotId: "snap-live",
          organisationId: "org-1",
          profileId: "manufacturing",
          activatedAt: "2026-12-05T11:00:00.000Z",
        },
      ],
    });
    const loadPilotSnapshotAction = vi.fn(async (input: { snapshotId: string }) => {
      if (input.snapshotId === "snap-empty") {
        return {
          ok: true as const,
          context: {
            kind: "executive_snapshot" as const,
            snapshotId: "snap-empty",
            organisationId: "org-1",
            portfolio: emptyPortfolio,
            studioId: "studio-empty",
            profileId: "commercial",
            profileLabel: "Commercial",
            sourceKind: "csv",
            recordCount: 0,
            confidenceOverall: 0,
            readiness: { executiveReadiness: 40 },
            councilSeats: [],
            advisorNames: [],
            activatedAt: "2026-12-05T12:00:00.000Z",
            demoIsolation: true as const,
            intelligenceProfileId: "commercial_executive",
          },
          portfolio: emptyPortfolio,
        };
      }
      return {
        ok: true as const,
        context: {
          kind: "executive_snapshot" as const,
          snapshotId: "snap-live",
          organisationId: "org-1",
          portfolio: MOCK_OUTCOME_PORTFOLIO,
          manufacturingAnalysis: { id: "mfg" },
          studioId: "studio-live",
          profileId: "manufacturing",
          profileLabel: "Manufacturing",
          sourceKind: "csv",
          recordCount: 10,
          confidenceOverall: 80,
          readiness: { executiveReadiness: 70 },
          councilSeats: [],
          advisorNames: [],
          activatedAt: "2026-12-05T11:00:00.000Z",
          demoIsolation: true as const,
          intelligenceProfileId: "operations_executive",
        },
        portfolio: MOCK_OUTCOME_PORTFOLIO,
      };
    });

    // Reproduce the restore loop used by useExperienceData.
    const listed = await listPilotSnapshotsAction();
    expect(listed.ok).toBe(true);
    const ordered = [...listed.snapshots].sort((a, b) =>
      b.activatedAt.localeCompare(a.activatedAt),
    );

    let restored: unknown = null;
    for (const row of ordered) {
      const loaded = await loadPilotSnapshotAction({
        snapshotId: row.snapshotId,
      });
      if (!loaded.ok) continue;
      if (
        !isLiveExecutiveIntelligence({
          portfolio: loaded.context.portfolio,
          manufacturingAnalysis: loaded.context.manufacturingAnalysis,
        })
      ) {
        continue;
      }
      restored = activate(loaded.context);
      break;
    }

    expect(loadPilotSnapshotAction).toHaveBeenCalledTimes(2);
    expect(activate).toHaveBeenCalledTimes(1);
    expect(restored).toEqual(
      expect.objectContaining({ snapshotId: "snap-live" }),
    );
  });
});
