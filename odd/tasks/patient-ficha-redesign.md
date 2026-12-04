# Patient ficha redesign (visible but not flat)

Objective: Make the patient detail page look modern and stop it from growing without limit, while keeping all the information visible.
Branch: `feat/shell-logout-rail` (continues after commit `866a2df`)
Delivery: ask-on-risk
Test runner: `node --import tsx --test tests/<file>` and `tests-render` with `register-css-stub.mjs`; typecheck `tsc --noEmit`; eslint on touched files

## Specs

- S1: User: "quiero mejoras todo eso y eso de hisotria clinica de medidas y detalles del paciente como lo majenamos que no se llene alli y como mejorar eos oepracion y mediciones en general a nivel visual"
- S2: User: "es decir quiero optimizar eso que se ve mejor no asi de plano pero la informacion se vea" (information stays visible; no tabs that hide it).
- S3: The page uses two columns on wide screens: patient data on the left, work areas on the right (Mediciones first, then Operaciones, then Historia). On narrow screens it stacks.
- S4: Patient data shows as a read-only summary with an "Editar datos" button; the form is hidden until editing starts and closes after a successful save.
- S5: Historia is compact: one line per event, grouped by day, the first 8 visible and a "Ver más" control for the rest. No repeated text.
- S6: Mediciones and Operaciones status use the existing `StatusBadge` (Borrador, Completada, Presupuesto and so on) instead of raw values such as DRAFT.
- S7: A summary strip shows identity (document, age, health insurer) and key figures (measurements, drafts, active operations, pending balance) with the actions "Nueva medición" and "Nueva operación".
- S8: Brand red and navy are kept. No change to data, permissions or APIs.

## Tasks

- T1 [S5,S7] — pure helpers `patient-detail-summary.ts` (summary strip data, timeline grouping and limit) with unit tests — route: inline — status: done (RED seen, 22/22 incl. datetime)
- T2 [S5,S7] — presentational components (summary strip, compact history) with render tests — route: inline — status: done (8/8 render)
- T3 [S3,S4,S6] — wire layout, edit toggle, status badges and band header into `patient-detail-client.tsx` — route: inline — status: done (duplicate section buttons removed; strip owns the actions)
- T4 [S3] — browser check on the dev server (desktop and phone width) and full suites — route: inline — status: done (browser desktop OK; unit 1119/1119, render+mount 92/92, tsc, eslint). Phone width not yet checked
- T5 — visual polish of Operaciones cards, measurement context and capture panel/footer — route: inline — status: done (browser checked desktop; tsc, eslint, render/mount 92/92). Figure geometry untouched.

## Log

- L1: User (verbatim, 2026-12-04): "mira quiero mejoras todo eso y eso de hisotria clinica de medidas y detalles de el paciente como lo majenamos que no se llene alli y como mejorar eos oepracion y mediciones en general a nivel visual"
- L2: User (verbatim, 2026-12-04): "arregla lo anterior y sigue con l oque te peguie"
- L3: User (verbatim, 2026-12-04): "es decir quiero optimizar eso que se ve mejor no asi de plano pero la informacion se vea"
- L4: 2026-12-04 — The earlier proposal used tabs. L3 says the information must stay visible, so tabs are dropped for a two-column layout with a bounded history. Assumption: "arregla lo anterior" refers to the previous proposal; main CI for `2e4b10f` finished green, so there was no CI failure to fix.
- L5: 2026-12-04 — Routed inline: UI-only, no data, permission or API change. Risk: none.
- L6: 2026-12-04 — User asked to integrate the remaining visual improvements before deploy. Done: operation cards (status accent, finance tiles, summary tiles), context step (brand band, brand focus, taller controls), capture panel header and progress footer. Not touched: MR/MP figure geometry (paper-exact, covered by earlier PRs). Risk: none (presentational class changes only).
