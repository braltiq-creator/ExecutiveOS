import { describe, expect, it } from "vitest";
import { analyseManufacturingSnapshot } from "@/executive-snapshot-studio/intelligence/manufacturing-analysis";
import { buildApexBaseRecords } from "@/experience/demonstration/apexBaseRecords";
import { projectDemonstrationCommercial } from "@/experience/demonstration/commercialSummary";
import { APEX_FORECAST_VERSION } from "@/experience/demonstration/organisation";
import {
  DEMONSTRATION_SCENARIOS,
  applyDemonstrationScenario,
} from "@/experience/demonstration/scenarios";
import type { UdgCanonicalRecord } from "@/data-gateway";

describe("Apex demonstration scenarios", () => {
  const base = buildApexBaseRecords();

  it("builds a deterministic multi-region manufacturing base dataset", () => {
    expect(base.length).toBeGreaterThan(100);
    expect(base.every((r) => r.fields.forecastVersion === APEX_FORECAST_VERSION)).toBe(
      true,
    );
    const regions = new Set(base.map((r) => r.fields.region));
    expect(regions.has("QLD")).toBe(true);
    expect(regions.has("WA")).toBe(true);
  });

  it("marks analysis as demonstration data", () => {
    const analysis = analyseManufacturingSnapshot(
      base as unknown as UdgCanonicalRecord[],
    );
    expect(analysis.demonstrationData).toBe(true);
    expect(analysis.recordCount).toBe(base.length);
    expect(analysis.nationalSeries.length).toBeGreaterThan(0);
  });

  it("defines exactly five selectable scenarios", () => {
    expect(DEMONSTRATION_SCENARIOS).toHaveLength(5);
  });

  it("demand surge lifts Model H actuals vs base without mutating base", () => {
    const before = base.find(
      (r) =>
        r.fields.model === "Model H" &&
        r.fields.region === "QLD" &&
        r.fields.period === "2026-06",
    );
    expect(before).toBeTruthy();
    const surged = applyDemonstrationScenario(base, "demand_surge");
    const after = surged.find((r) => r.recordId === before!.recordId)!;
    expect(Number(after.fields.actualQuantity)).toBeGreaterThan(
      Number(before!.fields.actualQuantity),
    );
    expect(Number(before!.fields.actualQuantity)).toBe(
      Number(
        base.find((r) => r.recordId === before!.recordId)!.fields.actualQuantity,
      ),
    );
  });

  it("supply disruption reduces Newcastle capacity and extends lead days", () => {
    const disrupted = applyDemonstrationScenario(base, "supply_disruption");
    const row = disrupted.find(
      (r) =>
        r.fields.factory === "Apex Newcastle" && r.fields.model === "Model H",
    )!;
    const baseRow = base.find((r) => r.recordId === row.recordId)!;
    expect(Number(row.fields.productionCapacity)).toBeLessThan(
      Number(baseRow.fields.productionCapacity),
    );
    expect(Number(row.fields.supplierLeadDays)).toBeGreaterThan(
      Number(baseRow.fields.supplierLeadDays),
    );
  });

  it("each scenario changes analysis capacity or national variance vs base", () => {
    const baseAnalysis = analyseManufacturingSnapshot(
      base as unknown as UdgCanonicalRecord[],
    );
    for (const scenario of DEMONSTRATION_SCENARIOS) {
      const records = applyDemonstrationScenario(base, scenario.id);
      const analysis = analyseManufacturingSnapshot(
        records as unknown as UdgCanonicalRecord[],
      );
      expect(analysis.demonstrationData).toBe(true);
      const baseLoad =
        baseAnalysis.capacity.find((c) => c.factory === "Apex Newcastle")
          ?.loadPct ?? 0;
      const nextLoad =
        analysis.capacity.find((c) => c.factory === "Apex Newcastle")
          ?.loadPct ?? 0;
      const baseLatest =
        baseAnalysis.nationalSeries[baseAnalysis.nationalSeries.length - 1];
      const nextLatest =
        analysis.nationalSeries[analysis.nationalSeries.length - 1];
      const changed =
        nextLoad !== baseLoad ||
        nextLatest?.actual !== baseLatest?.actual ||
        nextLatest?.forecast !== baseLatest?.forecast;
      expect(changed).toBe(true);
    }
  });

  it("projects synthetic commercial overlay without inventing missing fields", () => {
    const commercial = projectDemonstrationCommercial(base, "margin_compression");
    expect(commercial.averageUnitContribution).not.toBeNull();
    expect(commercial.disclosure.toLowerCase()).toContain("synthetic");
    expect(commercial.contributionByModel.length).toBeGreaterThan(0);
  });
});
