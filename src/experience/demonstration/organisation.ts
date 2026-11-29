import type { DemonstrationOrganisation } from "@/experience/demonstration/types";

/**
 * Fictional industrial manufacturing group for Braltiq customer demonstrations.
 * Synthetic only — never a real customer organisation.
 */
export const APEX_INDUSTRIAL_GROUP: DemonstrationOrganisation = {
  id: "org-apex-industrial-demo",
  legalName: "Apex Industrial Group Pty Ltd",
  tradingName: "Apex Industrial Group",
  headquarters: "Melbourne, Victoria (National HQ)",
  industry: "Industrial equipment manufacturing & distribution — Australia",
  operatingRegions: ["NSW", "QLD", "VIC", "SA", "WA"],
  facilities: [
    {
      id: "plant-newcastle",
      name: "Apex Newcastle",
      region: "NSW",
      role: "Primary heavy-line assembly",
    },
    {
      id: "plant-brisbane",
      name: "Apex Brisbane",
      region: "QLD",
      role: "Compact & utility assembly",
    },
    {
      id: "plant-adelaide",
      name: "Apex Adelaide",
      region: "SA",
      role: "Overflow / specialised finishing",
    },
  ],
  productFamilies: [
    {
      code: "Model H",
      name: "Apex Heavy",
      positioning: "Strategic high-contribution industrial platform",
    },
    {
      code: "Model K",
      name: "Apex Compact",
      positioning: "Volume commercial platform",
    },
    {
      code: "Model U",
      name: "Apex Utility",
      positioning: "Regional utility / municipal channel",
    },
  ],
  dealers: [
    { name: "Harbour Dealership", region: "NSW" },
    { name: "Pacific Industrial NSW", region: "NSW" },
    { name: "Northside Motors", region: "QLD" },
    { name: "Coastal Equipment", region: "QLD" },
    { name: "Yarra Industrial", region: "VIC" },
    { name: "Southern Plant Sales", region: "VIC" },
    { name: "Adelaide Channel", region: "SA" },
    { name: "Westlink Equipment", region: "WA" },
  ],
  suppliers: [
    {
      name: "Precision Castings Australia",
      criticality: "critical",
      component: "Heavy drivetrain castings (Model H)",
    },
    {
      name: "Coastal Hydraulics",
      criticality: "material",
      component: "Hydraulic assemblies",
    },
    {
      name: "Southern Electronics",
      criticality: "standard",
      component: "Control modules",
    },
  ],
  disclosure:
    "Apex Industrial Group is a fictional demonstration organisation. All figures are synthetic and must not be treated as verified customer intelligence.",
};

/** Forecast version marker — manufacturing analysis sets demonstrationData=true. */
export const APEX_FORECAST_VERSION = "FY26-APEX-DEMO";

export const APEX_DEMO_INTENT_ID = "intent-apex-demonstration";
export const APEX_DEMO_SNAPSHOT_PREFIX = "apex-demo";
