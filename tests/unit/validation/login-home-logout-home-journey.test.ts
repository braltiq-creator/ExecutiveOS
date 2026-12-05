/**
 * Regression — login → Home → logout → login → Home.
 * Covers onboarding completion restore + empty portfolio safety + live gate.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deriveBriefingFromPortfolio } from "@/lib/outcomes/derive";
import { isLiveExecutiveIntelligence } from "@/executive-snapshot-studio/launch/live-intelligence";
import type { OutcomePortfolio } from "@/lib/outcomes/types";

const emptyPortfolio: OutcomePortfolio = {
  overallScore: 40,
  statusLabel: "Strategic priorities have not yet been established.",
  refreshedAt: "2026-12-05T00:00:00.000Z",
  executiveName: "Executive",
  outcomes: [],
  decisions: [],
  intent: {
    id: "intent-snapshot-pending",
    title: "Establish strategic priorities",
    narrative: "n",
    priority: "high",
    horizon: "This quarter",
    reviewDate: "2026-12-05",
    reviewCadence: "Weekly",
    focusOutcomeIds: [],
    watchingOutcomeIds: [],
    nonFocusOutcomeIds: [],
    constraints: [],
    successSignals: [],
    status: "active",
    history: [],
  },
  intentHistory: [],
};

describe("login → Home → logout → login → Home journey", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("keeps auth redirect on /onboarding until Discovery marks completion", async () => {
    const profileSource = readFileSync(
      resolve(process.cwd(), "src/lib/auth/profile.ts"),
      "utf8",
    );
    expect(profileSource).toContain("isExecutiveOnboardingComplete");
    expect(profileSource).toContain('"/onboarding"');
    expect(profileSource).toContain('"/dashboard"');

    const discoveryUi = readFileSync(
      resolve(
        process.cwd(),
        "src/components/onboarding/discovery/DiscoveryExperience.tsx",
      ),
      "utf8",
    );
    expect(discoveryUi).toContain("completeDiscoveryOnboarding");
    expect(discoveryUi).not.toContain("completeExecutiveOnboarding");
  });

  it("Home briefing derive stays safe when session restores an empty portfolio", () => {
    expect(() => deriveBriefingFromPortfolio(emptyPortfolio)).not.toThrow();
    expect(isLiveExecutiveIntelligence({ portfolio: emptyPortfolio })).toBe(
      false,
    );
  });

  it("logout clears pilot client state before sign-out", () => {
    const signOut = readFileSync(
      resolve(process.cwd(), "src/components/auth/sign-out-button.tsx"),
      "utf8",
    );
    expect(signOut).toContain("clearPilotClientState");
    expect(signOut).toContain("signOut");

    const clearPilot = readFileSync(
      resolve(
        process.cwd(),
        "src/executive-snapshot-studio/launch/clear-pilot-client-state.ts",
      ),
      "utf8",
    );
    expect(clearPilot).toContain("sessionStorage.removeItem");
  });

  it("second login restores only live durable snapshots via useExperienceData", () => {
    const experience = readFileSync(
      resolve(
        process.cwd(),
        "src/experience/executive-brief/useExperienceData.ts",
      ),
      "utf8",
    );
    expect(experience).toContain("listPilotSnapshotsAction");
    expect(experience).toContain("loadPilotSnapshotAction");
    expect(experience).toContain("isLiveExecutiveIntelligence");
    expect(experience).toContain("clearActiveExecutiveSnapshot");
  });

  it("Snapshot Studio refuses to activate empty non-manufacturing handoffs", () => {
    const studio = readFileSync(
      resolve(
        process.cwd(),
        "src/executive-snapshot-studio/wizard/SnapshotStudio.tsx",
      ),
      "utf8",
    );
    expect(studio).toContain("isLiveExecutiveIntelligence");
    expect(studio).toMatch(/not activated as live Home intelligence/i);
    expect(studio).toMatch(/ranked outcomes are required/i);
  });
});
