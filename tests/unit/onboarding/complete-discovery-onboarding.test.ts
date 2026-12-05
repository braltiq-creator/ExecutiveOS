import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAuth = vi.fn();
const updateExecutiveProfile = vi.fn();
const replaceStrategicObjectives = vi.fn();
const markOnboardingComplete = vi.fn();
const getProfile = vi.fn();
const createProfile = vi.fn();

vi.mock("@/lib/auth/actions", () => ({
  requireAuth: (...args: unknown[]) => requireAuth(...args),
}));

vi.mock("@/lib/auth/profile", () => ({
  getProfile: (...args: unknown[]) => getProfile(...args),
  createProfile: (...args: unknown[]) => createProfile(...args),
  getAuthRedirectPath: vi.fn(),
}));

vi.mock("@/lib/onboarding/mutations", () => ({
  updateExecutiveProfile: (...args: unknown[]) => updateExecutiveProfile(...args),
  replaceStrategicObjectives: (...args: unknown[]) =>
    replaceStrategicObjectives(...args),
  markOnboardingComplete: (...args: unknown[]) => markOnboardingComplete(...args),
}));

vi.mock("@/lib/onboarding/queries", () => ({
  getExecutiveProfile: vi.fn(),
  getStrategicObjectives: vi.fn(),
}));

describe("D2 — completeDiscoveryOnboarding persistence", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    requireAuth.mockResolvedValue({
      id: "user-1",
      email: "ceo@braltiq.com",
      user_metadata: { full_name: "Casey Executive" },
    });
    updateExecutiveProfile.mockResolvedValue("profile-1");
    replaceStrategicObjectives.mockResolvedValue(undefined);
    markOnboardingComplete.mockResolvedValue(undefined);
    getProfile.mockResolvedValue({ id: "user-1" });
    createProfile.mockResolvedValue(undefined);
  });

  it("writes executive profile, objectives, and onboarding_completed_at", async () => {
    const { completeDiscoveryOnboarding } = await import(
      "@/lib/onboarding/actions"
    );

    const result = await completeDiscoveryOnboarding({
      organisationName: "Braltiq",
      preferredName: "Casey",
      role: "CEO",
      primaryObjective: "Operational Excellence",
      strategicOutcomes: [
        "Improve operational reliability",
        "Grow profitable revenue",
        "Strengthen retention",
      ],
      industry: "Manufacturing",
      timezone: "Australia/Sydney",
    });

    expect(result.error).toBeNull();
    expect(updateExecutiveProfile).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        full_name: "Casey Executive",
        preferred_name: "Casey",
        job_title: "CEO",
        company: "Braltiq",
        industry: "Manufacturing",
        timezone: "Australia/Sydney",
      }),
    );
    expect(replaceStrategicObjectives).toHaveBeenCalledWith(
      "user-1",
      "profile-1",
      expect.arrayContaining([
        expect.objectContaining({ title: "Improve operational reliability" }),
      ]),
    );
    expect(markOnboardingComplete).toHaveBeenCalledWith("user-1");
  });

  it("seeds three objectives from primaryObjective when none provided", async () => {
    const { completeDiscoveryOnboarding } = await import(
      "@/lib/onboarding/actions"
    );

    const result = await completeDiscoveryOnboarding({
      organisationName: "Braltiq",
      role: "COO",
      primaryObjective: "Operational Excellence",
      strategicOutcomes: [],
    });

    expect(result.error).toBeNull();
    expect(replaceStrategicObjectives).toHaveBeenCalledWith(
      "user-1",
      "profile-1",
      expect.arrayContaining([
        expect.objectContaining({
          title: "Operational Excellence",
          priority: "high",
        }),
      ]),
    );
    expect(markOnboardingComplete).toHaveBeenCalledWith("user-1");
  });

  it("does not mark complete when organisation name is missing", async () => {
    const { completeDiscoveryOnboarding } = await import(
      "@/lib/onboarding/actions"
    );

    const result = await completeDiscoveryOnboarding({
      organisationName: "  ",
      role: "CEO",
      primaryObjective: "Growth",
      strategicOutcomes: [],
    });

    expect(result.error).toMatch(/Organisation context/i);
    expect(markOnboardingComplete).not.toHaveBeenCalled();
    expect(updateExecutiveProfile).not.toHaveBeenCalled();
  });
});

describe("D2 — auth redirect uses onboarding_completed_at", () => {
  it("wires completion gate through onboarding_completed_at", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const queries = readFileSync(
      resolve(process.cwd(), "src/lib/onboarding/queries.ts"),
      "utf8",
    );
    const profile = readFileSync(
      resolve(process.cwd(), "src/lib/auth/profile.ts"),
      "utf8",
    );
    expect(queries).toContain("onboarding_completed_at");
    expect(queries).toContain("isExecutiveOnboardingComplete");
    expect(profile).toContain("isExecutiveOnboardingComplete");
    expect(profile).toContain('"/onboarding"');
    expect(profile).toContain('"/dashboard"');
  });
});
