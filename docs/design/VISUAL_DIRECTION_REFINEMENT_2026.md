# ExecutiveOS — Visual Direction Refinement (2026)

**Status:** In progress on PR #7  
**Scope:** Presentation tokens, marketing, and shell chrome only  
**Constraint:** No schema, auth, RLS, forecasting, decision-engine, or env changes

---

## Revised design system

### Surfaces

| Role | Token intent | Spec |
|------|----------------|------|
| Primary application canvas | `--eos-canvas` / `--exs-canvas` | Warm ivory / soft off-white (`#f4f1eb`–`#f7f5f0`) |
| Secondary surfaces | `--eos-surface` | White and light neutral grey |
| Primary navigation | `--eos-nav-bg` / shell aside | Deep charcoal / navy (`#0f141c`–`#121820`) |
| Intelligence surfaces | `--exds-navy`, judgement bands | Deep navy / graphite — reserved for briefing, decisions, map, instruments |
| Borders | `--eos-border` | Subtle neutral borders; no glow outlines as default chrome |

### Colour accents (restrained)

- **Blue** — navigation active, primary actions (`#3b6ea5`)
- **Teal** — intelligence / verified insight (`#2a8a7c`)
- **Amber** — attention / watch (`#c08a3e`)

### Typography

- UI: Inter (high readability)
- Display / metrics: Geist Sans (restrained editorial hierarchy)
- Mono: Geist Mono for instruments and provenance

### Theme default

- **Default:** light premium executive canvas (`data-theme="light"`)
- **Opt-in:** dark graphite OS (`data-theme="dark"`) via Account menu
- Intelligence islands (judgement panels, map, decision theatre) remain deep navy in both modes

### Product areas

Each area keeps its own visual identity while sharing the token system:

- **Landing** — ivory atmosphere, light hero, balanced briefing preview
- **Executive Briefing** — light shell + navy attention field
- **Decision Intelligence** — light workspace + dark judgement instruments
- **Map / Knowledge / Council / Advisors / Actions / Reports / Command Centre** — inherit canvas + local intelligence surfaces

---

## Non-goals

- No architectural rewrite
- No fabricated evidence
- No merge / Production deploy
