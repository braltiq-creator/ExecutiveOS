# Release assessment — Light-first visual Production RC

**Status:** Awaiting final Production approval — **do not merge / deploy to Production yet**  
**RC branch:** `cursor/visual-light-first-production-rc-b8a3`  
**RC PR:** https://github.com/braltiq-creator/ExecutiveOS/pull/8  
**Exact deployment commit:** `f9715ba2fe780c832501ab5ea174db3fe408d920` (branch tip at assessment close)  
**Visual payload commit:** `ca0d92b` (isolated light-first code vs `main`; later commits are assessment + screenshots only)  
**Base:** `origin/main` @ `3584f16`  
**Visual source tip (pre-Apex):** `1082541` (from PR #7 lineage)  
**Vercel Preview:** https://executive-os-git-cursor-visual-light-first-produ-7ebe3b-braltiq.vercel.app  
**(Preview is Vercel SSO-protected; visual inspection also performed locally at `http://127.0.0.1:3456` against RC and `http://127.0.0.1:3457` against `main`)**

---

## Verdict

The approved cool blue-grey, light-first visual direction **can be isolated safely** from Apex demonstration and Stage 5a experimental work. This RC does that isolation.

No database migrations, auth, RLS, middleware, or pilot-persistence contract files change versus `main`.

---

## What will change in Production

### Application chrome & design system (all authenticated + marketing surfaces)

- Default theme flips from **dark graphite** → **light** (`data-theme="light"`).
- Canvas `#F3F6FA`, white / pale-blue content surfaces, navy nav rail (`eos-nav-rail`).
- Updated EXS / EOS / experience-2 / marketing CSS tokens and typography accents.
- Account menu theme default becomes light (dark still available via preference).

### Immersion instruments in existing customer routes

| Surface | Change when manufacturing analysis is present |
|---|---|
| Command Centre | Global Intelligence Map (MapLibre, light basemap) via `ManufacturingOperationsMapLazy` |
| Knowledge | Knowledge Graph mode switch + ForceGraph explorer |

### New dependencies

- `maplibre-gl`, `react-map-gl`, `react-force-graph-2d`
- `public/maplibre-gl-worker.mjs`

### Decision recording dependency (Stage 4 slice)

Required by Decision Intelligence immersion UI:

- `recordExecutiveDecision` on the portfolio store
- `decision-persistence-mode.ts` honesty helpers
- Engine-type extensions for executive recording metadata

Uses the **existing** portfolio → `persistPilotPortfolioAction` / `pilot_decisions` path — no second persistence system and no schema change.

### Review-only route (not customer navigation)

- `/dev/phase2-preview` ships for Preview inspection of Briefing / Decision / Map / Knowledge cockpits.
- **Blocked on Production** (`VERCEL_ENV === "production"`) and on local `next start` without Vercel env.
- **Allowed on Vercel Preview** so Briefing/Decision can be inspected without Apex.

---

## What will remain unchanged

- Authentication / session / middleware
- Customer org data, Supabase schema, RLS policies
- Integrations (Salesforce, Simpro, Microsoft 365, Stripe webhooks)
- Forecasting / manufacturing analysis core logic (only additive `locationBindings` presentation field)
- Existing Decision Workspace, Executive Brief (non-immersion), Outcomes, Strategy routes
- Pilot persistence contract and durable write path semantics
- Application primary navigation structure (no new customer nav items)

---

## Explicitly excluded from this RC (present on PR #7, not shipped)

| Area | Paths |
|---|---|
| Apex demonstration | `src/experience/demonstration/**`, `/dev/demonstration`, Apex docs/screenshots/tests |
| Stage 5a | Stage 5a docs + `scripts/stage5a-durable-persistence-e2e.mjs` |
| HTML prototypes | `docs/design/prototypes/phase-2/**` |
| Apex-linked preview CTA | Phase2Preview → Apex link from `aa60c1f` |

---

## Database / migration implications

**None.**

- Diff vs `main` contains **zero** migration / `supabase/` / schema / RLS files.
- Additive TypeScript field `locationBindings` on manufacturing analysis is in-memory presentation only.
- Stage 4 recording reuses existing durable portfolio persistence — no new tables in this RC.

---

## Isolation safety

| Risk | Assessment |
|---|---|
| Shipping Apex into Production | **Mitigated** — excluded from RC |
| Schema / RLS regression | **None** — no migration/auth/RLS file changes |
| Breaking existing nav | **Low** — Knowledge adds a mode switch; Command Centre adds a map instrument when manufacturing data exists |
| Decision recording behaviour change | **Contained** — new store method; existing `selectDecisionOption` / action paths retained |
| Briefing/Decision immersion as primary UX | **Not yet** — those cockpits are mounted on `/dev/phase2-preview` only; Production 404s that route. Light tokens still restyle the whole app shell. Primary-route mount of Briefing/Decision immersion is a **follow-up product decision**, not part of this RC merge alone. |

**Recommendation:** Safe to Preview. Safe to Production **for visual chrome + Map/Graph wiring + Stage 4 recording dependency**, after your approval. Defer Apex and Stage 5a indefinitely on separate tracks.

---

## Verification completed

| Check | Result |
|---|---|
| `tsc --noEmit` | Pass |
| `vitest run` | 101 files / **683 tests** pass |
| `npm run build` | Pass (includes `/dev/phase2-preview`; **no** `/dev/demonstration`) |
| Migration/auth/RLS diff vs main | Empty |
| Apex / Stage 5a in RC tree | Absent |

---

## Exact Production changes (file inventory)

64 files vs `main` (see `git diff --name-only origin/main...ca0d92b`). Categories:

1. **Tokens / chrome:** `globals.css`, `layout.tsx`, `ThemeProvider`, `AppShell`, `AccountMenu`, `BrandMark`, EXS/EOS/experience-2/marketing CSS
2. **Immersion stack:** `src/experience/immersion/**`, MapLibre worker, package deps
3. **Production wiring:** Knowledge workspace + Command Centre map
4. **Analysis aid:** `manufacturing-analysis.ts` (`locationBindings`)
5. **Stage 4 decision deps:** portfolio store + decision-execution-linkage / persistence-mode / engine-types
6. **Preview route:** `src/app/dev/phase2-preview/**` (Production-gated)
7. **Tests / docs / screenshots:** immersion unit tests + visual direction docs + PR7 visual screenshots

---

## Before → After

| | Before (Production `main`) | After (this RC) |
|---|---|---|
| Default theme | Dark graphite | Light blue-grey `#F3F6FA` |
| Nav | Dark glass rail | Navy `eos-nav-rail` |
| Command Centre map | Absent | Light MapLibre operations map (manufacturing) |
| Knowledge graph | Absent | ForceGraph explorer mode |
| Briefing/Decision immersion | Absent | Components present; Preview-routed only |
| Apex demo | Absent | Still absent (correct) |

Screenshots:

- Before (`main`): `docs/screenshots/visual-rc/before/` and `/opt/cursor/artifacts/visual-rc/before/`
- After (RC): `docs/screenshots/visual-rc/after/` and `/opt/cursor/artifacts/visual-rc/after/`
- Prior PR #7 review set: `docs/screenshots/pr7/`

---

## Approval gate

**Stop here.** No Production merge/deploy until you explicitly approve the tip of `cursor/visual-light-first-production-rc-b8a3` / PR #8.
