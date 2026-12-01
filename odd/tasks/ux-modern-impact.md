# UX modern impact (keep essence)

Objective: Elevate MEDIASSWINT to feel modern and more usable without rewriting clinical workflows — keep brand red `#b30303`, navy shell, Spanish copy, and measurement modules. Deliver Everfit-quality in-app help + visual language upgrade.
Branch: `feat/ux-modern-impact`
Delivery: ask-on-risk
Test runner: `pnpm --filter @mediasswint/web test:unit` (+ typecheck/lint)

## Specs

S1: Replace Inter/Inter Tight with distinctive fonts (body + display) via `next/font`; keep JetBrains Mono; brand red and existing Tailwind semantic tokens remain the identity.
S2: App shell canvas gains subtle clinical atmosphere (soft brand/clinical washes) while sidebar stays navy; no cream/terracotta Everfit clone, no purple-on-white AI default.
S3: Add in-app help at `/help` with Everfit-style screen sections (annotated mock + explanation) covering Dashboard, Pacientes, Mediciones, Operaciones, Caja — Spanish, progressive disclosure, TOC.
S4: Sidebar + active-route resolution + command palette expose Ayuda/Manual linking to `/help`.
S5: Existing navigation labels/hrefs for dashboard/patients/measurements/operations/finance and admin gating remain intact.

## Tasks

- T1 [S1,S2] — Typography + shell atmosphere — route: inline — status: done — evidence: Manrope + Source Serif 4; body washes; navy sidebar tokens
- T2 [S3,S4,S5] — `/help` guide + nav/palette wiring + unit tests — route: inline — status: done — evidence: unit 15/15 nav+help; typecheck OK

## Log

L1: User: "si sigamos mejorala en general que sea mas funcional que sea mejor que sea moderna que sea algo que impacte sin perder la esencia"
L2: 2026-11-20 — Foundation on main `d8b8edf`. Phase 2 starts as holistic UX impact (manuals + visual), not a binary manuals-vs-figures fork.
L3: 2026-11-20 — Implemented on `feat/ux-modern-impact`: fonts (no Inter), shell atmosphere, `/help` Everfit-style guide, Ayuda in Principal + Ctrl+K. Essence kept: brand red, navy shell, clinical flows.
L4: User: "sin perder lo bueno que ya tenemos y que siempre quede facil y 100% responsive y facil de usar para señoras de edad y cualquier que tome medidas segun los modelos" — harden help for large type, tap targets, text-first mobile, measurement copy tied to garment models.
L5: User: keep measurement ranges from gerencia meeting — not exaggerated. Evidence: REUNION Q6 (cefálico ≤65, largo ≤30, cuello ≤70; warn+allow). Code still has 0.1–200/300 — pending fix outside pure UX slice or as next task.
L6: 2026-11-20 — Applied clinical ranges via `lib/measurement-ranges.ts` (single source). Máscara/Mentonera use meeting caps; MP/compression use body ≤150, segments ≤30, limb lengths ≤120, weight ≤250. Unit tests green. Note: save still hard-blocks out-of-range (warn+allow from meeting not implemented yet).
L7: User: integrate typography/image + improve dashboard a lot; show locally before authorizing UX upload. Do NOT use heavy Docker pulls for preview.
L8: 2026-11-20 — Dashboard welcome hero (anatomy SVG) + quick actions + KPI hierarchy; local preview `/ux-preview` via host `next dev :3133` (middleware public); no Docker.
L9: User: still ugly/old-PHP; guía must show example image; blue border unnecessary. Note: VPS screenshot was still pre-UX dashboard.
L10: 2026-11-20 — Pass 2: navy hero + head-female.png example panel; remove cyan washes; ring cards; red active nav (no side rail); flatter metrics/timeline.
L11: User: white layer disliked; main example must be full body + tape points; Ver más ejemplos → sections; content too centered — use more page width, keep responsive.
L12: 2026-11-20 — Pass 3: MeasurementGuideExample (body primary + tape bands/labels; sections Cuerpo/Cabeza/Torso/Extremidades); shell max-w-[96rem].
L13: User: likes palette/structure; logos/icons/buttons still ugly — polish chrome.
L14: 2026-11-20 — Pass 4: BrandMark/Lockup, pill buttons (+ghost/lg), nav icon wells, richer quick-action tiles, login+preview brand.
L15: User: body map blue stripe horrible — must read as red measuring tape like formats; use official Medias Elásticas logo/colors. No official logo file in repo.
L16: 2026-11-20 — BodyHighlight zone/legend/glow/side labels → brand red #b30303 + tape tick dashes + point badge; measurement logic untouched.
