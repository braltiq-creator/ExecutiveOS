# Apex Industrial Group — Demonstration Environment

Customer-ready synthetic demonstration for ExecutiveOS. Presentation and dataset layer only — reuses existing manufacturing analysis, projectors, immersion visuals, and Decision Engine portfolio store.

## Reused components

| Capability | Source |
| --- | --- |
| Manufacturing intelligence | `analyseManufacturingSnapshot` |
| Executive Briefing | `projectManufacturingExecutiveBriefing` + `ExecutiveBriefingImmersion` |
| Decision Intelligence | `projectManufacturingDecisionIntelligence` + `DecisionIntelligenceImmersion` |
| Map / Knowledge | `projectManufacturingOperationsMap` / `projectManufacturingEvidenceNetwork` |
| Decision recording | `usePortfolioStore` + UI-cache `mockPortfolioRepository` |
| Light visual system | Phase 2 Visual Intelligence Refinement 3 tokens |

## Synthetic data model

- Organisation: Apex Industrial Group (fictional AU manufacturer)
- Facilities: Apex Newcastle, Apex Brisbane, Apex Adelaide
- Models: Model H / K / U with synthetic commercial fields (`unitContribution`, `inputCostIndex`, `supplierLeadDays`, `supplierName`)
- Forecast version: `FY26-APEX-DEMO` → `demonstrationData: true` in analysis
- Base dataset: deterministic generator in `apexBaseRecords.ts`

## Scenarios

1. `demand_surge` — Model H demand exceeds forecast/capacity (QLD/NSW)
2. `supply_disruption` — Newcastle capacity cut + supplier lead delay
3. `margin_compression` — cost index up, mix shift to Model K
4. `regional_opportunity` — QLD demand vs WA/SA inventory surplus
5. `capital_allocation` — sustained overload / order-bank growth

Transforms clone the base dataset — never mutate the source array.

## Isolation & safety

- Route: `/dev/demonstration` — blocked when `NODE_ENV === "production"`
- Snapshot ids: `apex-demo-{scenario}` — no organisation activation required
- Persistence: UI cache only (no durable customer `pilot_decisions` without activated org snapshot)
- Demo intent id: `intent-apex-demonstration`
- All surfaces disclose demonstration / synthetic provenance
- No schema migrations, no RLS changes, no customer connectors

## Entry

Open `/dev/demonstration` in a development build. Use demonstration controls to select scenarios and reset.
