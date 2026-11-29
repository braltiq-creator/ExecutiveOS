import type { UdgCanonicalRecord } from "@/data-gateway";

/** Selectable Apex demonstration scenarios. */
export type DemonstrationScenarioId =
  | "demand_surge"
  | "supply_disruption"
  | "margin_compression"
  | "regional_opportunity"
  | "capital_allocation";

export type DemonstrationScenarioDefinition = {
  id: DemonstrationScenarioId;
  label: string;
  shortLabel: string;
  synopsis: string;
  executiveQuestion: string;
  /** How underlying synthetic fields are adjusted (human-readable). */
  dataEffects: string[];
  /** Commercial overlay fields used (synthetic only). */
  commercialFocus: string[];
};

export type DemonstrationOrganisation = {
  id: string;
  legalName: string;
  tradingName: string;
  headquarters: string;
  industry: string;
  operatingRegions: string[];
  facilities: Array<{ id: string; name: string; region: string; role: string }>;
  productFamilies: Array<{ code: string; name: string; positioning: string }>;
  dealers: Array<{ name: string; region: string }>;
  suppliers: Array<{ name: string; criticality: string; component: string }>;
  disclosure: string;
};

/** Synthetic commercial fields — not part of core manufacturing analysis contract. */
export type DemonstrationCommercialFields = {
  supplierName?: string;
  supplierLeadDays?: number;
  unitContribution?: number;
  inputCostIndex?: number;
};

export type ApexRecordFields = {
  period: string;
  region: string;
  dealer: string;
  model: string;
  variant: string;
  factory: string;
  forecastQuantity: number;
  actualQuantity: number;
  orderBankQuantity: number;
  productionCapacity: number;
  availableSlots: number;
  finishedGoods: number;
  inventoryDays: number;
  forecastVersion: string;
} & DemonstrationCommercialFields;

export type ApexCanonicalRecord = UdgCanonicalRecord & {
  fields: Record<string, string | number | boolean | null>;
};

export type DemonstrationCommercialSummary = {
  scenarioId: DemonstrationScenarioId;
  averageUnitContribution: number | null;
  averageInputCostIndex: number | null;
  maxSupplierLeadDays: number | null;
  criticalSupplier: string | null;
  contributionByModel: Array<{
    model: string;
    avgContribution: number;
    volume: number;
  }>;
  disclosure: string;
};
