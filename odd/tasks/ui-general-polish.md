# UI general polish (band rollout, mobile fixes, cashbox totals)

Objective: Finish the remaining visual improvements the user asked for after PR #150: band headers on remaining modules, mobile and small chrome fixes, and a cashbox totals strip. No admin profiles and no Expense schema migration.
Branch: `feat/ui-general-polish` (from `origin/main` at `f78dbb2`)
Delivery: ask-on-risk
Test runner: `node --import tsx --test` under `apps/web` (unit / render with css stub); typecheck `tsc --noEmit`; eslint on touched files

## Specs

- S1: User: "sigamos con las mejoras en general de todo lo que pedi"
- S2: User: "si y mejora 100% eso y optimiza" (accepted option 4: band → mobile/fixes → cashbox strip; no admin profiles; no egresos migration)
- S3: Roll out `headerVariant="band"` to remaining AppShell modules that still use plain: Help, Admin (overview, users, new user, audit), measurement detail.
- S4: Dashboard keeps its existing `DashboardWelcome` dark hero and does NOT get a second band header (assumption: double hero would fight the welcome block).
- S5: Mobile and small chrome: dark-mode breadcrumb contrast, cramped "Nuevo paciente" form in the narrow column, sidebar overflow at ~600px height, phone-width pass on ficha / capture footer / cashbox tables.
- S6: Cashbox gets a top totals strip (expected cash, egresos, net, difference) without changing cashbox formulas.
- S7: Brand red `#b30303` and navy stay. Measurement figure geometry (MR/MP) is not touched. No data, permission or API contract changes.

## Tasks

- T1 [S3,S4] — Band header on Help, Admin views, measurement detail; leave Dashboard on welcome-only — route: inline — status: done — evidence: admin/measurement composition tests + page-header-band render; tsc clean
- T2 [S5] — Mobile + small chrome fixes — route: inline — status: done — evidence: dark ink remaps, sidebar min-h-0, patients form single-column rail, capture footer stacks <420px, cashbox mobile scroll hint; ficha already had .tableWrap overflow-x
- T3 [S6] — Cashbox totals strip + remaining finance polish — route: inline — status: done — evidence: summarizeCashboxHeadline + finance-report tests 8/8; strip in FinanceClient

## Log

- L1: User (verbatim, 2026-12-05): "sigamos con las mejoras en general de todo lo que pedi"
- L2: User (verbatim, 2026-12-05): "si y mejora 100% eso y optimiza" (chose all visual in order: band → mobile/fixes → cashbox strip)
- L3: 2026-12-05 — Feature branch `feat/ui-general-polish` from `origin/main`. Admin profiles and Expense Excel fields stay out of scope (paused / high-risk migration).

- L4: 2026-12-05 — T1–T3 implemented inline. Dashboard intentionally left without band (S4). Risk: none (presentational + pure totals helper; no schema/API).
