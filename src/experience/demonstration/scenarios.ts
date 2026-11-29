import type {
  ApexCanonicalRecord,
  DemonstrationScenarioDefinition,
  DemonstrationScenarioId,
} from "@/experience/demonstration/types";

export const DEMONSTRATION_SCENARIOS: DemonstrationScenarioDefinition[] = [
  {
    id: "demand_surge",
    label: "Demand surge",
    shortLabel: "Demand",
    synopsis:
      "Model H demand materially exceeds forecast and available production capacity across QLD and NSW.",
    executiveQuestion:
      "Should Apex protect strategic Model H demand by reallocating capacity, or accept deferral risk elsewhere?",
    dataEffects: [
      "Actual and order-bank lift for Model H in QLD/NSW (recent periods)",
      "Apex Newcastle available slots compressed",
      "Plant load rises above demonstrated capacity",
    ],
    commercialFocus: ["unitContribution", "orderBankQuantity"],
  },
  {
    id: "supply_disruption",
    label: "Supply chain disruption",
    shortLabel: "Supply",
    synopsis:
      "Critical supplier delay on Model H castings constrains Newcastle output and stretches lead times.",
    executiveQuestion:
      "How should Apex respond to a critical casting delay — buffer inventory, dual-source, or defer Model H commitments?",
    dataEffects: [
      "Apex Newcastle production capacity reduced",
      "Available slots and finished goods cut for Model H",
      "Supplier lead days extended (synthetic commercial field)",
      "Inventory days rise on constrained variants",
    ],
    commercialFocus: ["supplierLeadDays", "supplierName", "finishedGoods"],
  },
  {
    id: "margin_compression",
    label: "Margin compression",
    shortLabel: "Margin",
    synopsis:
      "Input costs rise while mix shifts toward lower-contribution Model K volume.",
    executiveQuestion:
      "Should Apex defend Model H mix and pricing, or chase volume on Model K under higher input costs?",
    dataEffects: [
      "Input cost index lifted across families",
      "Model H unit contribution reduced; Model K volume increased",
      "Aging finished goods / inventory days on Model H",
    ],
    commercialFocus: ["inputCostIndex", "unitContribution"],
  },
  {
    id: "regional_opportunity",
    label: "Regional opportunity",
    shortLabel: "Regional",
    synopsis:
      "QLD demand strengthens while WA/SA hold surplus finished goods — reallocation opportunity.",
    executiveQuestion:
      "Should Apex reallocate surplus inventory into QLD demand, or preserve regional buffers?",
    dataEffects: [
      "QLD actual demand and order bank increase",
      "WA/SA finished goods surplus elevated",
      "Capacity remains workable — logistics / allocation judgement",
    ],
    commercialFocus: ["finishedGoods", "actualQuantity"],
  },
  {
    id: "capital_allocation",
    label: "Capital allocation",
    shortLabel: "Capital",
    synopsis:
      "Sustained overload and growing order bank force a choice between expansion, outsourcing, or holding existing capacity.",
    executiveQuestion:
      "Should Apex expand Newcastle capacity, outsource overflow, or maintain current footprint and ration demand?",
    dataEffects: [
      "Multi-period demand above capacity at Apex Newcastle",
      "Order bank accumulates across Model H",
      "Available slots near zero — capital decision framed",
    ],
    commercialFocus: ["productionCapacity", "orderBankQuantity", "unitContribution"],
  },
];

