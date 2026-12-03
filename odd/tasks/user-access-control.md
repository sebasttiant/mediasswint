# User access control: modules and permissions per user

Objective: Administrators assign, per user, which modules they see and which actions they can perform, from the user administration screen (ZeroDesk-style: profile defaults plus per-user override).
Branch: `feat/login-redesign` (uncommitted work; split into commits only on request)
Delivery: ask-on-risk · Test runner: `pnpm --filter @mediasswint/web test:unit` + `test:render` + `test:mount`

## Specs

S1. Only the administrator role manages access. The user admin screen (`/admin/users`) edits modules and permissions per user. The end-user dashboard does not change.
S2. Modules (toggleable): `patients` (Pacientes y mediciones), `operations` (Operaciones), `finance` (Caja y Finanzas). Always on: Dashboard, Ayuda. Administration (Panel, Usuarios, Auditoría) is administrator-only and not delegable.
S3. Permissions (capabilities): `patients.write` (Crear y editar pacientes), `measurements.write` (Registrar y finalizar mediciones), `operations.write` (Crear operaciones, registrar abonos y cambiar estado), `finance.write` (Registrar egresos y cierre de caja), `finance.export` (Exportar caja).
S4. Profile defaults keep current behavior: administrator has everything (not editable); staff has every toggleable module and permission by default.
S5. Per-user override: `null` means inherit the profile; an explicit list replaces the defaults. "Usar perfil" restores inheritance.
S6. Enforcement is server-side: a module without access returns 403 on its API and redirects its pages; a write without its permission returns 403. Reads need the module, writes need module plus permission.
S7. Every change to access is written to the audit log without secrets.
S8. The UI works on phone, tablet and desktop, and in light and dark mode.

Original request (user, Spanish, verbatim): "trae algo buenop de zero desk que puewdno manejar lo modulos y que permisos se le puede asignar a cada usuario eso me gusto para pongamos en el dashboard de usuario final soy claro no de usuario final si no de administracio nde usuarios"
Follow-up (verbatim): "pero optimo y mejorado"

## Tasks

T1. Schema: nullable `accessModules` and `accessPermissions` JSON columns on `User` plus additive migration. Route: inline. Status: done (migration `20261202200000_user_access_overrides`, applied to dev only).
T2. Policy module `lib/access/policy.ts`: catalog, profile defaults, `resolveEffectiveAccess`, `parseAccessOverride`, pure `authorizeAccess`. Tests in `tests/access-policy.test.ts`. Route: inline. Status: done.
T3. Enforcement: `withAccess` wrapper in `lib/with-auth.ts`; apply to patient, measurement, operation, finance API routes; redirect pages without module. Route: inline. Status: done (API routes and patient/finance/operations pages; admin routes unchanged).
T4. Navigation filtered by effective modules in sidebar, drawer and dashboard. Status: done (dashboard KPIs, sections, pending items and welcome links follow granted modules; users table shows "Acceso personalizado").
T5. Admin UI: "Acceso" section in the edit-user modal with module and permission toggles, profile reset, and a server action with audit. Status: done in code (`user-access-form.tsx`, `updateUserAccessAction`). Browser check pending.
T6. Verify in browser (desktop, tablet, phone; light and dark) and run suites. Status: suites done; browser check pending.

## Log

