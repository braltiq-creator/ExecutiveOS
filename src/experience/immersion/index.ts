export type {
  GeoResolution,
  GlobalDemandPoint,
  GlobalIntelligenceMapModel,
  ImmersionMapMarker,
  ImmersionNetworkLink,
  ImmersionNetworkModel,
  ImmersionNetworkNode,
  ImmersionRegionIntensity,
  IntelligenceProvenance,
  ManufacturingOperationsMapModel,
} from "@/experience/immersion/types";

export type { IntelligenceMapLayerId } from "@/experience/immersion/map/layers";
export type { MapViewPresetId } from "@/experience/immersion/map/basemap";

export { IntelligenceProvenanceBadge } from "@/experience/immersion/IntelligenceProvenanceBadge";
export { projectManufacturingOperationsMap } from "@/experience/immersion/projectManufacturingMap";
export { ManufacturingOperationsMapLazy } from "@/experience/immersion/ManufacturingOperationsMapLazy";
export { GlobalIntelligenceMapLazy } from "@/experience/immersion/map/GlobalIntelligenceMapLazy";
export { KnowledgeNetworkExplorerLazy } from "@/experience/immersion/KnowledgeNetworkExplorerLazy";
export { projectManufacturingEvidenceNetwork } from "@/experience/immersion/projectManufacturingNetwork";
export {
  INTELLIGENCE_MAP_LAYERS,
  defaultLayerState,
} from "@/experience/immersion/map/layers";
export {
  MAP_VIEW_PRESETS,
  PRIMARY_MAP_VIEW_IDS,
  AU_REGIONAL_VIEW_IDS,
  OPENFREEMAP_DARK_STYLE_URL,
  OPENFREEMAP_STYLE_URL,
  LIGHT_BASEMAP_PAINT,
  BASEMAP_PROVIDER_NOTE,
} from "@/experience/immersion/map/basemap";
export {
  AU_REGION_CENTROIDS,
  REGION_RESOLVED_HONESTY,
  centroidForRegion,
  resolveAuRegionCode,
} from "@/experience/immersion/geo/au-regions";
export { ExecutiveBriefingImmersion } from "@/experience/immersion/briefing/ExecutiveBriefingImmersion";
export {
  projectManufacturingExecutiveBriefing,
  type ExecutiveBriefingImmersionModel,
} from "@/experience/immersion/briefing/projectManufacturingBriefing";
export { DecisionIntelligenceImmersion } from "@/experience/immersion/decision/DecisionIntelligenceImmersion";
export {
  projectManufacturingDecisionIntelligence,
  type DecisionIntelligenceImmersionModel,
} from "@/experience/immersion/decision/projectManufacturingDecisionIntelligence";
export { ConnectedInstrumentsNav } from "@/experience/immersion/ConnectedInstrumentsNav";
export {
  DEFAULT_OPERATIONS_MAP_HREF,
  OPERATIONS_MAP_SECTION_ID,
  parseOperationsMapHref,
  scrollToOperationsMapSection,
  shouldScrollOperationsMapInPlace,
} from "@/experience/immersion/operations-map-nav";
export { ManufacturingBriefingProduction } from "@/experience/immersion/production/ManufacturingBriefingProduction";
export { ManufacturingDecisionProduction } from "@/experience/immersion/production/ManufacturingDecisionProduction";