export function getScenarioDefinition(
  id: DemonstrationScenarioId,
): DemonstrationScenarioDefinition {
  const found = DEMONSTRATION_SCENARIOS.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown demonstration scenario: ${id}`);
  }
  return found;
}

function cloneRecords(records: ApexCanonicalRecord[]): ApexCanonicalRecord[] {
  return structuredClone(records);
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function str(v: unknown): string {
  return v == null ? "" : String(v);
}

function isRecent(period: string): boolean {
  return period >= "2026-03";
}

/**
 * Apply a scenario transform to the Apex base dataset.
 * Returns a new array — never mutates the base.
 */
export function applyDemonstrationScenario(
  base: ApexCanonicalRecord[],
  scenarioId: DemonstrationScenarioId,
): ApexCanonicalRecord[] {
  const records = cloneRecords(base);

  for (const record of records) {
    const f = record.fields;
    const model = str(f.model);
    const region = str(f.region);
    const factory = str(f.factory);
    const period = str(f.period);

    switch (scenarioId) {
      case "demand_surge": {
        if (model === "Model H" && (region === "QLD" || region === "NSW")) {
          const surge = isRecent(period) ? 1.42 : 1.18;
          f.actualQuantity = Math.round(num(f.actualQuantity) * surge);
          f.orderBankQuantity = Math.round(num(f.orderBankQuantity) * surge * 1.15);
        }
        if (factory === "Apex Newcastle") {
          f.availableSlots = Math.max(0, Math.round(num(f.availableSlots) * 0.25));
        }
        break;
      }
      case "supply_disruption": {
        if (factory === "Apex Newcastle") {
          f.productionCapacity = Math.round(num(f.productionCapacity) * 0.65);
          f.availableSlots = Math.max(0, Math.round(num(f.availableSlots) * 0.2));
        }
        if (model === "Model H") {
          f.finishedGoods = Math.max(4, Math.round(num(f.finishedGoods) * 0.45));
          f.inventoryDays = Math.round(num(f.inventoryDays) * 1.35);
          f.supplierLeadDays = Math.round(num(f.supplierLeadDays) + 18);
          f.actualQuantity = Math.round(num(f.actualQuantity) * 0.88);
        }
        break;
      }
      case "margin_compression": {
        f.inputCostIndex = Math.round(num(f.inputCostIndex) * 1.16);
        if (model === "Model H") {
          f.unitContribution = Math.round(num(f.unitContribution) * 0.82);
          f.inventoryDays = Math.round(num(f.inventoryDays) * 1.4);
          f.finishedGoods = Math.round(num(f.finishedGoods) * 1.25);
          if (isRecent(period)) {
            f.actualQuantity = Math.round(num(f.actualQuantity) * 0.92);
          }
        }
        if (model === "Model K") {
          f.unitContribution = Math.round(num(f.unitContribution) * 0.9);
          if (isRecent(period)) {
            f.actualQuantity = Math.round(num(f.actualQuantity) * 1.22);
            f.forecastQuantity = Math.round(num(f.forecastQuantity) * 1.05);
            f.orderBankQuantity = Math.round(num(f.orderBankQuantity) * 1.2);
          }
        }
        break;
      }
      case "regional_opportunity": {
        if (region === "QLD" && isRecent(period)) {
          f.actualQuantity = Math.round(num(f.actualQuantity) * 1.35);
          f.orderBankQuantity = Math.round(num(f.orderBankQuantity) * 1.4);
        }
        if (region === "WA" || region === "SA") {
          f.finishedGoods = Math.round(num(f.finishedGoods) * 1.55);
          f.inventoryDays = Math.round(num(f.inventoryDays) * 1.25);
          if (isRecent(period)) {
            f.actualQuantity = Math.round(num(f.actualQuantity) * 0.9);
          }
        }
        break;
      }
      case "capital_allocation": {
        if (factory === "Apex Newcastle") {
          f.availableSlots = Math.max(0, Math.round(num(f.availableSlots) * 0.1));
        }
        if (model === "Model H") {
          const ramp = isRecent(period) ? 1.38 : 1.2;
          f.actualQuantity = Math.round(num(f.actualQuantity) * ramp);
          f.orderBankQuantity = Math.round(
            num(f.orderBankQuantity) * (isRecent(period) ? 1.55 : 1.25),
          );
        }
        break;
      }
      default:
        break;
    }
  }

  return records;
}
