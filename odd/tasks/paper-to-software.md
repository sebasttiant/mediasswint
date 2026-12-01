# Paper → software (eliminate printed formats)

Objective: Make MEDIASSWINT replace printed Medias Elásticas measurement forms — same logic, official brand, faster than paper.
Branch: `feat/ux-modern-impact`
Sources: `MEDIASSWINTERNO/formatos_tomas_de_medidas`, `MEDIASSWINTERNO/MEJORAS`

## Specs

S1: Official logo (`newlogo mail.jpg`) in shell/login/preview — not invented monogram.
S2: Active measurement highlight = brand-red tape on the limb/section only (format style), never a decorative full-width stripe.
S3: Guide/demo explains what/how/which body part; loads only the relevant zone view.
S4: Format inventory from gerencia doc: 8 printed formats / 43 refs — complete drawings progressively (Máscara done, MP in progress, MR/Muslo/Chaqueta/Guante/Muñón pending).
S5: Assets under `apps/web/public/brand/` and `apps/web/public/format-refs/` for editable SVG evolution.

## Tasks

- T1 [S1] — Wire official logo BrandLockup — route: inline — status: done
- T2 [S2] — BodyHighlight active zone brand red + tape ticks — route: inline — status: done
- T3 [S3] — Dashboard guide uses real BodyHighlight zones per section — route: inline — status: done
- T4 [S4,S5] — Trace format figures to editable SVGs (MR leg, MP, arms, head) — route: inline — status: pending
- T5 [S4] — MR 13 vs 15 measures product decision — blocked on gerencia

## Log

L1: User: software must be as clear as paper formats, fast/optimal, eliminate paper; review formatos + MEJORAS.
L2: 2026-11-20 — Logo + format page refs imported; guide uses BodyHighlight (legs/arms/head); red tape bands.
L3: User: first load black is wrong; cintura must use MP format not leg zone; use PDF images; organize like paper (MR clear).
L4: 2026-11-20 — Welcome panel light/white + official logo; guide tabs MR/MP/Brazos/Máscara with real format-refs PNGs.
L5: User: examples must NOT show full paper form header (fecha/nombre/cédula); only medidas + cómo.
L6: 2026-11-20 — Guide uses cropped guide-*.png (measure+how only); figcaption clarifies no patient sheet.
L7: User: example is ONLY how-to measure; then take into app with fields/limits.
L8: 2026-11-20 — Crops drop WhatsApp/contact footer; CTA “Ir a medir en la app” → /patients.
