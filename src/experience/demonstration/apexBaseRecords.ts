import {
  APEX_FORECAST_VERSION,
  APEX_INDUSTRIAL_GROUP,
} from "@/experience/demonstration/organisation";
import type { ApexCanonicalRecord } from "@/experience/demonstration/types";

/**
 * Deterministic Apex base dataset — balanced demand vs capacity.
 * Scenario transforms start from a deep clone of these rows.
 */

const PERIODS = [
  "2025-11",
  "2025-12",
  "2026-01",
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
] as const;

const MODEL_SPECS = [
  {
    model: "Model H",
    variant: "H-STD",
    factory: "Apex Newcastle",
    capacity: 420,
    baseForecast: 48,
    contribution: 18_500,
    costIndex: 100,
    supplier: "Precision Castings Australia",
    leadDays: 28,
  },
  {
    model: "Model K",
    variant: "K-STD",
    factory: "Apex Brisbane",
    capacity: 480,
    baseForecast: 52,
    contribution: 9_200,
    costIndex: 100,
    supplier: "Coastal Hydraulics",
    leadDays: 21,
  },
  {
    model: "Model U",
    variant: "U-STD",
    factory: "Apex Adelaide",
    capacity: 260,
    baseForecast: 28,
    contribution: 7_400,
    costIndex: 100,
    supplier: "Southern Electronics",
    leadDays: 18,
  },
] as const;

/** Mild regional seasonality multipliers (deterministic). */
const REGION_MULT: Record<string, number> = {
  NSW: 1.05,
  QLD: 1.08,
  VIC: 1.0,
  SA: 0.88,
  WA: 0.92,
};

function round(n: number): number {
  return Math.round(n);
}

/**
 * Build the baseline Apex manufacturing + commercial synthetic records.
 * Internally consistent: actual ≈ forecast (±3%), capacity headroom, healthy inventory.
 */
export function buildApexBaseRecords(): ApexCanonicalRecord[] {
  const records: ApexCanonicalRecord[] = [];
  let rowIndex = 1;

  for (const period of PERIODS) {
    const periodIdx = PERIODS.indexOf(period);
    const growth = 1 + periodIdx * 0.015;

    for (const dealer of APEX_INDUSTRIAL_GROUP.dealers) {
      const regionMult = REGION_MULT[dealer.region] ?? 1;

      for (const spec of MODEL_SPECS) {
        const forecast = round(
          spec.baseForecast * regionMult * growth * (0.92 + (rowIndex % 5) * 0.02),
        );
        const actual = round(forecast * (0.97 + (rowIndex % 4) * 0.015));
        const slots = Math.max(
          8,
          round(spec.capacity * 0.12 - periodIdx * 2),
        );
        const finished = round(
          40 + (dealer.region === "WA" || dealer.region === "SA" ? 18 : 0) +
            (rowIndex % 7),
        );

        records.push({
          recordId: `apex-${period}-${dealer.region}-${spec.model}-${dealer.name}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-"),
          rowIndex: rowIndex++,
          fields: {
            period,
            region: dealer.region,
            dealer: dealer.name,
            model: spec.model,
            variant: spec.variant,
            factory: spec.factory,
            forecastQuantity: forecast,
            actualQuantity: actual,
            orderBankQuantity: round(forecast * 0.45),
            productionCapacity: spec.capacity,
            availableSlots: slots,
            finishedGoods: finished,
            inventoryDays: 28 + (rowIndex % 6),
            forecastVersion: APEX_FORECAST_VERSION,
            supplierName: spec.supplier,
            supplierLeadDays: spec.leadDays,
            unitContribution: spec.contribution,
            inputCostIndex: spec.costIndex,
          },
        });
      }
    }
  }

  return records;
}

export const APEX_BASE_PERIODS = PERIODS;
