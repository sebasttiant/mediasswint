# MR interactive format (paper → software)

Objective: Media a la rodilla capture uses an interactive SVG like the printed form — red tape bands + distance markers — with real fields and cm limits. Logo official only.
Branch: `feat/ux-modern-impact`
Delivery: ask-on-risk · Test runner: `pnpm --filter web test` (node:test) + render tests

## Specs

S1: User: "si pero igual de bonito y interactivo… sube el logo tal cual no le agregues nada mas y organiza los espacio dale hagamos eso"
S2: User: examples must not show full paper header; only medidas y cómo
S3: User: "y esto es solo com ose mide y ya y luego lleva a la app con las medidas y los limetes y todo"
S4: MR paper stations (per leg): 7 circumferences (belowKnee, calfMax, calfStart, aboveAnkle, heelAnkle, footDorsum/empeine, toeRoot) + 6 intermediate distances = 13 per leg × 2 sides.
S5: Wire MR/MRD/MRI/MRC garment refs to dedicated `mr-v1` template (not generic compression-v1).
S6: BrandLockup uses official logo image only — no invented monogram additions.

## Tasks

- T1 [S2,S3] — Guide example how-only + CTA to app — route: inline — status: done
- T2 [S6] — Logo tal cual (BrandLockup full/compact = official PNG) — route: inline — status: done
- T3 [S4,S5] — `mr-template` + resolver + sync + completion — route: inline — status: done
- T4 [S1,S4] — Interactive MrGuide SVG + shell layout + field strip — route: inline — status: done
- T5 [S1] — Wire MeasurementShell + ux-preview + focused tests — route: inline — status: done

## Log