L1 (user, verbatim): "trae algo buenop de zero desk que puewdno manejar lo modulos y que permisos se le puede asignar a cada usuario eso me gusto para pongamos en el dashboard de usuario final soy claro no de usuario final si no de administracio nde usuarios"
L2 (user, verbatim): "pero optimo y mejorado"
L3 (parent): Reviewed ZeroDesk `src/lib/auth/modules.ts`, `src/lib/auth/permissions.ts` and `src/components/admin-panel.tsx` (`ModuleCheckboxPanel`). Current MEDIASSWINT has only ADMIN and STAFF roles, no per-user access. Assumption: the permission list in S3 and the defaults in S4 are my proposal; the user can adjust them.
L4 (parent, verification): `tests/user-access-control.test.ts` failed on "rejects a checked id that is not in the catalog": the action dropped unknown ids silently. Fixed in `user-actions-core.ts`: posted ids outside the catalog now return "Datos inválidos." (tampered form). `parseAccessOverride` keeps silent filtering for stored data.
L5 (parent, verification): `tests/auth.test.ts` expectation updated: `authenticateUser` now returns the resolved `access` (STAFF defaults).
L6 (parent, verification evidence): `node --test` access-policy + user-access-control: 28/28. `pnpm test:unit`: 1085 tests, all passing after the auth expectation fix. `pnpm test:render`: 49/49. `pnpm test:mount`: 9/9. `tsc --noEmit`: clean. eslint on touched files: 0 errors (7 pre-existing `_ph` warnings in `lib/users.ts` and the admin user route).
L7 (parent, open): browser check of `/admin/users` "Acceso" section (light/dark; desktop/tablet/phone) and a restricted STAFF user's menu and 403s was NOT done yet. Login page reached; credentials not entered.
L8 (user, verbatim, 2026-12-02): "guarsma y mejora todo lo demas y haz el merger main"
L9 (user, verbatim, 2026-12-02): "y arregla los errores y revisa todo lo demas optimiza e lrendimiendo y sabes que falla en la media rodilla se borra todavia el borde  mira arregla eso"
L10 (user, verbatim, 2026-12-02): "guarda todo en local y en engram mañana continuamso desde este punto ok"
L11 (parent): Dashboard now gated by modules (`app/page.tsx`, `dashboard-welcome.tsx`), `hasCustomAccess` in `lib/access/policy.ts` with tests, render test `tests-render/dashboard-welcome-modules.render.test.ts`.
L12 (parent, figures): MP base `guide-mp-figure.png` outer ankle outline restored (gap came from distance-box removal) via `scripts/repair-leg-figure-outlines.py`; version mp12, hash pin updated. MR `*-hide.png` rebuilt so pending bands leave no red on the outline (version paper15). MP tape overlays cropped to their band (`scripts/crop-mp-tape-overlays.py`, `mp-bermuda-tape-boxes.ts`): 439 KB to 24 KB and no full-figure bitmap per measurement. Regression tests: `tests-render/leg-figure-outline.render.test.ts`, crop tests in `mp-bermuda-guide.render.test.ts`, PNG reader `tests-render/support/png.ts`.
L13 (parent, open, resume here): browser check of /ux-preview/measure (MR) still shows (a) faint pink lines across pending bands because the browser downscales the hide overlay and its soft edge lets base red through; fix planned: give each hide overlay an opaque 4 px margin that copies the base pixels (skip other stations' red); (b) two red annotation arrows baked into `mr-leg-right-base.png` next to "Debajo de la rodilla" (components at x 475-547 y 42-63 and x 429-448 y 68-91), to whiten (no glyph overlap), then bump `FIGURE.src` paper16 to paper17 and extend the red check in the regression test to the whole figure. Then: browser check MP and MR (light/dark, phone/tablet), merge `feat/login-redesign` into `main` (fast-forward possible; user asked for it in L8), no push without asking.
Checks at close: `tsc --noEmit` clean; `pnpm test:unit` 1088/1088; `pnpm test:render` 58/58.
L14 (user, verbatim, 2026-12-03): "listo sigamos donde nos quedamos"
L15 (parent, L13 done): `repair-leg-figure-outlines.py` now clears the stray red arrows and 5 light-gray specks next to the bands from `mr-leg-right-base.png` (paper17), and gives every MR hide overlay a 4 px opaque margin copying the base (other stations' bands and covers excluded), so per-layer downscaling no longer bleeds pink (tapes paper16). Script is idempotent. New tests in `leg-figure-outline.render.test.ts`: no red anywhere on the pending figure, no pink after 2x/3x per-layer box downscale, no stray specks; RED observed (414 red px, 350/278 pink blocks, 5 specks), then GREEN. Browser: MR desktop and phone (390 px) show red only on the active band; MP phone shows a continuous ankle outline and the cropped active tape at its box (546,116,129). Not checked: /admin/users in the browser (needs a dev login; credentials not exposed). Risk: none (static assets and their tests).
Checks at close: `tsc --noEmit` clean; `pnpm test:unit` 1088/1088; `pnpm test:render` 61/61.
