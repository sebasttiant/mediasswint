# Admin profiles module (profiles, password, admin UI)

Objective: Fix the admin module so profiles (Lectura / Edición / Admin), password change and overall layout are clear and usable — not ugly stacked mini-forms.
Branch: `feat/admin-profiles-module` (from `origin/main` at `d3c8d83`)
Delivery: ask-on-risk
Test runner: `node --import tsx --test` under `apps/web`; typecheck `tsc --noEmit`; eslint on touched files. Risk items (auth/permissions/migration) get an independent verifier at the end.

## Specs

- S1: User: "listo mejoremos esos perfiles eos le fdaltga mucho y no esta rreglemos todo el modul ode adin perfiles cambio de ocntraseña y demas y organzia eso que nose vea feo"
- S2: Prior paused decision (Engram admin/editable-profiles-plan): editable profiles Lectura / Edición / Admin; Admin = full and not reducible; Edición = current STAFF defaults; Lectura = modules visible, no write permissions. Bring module selection into create user as well.
- S3: Organize the edit-user UI so name, password, role/profile, access and status are clear sections (not five competing submit buttons fighting for space). Password change must be optional, with confirm field, and must not use a misleading "required" input when empty means "leave unchanged".
- S4: Admin landing and users list stay band-headered and look coherent with the rest of the app (brand red / navy). No change to measurement figure geometry.
- S5: Existing ADMIN/STAFF role security boundaries stay enforced server-side. Profile presets must not grant `admin` module to non-ADMIN role users.
- S6: Assumption for first delivery slice: ship named profile **presets** (Lectura / Edición / Admin) that apply modules/permissions in create + edit, plus the UI reorg and password UX. A DB-backed editable "Perfiles" screen (additive migration) follows in a later task on this same feature if still needed after the presets land. Marked as assumption from "lo mejor y menos complejo" pattern the user preferred on cashbox.

## Tasks

- T1 [S3,S4,S5] — Reorganize EditUserModal + password UX (confirm, optional) + polish users list chrome — route: inline — status: done — evidence: EditUserModal sections + password confirm; modal scroll; users help card
- T2 [S1,S2,S5] — Profile presets Lectura/Edición/Admin in `lib/access` + wire into create + edit ("Usar perfil") including create-user module pickers — route: inline — status: done — evidence: lib/access/profiles.ts + access-profiles tests; create/edit profile chips; Lectura applied on create
- T3 [S1,S2] — (Follow-up) DB AccessProfile + Perfiles screen + User.profileId migration — route: inline — status: pending — Risk: item 1+2 (migration + auth) — only after T1–T2 verified
- T4 — Independent verifier for auth/permission behavior after T2 (and T3 if done) — route: delegated verifier — status: done — evidence: S3/S5/S6 PASS; 80/80 auth suite; tsc clean; added Lectura create-path regression tests

## Log

- L1: User (verbatim, 2026-12-05): "listo mejoremos esos perfiles eos le fdaltga mucho y no esta rreglemos todo el modul ode adin perfiles cambio de ocntraseña y demas y organzia eso que nose vea feo"
- L2: 2026-12-05 — Resumed paused Engram plan. First slices are UI + presets (S6 assumption) to unblock "no se vea feo" without waiting on migration; T3 remains for true editable DB profiles.

- L3: 2026-12-05 — T1+T2 shipped as presets (S6). T3 DB Perfiles screen still pending. Risk so far: item 2 (password/access UI); server actions still re-authorize ADMIN.
- L4: 2026-12-05 — T4 verifier PASS (S3/S5/S6). Non-blocking gap closed with Lectura create-path tests. Shipping presets slice; T3 deferred.
