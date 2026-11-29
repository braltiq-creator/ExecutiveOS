import type {
  ApexCanonicalRecord,
  DemonstrationCommercialSummary,
  DemonstrationScenarioId,
} from "@/experience/demonstration/types";

/**
 * Demo-only commercial overlay from synthetic fields.
 * Not consumed by manufacturing-analysis formulas — presentation honesty layer.
 */
export function projectDemonstrationCommercial(
  records: ApexCanonicalRecord[],
  scenarioId: DemonstrationScenarioId,
): DemonstrationCommercialSummary {
  let contribSum = 0;
  let contribN = 0;
  let costSum = 0;
  let costN = 0;
  let maxLead: number | null = null;
  let criticalSupplier: string | null = null;

  const byModel = new Map<string, { contrib: number; volume: number; n: number }>();

  for (const record of records) {
    const f = record.fields;
    const model = String(f.model ?? "");
    const contrib =
      typeof f.unitContribution === "number" ? f.unitContribution : null;
    const cost =
      typeof f.inputCostIndex === "number" ? f.inputCostIndex : null;
    const lead =
      typeof f.supplierLeadDays === "number" ? f.supplierLeadDays : null;
    const volume =
      typeof f.actualQuantity === "number" ? f.actualQuantity : 0;

    if (contrib != null) {
      contribSum += contrib;
      contribN += 1;
      const row = byModel.get(model) ?? { contrib: 0, volume: 0, n: 0 };
      row.contrib += contrib;
      row.volume += volume;
      row.n += 1;
      byModel.set(model, row);
    }
    if (cost != null) {
      costSum += cost;
      costN += 1;
    }
    if (lead != null && (maxLead == null || lead > maxLead)) {
      maxLead = lead;
      criticalSupplier =
        typeof f.supplierName === "string" ? f.supplierName : criticalSupplier;
    }
  }

  return {
    scenarioId,
    averageUnitContribution:
      contribN > 0 ? Math.round(contribSum / contribN) : null,
    averageInputCostIndex: costN > 0 ? Math.round(costSum / costN) : null,
    maxSupplierLeadDays: maxLead,
    criticalSupplier,
    contributionByModel: [...byModel.entries()]
      .map(([model, v]) => ({
        model,
        avgContribution: Math.round(v.contrib / Math.max(1, v.n)),
        volume: v.volume,
      }))
      .sort((a, b) => b.avgContribution - a.avgContribution),
    disclosure:
      "Synthetic commercial fields for demonstration only — not verified customer financials and not used by core manufacturing forecast formulas.",
  };
}
