# ExecutiveOS — Visual Direction Refinement (2026)

**Status:** Iteration 3 on PR #7 — light-first all-day workspace  
**Scope:** Presentation tokens and chrome only  
**Constraint:** No schema, auth, RLS, forecasting, decision-engine, MapLibre/graph logic, or env changes

---

## Design principle

Everyday executive work must stay light, calm and readable for a full working day.  
Dark navy is reserved for specialist immersive graphics (map, knowledge graph) and selected high-impact accents — not ordinary content panels.

## Three coordinated environments

| Environment | Role | Spec |
|-------------|------|------|
| **A. Workspace** | All-day application | Canvas `#F3F6FA` · surface `#FFFFFF` · secondary `#EAF0F6` · tertiary `#DFE8F1` · nav `#202F40` · text `#23364B` / `#586B80` / `#8291A3` · borders `#D8E1EA` |
| **B. Intelligence** | Immersive instruments only | `#14243A` / `#1C304A` · accent blue `#4B9CD3` · primary blue `#356B9B` |
| **C. Evidence** | Inspection / provenance | White / pale blue-grey cards · clear confidence & freshness |

## Accents

- Primary blue `#356B9B`
- Accent blue `#4B9CD3`
- Amber only for meaningful risk / urgency

## Working surfaces (Briefing · Decision)

Light panels (`--eos-panel-*`) with navy typography. No dark heroes for ordinary judgement workflows.

## Preserved immersive graphics

- Global Intelligence Map + MapLibre (layers, markers, heat/basemap, location confidence)
- Knowledge Graph ForceGraph + entity/relationship interactions
- Decision recording, evidence inspection, forecast visuals

Map and knowledge graph retain dark navy immersive treatment unchanged in logic and interaction.