L1: User authorized MR interactive SVG like paper, official logo only, organize spaces.
L2: User: guide must not show patient header; only medidas + cómo.
L3: User: example is only how-to; then into app with measures and limits.
L4: 2026-11-20 — Guide crops + CTA shipped; starting T2–T5.
L5: User: SVG must match format images — clear, easy, functional, no complications.
L6: 2026-11-20 — mr-v1 (26 fields), MrGuide red tapes, shell wired for MR/MRD/MRI/MRC; preview on /ux-preview; tests pass.
L7: User: first screen is only example/dashboard; then patients (already designed) — validate, don’t modify for sport.
L8: 2026-11-20 — Confirmed patients create + measurement context already cover demographics/garment; removed invented flow card from ux-preview; left patients untouched.
L9: User: measurement — remove Nota box; put values inside respective cuadros; figure must be the large center not a small side figure.
L10: 2026-11-20 — MrGuide: values in boxes, Nota removed + footer crop; MrShellLayout figure-first (~1.65fr) + active value bar. Preview: /ux-preview/measure.
L11: User: likes it — improve so overlays don’t crush the figure; keep beautiful + responsive.
L12: 2026-11-20 — Softer thin tapes on-leg only; smaller cuadros aligned to paper; pending distances as dots; figure max-h; sticky active bar; xl grid.
L13: User: previous look was better — revert; only adjust the crush/overlap.
L14: 2026-11-20 — Restored prior stronger guide/shell; kept only leader/tape inset so cuadros are not pressed.
L15: User: me encantó — adjust lettering so nothing overlaps; same for the other leg; if right leg show "lado derecho", if left "lado izquierdo"; align letters and sizes.
L16: 2026-11-20 — Bare underlay `mr-legs-bare.png` (silhouettes only); SVG draws matching labels/fonts both sides + "lado derecho"/"lado izquierdo"; label X from box + gap. Preview: /ux-preview/measure.
L17: User: "lo dañaste" — aggressive bare wipe / dual labels broke the figure.
L18: 2026-11-20 — Restored intact `mr-legs-measure.png`; only mask paper “Pierna…” → “lado derecho”/“lado izquierdo”; station labels stay on paper art; tapes + cuadros unchanged.
L19: User: names/details overlapping — “así no”.
L20: 2026-11-20 — SVG masks clear paper boxes+labels (not silhouettes); redraw compact labels after cuadros with LABEL_GAP; cover paper distance boxes; lado derecho/izquierdo kept.
L21: User: don’t cover text; organize measurement spacing; easy/structured; less scrolling.
L22: 2026-11-20 — Stop masking/redrawing station labels (paper text stays); smaller cuadros left of labels; field strip grouped Lado derecho/izquierdo → Contornos/Distancias compact rows.
L23: User: formato tal cual; poder llenar los espacios; que funcione; revisar archivos. Rejected overlaid SVG tapes (“está horrible”).
L24: 2026-11-30 — MrGuide rewritten: intact `mr-legs-measure.png` only; number inputs on measured empty-cuadro hitboxes (26); no SVG tapes/masks/labels. Shell + preview wire `onValueChange`.
L25: User: numbers only in label cuadros; red border only while measuring then next; internal on-leg boxes are separation only; one leg for now.
L26: 2026-11-30 — Crop `mr-leg-right-measure.png`; 7 right contorno inputs only; no distance hitboxes; red ring only when active; advance on blur/Enter.
L27: User: one measure per leg (derecha | izquierda); don’t crop spacing; optimize for phone/tablet filling.
L28: 2026-11-30 — Leg tabs; padded right/left figures; contornos per leg; sticky large active input; bigger touch targets.
L29: User: don’t crop letters; adjust red tape.
L30: 2026-11-30 — Right figure = complete user asset; wider left crop; inputs stay on cuadros only; active red tape overlay on leg station.
L31: User: red line only while filling, hide otherwise; interactive; stay inside leg borders; pretty/stable/organized. Clarified: software draws red (not from paper).
L32: 2026-11-30 — Quiet underlays (`mr-leg-*-quiet.png`); per-station software tape spans clipped inside silhouette; tape visible only for active marker.
L33: User: me gustó pero hazlo mucho mejor.
L34: 2026-11-30 — Measuring-tape look (ticks/end caps + appear anim); leg tap targets; progress dots; auto-start first empty; sticky “Paso N/7 · cinta activa”; filled cuadro mint ring.
L35: User: last two tapes (empeine, toeRoot) were horizontal — must be diagonal; don’t follow internal line; don’t overpass cuadros/outline. Both legs.
L36: 2026-11-30 — Foot stations use SVG diagonal tape endpoints (~-32°); calf stays horizontal; clear of outline and on-leg boxes.
L37: User: red must fill the entire dotted guide line (full span), like the original measure image — not a short segment.
L38: 2026-11-30 — HIT_BOXES tape spans lengthened to full quiet/paper dotted guides (calf horizontal from measure red; foot diagonals edge-to-edge); thicker tape stroke; heelAnkle slight diagonal.
L39: User: no new left-leg image — reuse the good figure; omit lateral “Pierna derecha” (tabs already name the leg).
L40: 2026-11-30 — Both sides use `mr-leg-right-quiet.png`; wiped vertical label on that PNG; left HIT_BOXES clone right geometry.
L41: User: cinta must not pass the leg contour/border.
L42: 2026-11-30 — Inset tape endpoints inside silhouette; diagonal butt caps stroke 8; calf horizontals slightly inset.
L43: User: mejor pero sigue fallando — tapes too short; heel/empeine/toeRoot wrong; asked to review/validate against code.
L44: 2026-11-30 — Restored measure.png paper-red endpoints; diagonal ActiveTape = rotated CSS band (same as calf) for exact chord length.
L45: User: stop inventing/damaging contour — use original image, hide reds, show on focus per field; when all fields filled leave red marked; interactive/intuitive. Also: wire like original software mapping — don’t invent CSS/SVG tapes.
L46: 2026-11-30 — Rebuilt quiet via cv2 inpaint from measure (0 outline miss); wiped Pierna derecha; exported per-station paper-red PNG overlays. MrGuide: removed CSS ActiveTape; maps station → `mr-leg-right-tape-*.png` over quiet; show on active/filled; all 7 stay when side complete. Verified DOM: no inventedCssTape; 1 tape on focus; 7 when filled.
L47: User: don’t damage leg border; measuring stays red; selected/filled another color — ask suggestion (mint).
L48: 2026-11-30 — Inset paper tapes inside silhouette; active=paper red, filled=mint #0f766e matching cuadro; PAPER_TAPE_FILLED_SRC + tone prop.
L49: User: fix borders (tape past outline) and gray borders that look bad.
L50: 2026-11-30 — Mount outline PNG above tapes; stronger per-row inset; scrub quiet ghosts; pending cuadros opaque white + #cbd5e1 (no translucent gray).
L51: User: borders of the leg still erased where tapes cross.
L52: 2026-11-30 — Reconstruct continuous L/R silhouette from dark∪red endpoints; stamp into quiet+outline; tapes inset under outline (paper7).
L53: User: lo dañaste vs el original (clean outline + paper reds inside).
L54: 2026-11-30 — Reverted heavy reconstruct. Quiet = measure minus chromatic red + 1px black at red endpoints; outline = original neutral ink on top; solid paper tapes. paper11.
L55: User: no veo que mejore (borders still broken with quiet approach).
L56: 2026-11-30 — New model: intact measure base; hide PNGs for pending; mint for filled; active = uncovered original paper red. paper12.
L57: User: excelente; remove burned-in “Pierna derecha”; what else to improve.
L58: 2026-11-30 — Wiped label only (paper14); soft range hint: warn amber + allow Enter/next; save still hard-validates (`measurement-range-hint.ts` + coach panel).
