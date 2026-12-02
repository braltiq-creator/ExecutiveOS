# Release assessment — Light-first visual Production RC (revised)

**Status:** Awaiting final Production approval — **do not merge / deploy to Production yet**  
**RC branch:** `cursor/visual-light-first-production-rc-b8a3`  
**RC PR:** https://github.com/braltiq-creator/ExecutiveOS/pull/8  
**Base:** `origin/main` @ `3584f16`

---

## Verdict

The cool blue-grey visual system is retained, **and** Executive Briefing + Decision Intelligence immersion cockpits are now mounted on the **primary production routes** (`/today`, `/decisions`) for manufacturing Executive Snapshots — not only `/dev/phase2-preview`.

No database migrations, auth, RLS, middleware, or pilot-persistence contract files change versus `main`. Apex and Stage 5a remain excluded.

---

## What an executive will see after deployment

With an **active manufacturing Executive Snapshot**:

| Route | Experience |
|---|---|
| **`/today` (Today / Executive Briefing)** | Immersive Executive Briefing cockpit — lead judgement, strategic signals, forecast & capacity charts, geography map, knowledge network, demonstration/derived disclosures, connected instrument strip |
| **`/decisions`** | Decision Intelligence cockpit — evidence, confidence, options, assumptions/risks, **Record executive decision** via existing portfolio → pilot persistence path when org snapshot is active |
| **`/knowledge`** | Light Knowledge Graph (ForceGraph) with connected instrument strip |
| **Operations map** | Light MapLibre map embedded in Briefing (`#briefing-map`) and linked from Decisions / Knowledge |

Navigation between Briefing ↔ Decisions ↔ Knowledge ↔ Map uses the connected instrument strip so surfaces feel like one system.

With a **non-manufacturing** (e.g. commercial) snapshot, `/today` and `/decisions` keep the existing Command Centre / Decision Workspace experiences (light theme applied).

---

## What will change in Production

1. Light blue-grey design tokens, nav, typography, marketing chrome (unchanged from prior RC).
2. **`/today`:** manufacturing → `ManufacturingBriefingProduction` (Executive Briefing immersion).
3. **`/decisions`:** manufacturing → `ManufacturingDecisionProduction` (Decision Intelligence immersion + durable record path).
4. Knowledge graph + connected strip when manufacturing network is active.
5. Stage 4 `recordExecutiveDecision` on the portfolio store (existing pilot_decisions path).
6. MapLibre / ForceGraph dependencies.
7. `/today` AppFrame density set to `default` so briefing cockpits can scroll.

## What will remain unchanged

- Authentication, sessions, middleware, RLS, customer data, integrations
- Primary nav structure
- Apex demonstration (`/dev/demonstration`) — **not shipped**
- Stage 5a — **not shipped**
- Schema / migrations — **none**

## Database / migration implications

**None.**

## Isolation / risk

| Risk | Assessment |
|---|---|
| Briefing/Decision stuck on `/dev` | **Resolved** — mounted on `/today` and `/decisions` |
| Apex / Stage 5a leakage | **Excluded** |
| Fake live customer data | Demonstration fixtures carry explicit disclosures; seed helper is Preview/dev-only |
| Durable persistence claims | Recording uses existing pathway; honesty badges retained; no new “durable” claim without org snapshot |
| Non-manufacturing regression | Existing CC / Decision Workspace paths retained when no manufacturing analysis |

**Dev-only helpers (404 on Production):** `/dev/phase2-preview`, `/dev/seed-manufacturing-snapshot` (Preview inspection / screenshot seed only).

---

## Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | Pass |
| `vitest run` | 102 files / **685** tests pass |
| `npm run build` | Pass |
| Primary-route visual inspection | `/today` briefing + `/decisions` intelligence + knowledge + map section captured |

## Screenshots

- Before (`main`): `docs/screenshots/visual-rc/primary-before/`
- After (RC primary routes): `docs/screenshots/visual-rc/primary-after/`
- Artifacts: `/opt/cursor/artifacts/visual-rc/primary-*`

---

## Approval gate

**Stop here.** No Production merge/deploy until you explicitly approve the tip of `cursor/visual-light-first-production-rc-b8a3` / PR #8.
