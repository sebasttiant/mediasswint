# UI module hero (port ZeroDesk Torre language, keep brand)

Objective: Stop the flat, form-like look of MEDIASSWINT modules by adding a brand-consistent hero band to shared page headers, starting with a pilot on Pacientes and Caja.
Branch: `feat/ui-module-hero` (from `feat/ui-typography-scale` HEAD `36a8c33`)
Delivery: ask-on-risk
Test runner: `pnpm --filter @mediasswint/web test:unit` and `pnpm --filter @mediasswint/web test:render` (typecheck: `pnpm --filter @mediasswint/web exec tsc --noEmit`)

## Specs

- S1: User: "y si algo bueno de alli sirve hazlo  y llevalo y mejoremos tod ol odemas que te pedi" (port useful ZeroDesk ideas and improve every module).
- S2: User: "mejoremos en general, me parece la tipografica pequeña ... dale mas vida y mejora los iconos de cada modulo" and "me parece muy plano muy simple muy feo esteticamente" (every module must look less flat).
- S3: Keep brand red `#b30303` and navy. Do not adopt ZeroDesk blue `#153f73` or gold accent. (Assumption from the viability analysis, accepted with "sigamos".)
- S4: Pilot modules are Pacientes and Caja diaria; they use a compact band because they are data-heavy. (Assumption from the viability analysis, accepted with "sigamos".)
- S5: Other AppShell modules keep the current plain header until the pilot is reviewed. Measurement capture screens are not touched.
- S6: No "live" indicator unless backed by real data. No copy of ZeroDesk `torre.css`.
- S7: Sidebar stays fixed (no auto-hide). Icon-rail decision is open and not part of this task.

## Tasks

- T1 [S1,S3,S4,S5,S6] — `PageHeader` `band` variant + `AppShell` `headerVariant` prop + pilot on Pacientes and Caja + render test — route: inline — status: done — evidence: `page-header-band.render.test.ts` 2/2 RED then GREEN; full render suite 74/74; `tsc` clean; eslint clean on changed files; not yet checked in a browser
- T2 [S2] — Roll out band to remaining AppShell modules after pilot review — route: inline — status: done — continued in odd/tasks/ui-general-polish.md (Help, Admin*, measurement detail; Dashboard stays welcome-only)
- T3 [S7] — Sidebar icon-rail decision and overflow at ~600px height — route: inline — status: pending (needs user decision)

## Log

- L1: User: "pero analiza y dime si es viable o no es viable" then "y si algo bueno de alli sirve hazlo y llevalo y mejoremos tod ol odemas que te pedi" then "pero guarda todo en engram y continuamos despues" then "sigamos" (2026-12-04).
- L2: 2026-12-04 — Viability verdict: viable. Same stack (Next 16.4.6, Tailwind 4.3.5). One `PageHeader` feeds 11 AppShell pages. Dashboard already has a dark welcome block as precedent. Saved to Engram topic `ux/zerodesk-hero-port-plan`.
- L4: 2026-12-04 — Side fix requested by user ("arreglemos ... el boton ... mediciones en el modulo de gestion"). The Gestión dashboard's "Ir a paciente y medir" linked to `/patients` and never started a measurement. Fixed in commit `cec57b7` with a patient picker (user chose: search patient, then go straight to their new measurement). The `QuickActions` card in `app/_components/dashboard/quick-actions.tsx` is not rendered by the dashboard (only in `ux-preview`); left untouched.
- L3: 2026-12-04 — Routed inline: small, understood change (one component variant plus two call sites). Uncommitted admin and sidebar work from the previous session stays in the working tree and is not part of this task's commits.

- L5: 2026-12-05 — T2 completed via ui-general-polish (user: "si y mejora 100% eso y optimiza").
