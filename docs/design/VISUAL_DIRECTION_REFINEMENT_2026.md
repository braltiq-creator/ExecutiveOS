# ExecutiveOS — Visual Direction Refinement (2026)

**Status:** Iteration 2 on PR #7 — cool blue-grey executive intelligence  
**Scope:** Presentation tokens and chrome only  
**Constraint:** No schema, auth, RLS, forecasting, decision-engine, MapLibre/graph logic, or env changes

---

## Three coordinated environments

| Environment | Role | Spec |
|-------------|------|------|
| **A. Workspace** | Application canvas + content | Canvas `#E9EFF5` · surface `#F8FAFC` · secondary `#E2EAF2` · nav `#202B38` · text `#172B45` / `#64748B` |
| **B. Intelligence** | Immersive instruments | Primary `#14243A` · elevated `#1C304A` · cyan signal `#55B8E8` · primary blue `#315B85` |
| **C. Evidence** | Inspection / provenance | Light neutral `#F8FAFC` / white · clear borders · confidence & freshness |

## Accents

- Primary blue `#315B85`
- Cyan signal `#55B8E8` (restrained)
- Amber / teal / gold remain semantic status only

## Preserved intelligence graphics (do not redesign)

- Global Intelligence Map + MapLibre layers, markers, heat/basemap behaviour
- Knowledge Graph / ForceGraph network + entity interactions
- Decision Intelligence instruments and evidence inspection
- Forecast visualisations and Executive Briefing panels

Map and knowledge graph retain dark navy immersive identity (`--eos-intelligence-bg`). Only outer chrome colour tokens were aligned.

## Theme default

- Default: light cool blue-grey workspace (`data-theme="light"`)
- Opt-in: dark graphite OS via Account menu
