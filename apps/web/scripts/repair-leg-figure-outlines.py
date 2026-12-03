#!/usr/bin/env python3
"""Repair the leg silhouette where earlier asset edits erased it.

MP/Bermuda base figure (guide-mp-figure.png)
  Removing the leg distance boxes also wiped the outer calf-to-ankle outline of both
  legs. Each gap is bridged with a cubic Hermite curve that leaves the outline above
  and below the gap with its own position and slope, drawn in the outline's ink and
  width, composited with min() so no existing ink gets lighter. Isolated near-white
  dots left by the band removal on the foot are cleared.

MR leg pending overlays (mr-leg-right-tape-<station>-hide.png)
  The paper bands are painted over the outline, so a white patch leaves red ticks
  where the band met the silhouette. Each hide overlay is rebuilt over the filled
  overlay's footprint: every red-tinted pixel becomes paper or neutral ink in the
  share it mixed with the band, so a pending station shows the intact silhouette
  and toe line. A 4 px opaque copy of the base surrounds each cover so the browser's
  per-layer downscaling cannot bleed the band red through as pink lines.

MR leg base (mr-leg-right-base.png)
  Two stray red annotation arrows next to "Debajo de la rodilla" and the light-gray
  specks left on open paper next to the bands are cleared to paper.

Guarantees (the script aborts without writing if any fails):
  * MP: only pixels inside the gap windows or the isolated dots change, and none gets
    lighter except those dots; after the repair every gap row has outline ink.
  * MR: base + every hide overlay has no red or pink pixel left inside the leg zone;
    only red-tinted pixels are recoloured, the margin copies the base exactly, and the
    filled overlays are not modified. The base keeps no red outside the leg zone.

Usage (repo root):
  python3 apps/web/scripts/repair-leg-figure-outlines.py --format-refs apps/web/public/format-refs
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

OUTLINE_INK = 32  # core value of the MP silhouette stroke
OUTLINE_HALF_WIDTH = 0.85  # px; the MP stroke is ~1.7 px wide
INK_LUM = 140
SUPERSAMPLE = 8
TANGENT_ROWS = 8

# (x0, x1, y0, y1) windows in MP figure px around the erased outer ankle outline.
MP_GAP_WINDOWS = {
    "left": (405, 440, 1015, 1100),
    "right": (650, 690, 1015, 1100),
}
# Where isolated near-white dots may be cleared (legs and feet, Talla box excluded).
MP_DOT_ZONE = (330, 770, 900, 1240)  # x0, x1, y0, y1
MP_DOT_MIN, MP_DOT_MAX = 240, 252

MR_STATIONS = ["belowKnee", "calfMax", "calfStart", "aboveAnkle", "heelAnkle", "empeine", "toeRoot"]
MR_LEG_MAX_X = 290  # side arrows and labels live to the right of this column
MR_PINK_DELTA = 8
MR_FRINGE_ITERATIONS = 2
MR_BAND_LUM = 93.0  # luminance of the paper band red (226, 38, 27)
MR_INK_LUM = 32.0  # luminance of the silhouette ink
MR_STROKE_MAX = 90  # filled-cover pixels darker than this are its outline stroke
MR_MIN_STROKE_PX = 3
MR_STROKE_INK = 60  # mean tone of the anti-aliased 1 px outline next to the bands
# Opaque copy of the base around each hide cover: the browser resamples every layer on
# its own, and a cover edge right on the band would let the base red bleed as pink lines.
MR_EDGE_MARGIN = 4
MR_ARROW_TINT = 2  # faint pink fringe of the stray red arrows next to the labels
MR_SPECK_LUM = 235  # darker than paper
MR_SPECK_DARKEST = 120  # outline fragments are darker than any speck
MR_SPECK_INK = 100
MR_SPECK_MAX_PX = 4


def fail(message: str) -> None:
    print(f"abort: {message}", file=sys.stderr)
    sys.exit(1)


def row_center(lum: np.ndarray, y: int, x0: int, x1: int) -> float | None:
    ink = 255.0 - lum[y, x0:x1].astype(float)
    ink[ink < 255.0 - INK_LUM] = 0.0  # ignore paper and faint anti-aliasing
    if ink.sum() == 0:
        return None
    xs = np.arange(x0, x1, dtype=float)
    return float((xs * ink).sum() / ink.sum())


def find_gap(lum: np.ndarray, window: tuple[int, int, int, int]) -> tuple[int, int] | None:
    """First and last empty row of the outline inside the window, or None when intact."""
    x0, x1, y0, y1 = window
    empty = [y for y in range(y0, y1) if row_center(lum, y, x0, x1) is None]
    if not empty:
        return None
    return empty[0], empty[-1]


def fit_line(points: list[tuple[int, float]]) -> tuple[float, float]:
    ys = np.array([p[0] for p in points], dtype=float)
    xs = np.array([p[1] for p in points], dtype=float)
    slope, intercept = np.polyfit(ys, xs, 1)
    return float(slope), float(intercept)


def bridge_gap(lum: np.ndarray, window: tuple[int, int, int, int]) -> np.ndarray:
    """Coverage (0..1) of the stroke that closes the gap inside the window."""
    x0, x1, y0, y1 = window
    gap = find_gap(lum, window)
    coverage = np.zeros(lum.shape, dtype=float)
    if gap is None:
        return coverage
    top, bottom = gap
    # Skip the faded stroke ends next to the gap; they belong to the erased part.
    above = [(y, row_center(lum, y, x0, x1)) for y in range(top - 3 - TANGENT_ROWS, top - 3)]
    below = [(y, row_center(lum, y, x0, x1)) for y in range(bottom + 4, bottom + 4 + TANGENT_ROWS)]
    if any(c is None for _, c in above + below):
        fail(f"outline not found next to the gap {gap} in window {window}")
    slope_a, icpt_a = fit_line(above)  # type: ignore[arg-type]
    slope_b, icpt_b = fit_line(below)  # type: ignore[arg-type]
    ya, yb = float(top - 4), float(bottom + 4)
    xa, xb = slope_a * ya + icpt_a, slope_b * yb + icpt_b
    span = yb - ya

    s = SUPERSAMPLE
    h, w = y1 - y0, x1 - x0
    yy, xx = np.mgrid[0 : h * s, 0 : w * s]
    py = y0 + (yy + 0.5) / s
    px = x0 + (xx + 0.5) / s
    t = np.clip((py - ya) / span, 0.0, 1.0)
    h00, h10, h01, h11 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2
    curve_x = h00 * xa + h10 * slope_a * span + h01 * xb + h11 * slope_b * span
    slope = (
        (6 * t**2 - 6 * t) * xa
        + (3 * t**2 - 4 * t + 1) * slope_a * span
        + (-6 * t**2 + 6 * t) * xb
        + (3 * t**2 - 2 * t) * slope_b * span
    ) / span
    # Horizontal distance scaled to the normal distance of a near-vertical stroke.
    distance = np.abs(px - curve_x) / np.sqrt(1.0 + slope**2)
    inside = (distance <= OUTLINE_HALF_WIDTH) & (py >= ya) & (py <= yb)
    block = inside.reshape(h, s, w, s).mean(axis=(1, 3))
    coverage[y0:y1, x0:x1] = block
    return coverage


def repair_mp(path: Path) -> None:
    image = Image.open(path).convert("RGB")
    rgb = np.asarray(image).copy()
    lum = np.asarray(image.convert("L"))
    before = rgb.copy()

    coverage = np.zeros(lum.shape, dtype=float)
    for window in MP_GAP_WINDOWS.values():
        coverage = np.maximum(coverage, bridge_gap(lum, window))
    stroke = 255.0 - coverage * (255.0 - OUTLINE_INK)
    stroke_rgb = np.repeat(stroke[..., None], 3, axis=2)
    rgb = np.minimum(rgb.astype(float), stroke_rgb).round().astype(np.uint8)

    x0, x1, y0, y1 = MP_DOT_ZONE
    zone = lum[y0:y1, x0:x1]
    near_ink = ndi.minimum_filter(zone, size=7) < INK_LUM
    dots = (zone >= MP_DOT_MIN) & (zone <= MP_DOT_MAX) & ~near_ink
    rgb[y0:y1, x0:x1][dots] = 255

    changed = np.any(rgb != before, axis=2)
    allowed = np.zeros(lum.shape, dtype=bool)
    for wx0, wx1, wy0, wy1 in MP_GAP_WINDOWS.values():
        allowed[wy0:wy1, wx0:wx1] = True
    dot_mask = np.zeros(lum.shape, dtype=bool)
    dot_mask[y0:y1, x0:x1] = dots
    if np.any(changed & ~(allowed | dot_mask)):
        fail("MP repair touched pixels outside the gap windows")
    lighter = np.any(rgb > before, axis=2) & ~dot_mask
    if np.any(lighter):
        fail("MP repair made existing ink lighter")

    repaired_lum = np.asarray(Image.fromarray(rgb).convert("L"))
    for name, window in MP_GAP_WINDOWS.items():
        if find_gap(repaired_lum, window) is not None:
            fail(f"MP {name} outline still has a gap")

    if not changed.any():
        print("MP figure already repaired; nothing written")
        return
    Image.fromarray(rgb).save(path, optimize=True)
    print(f"MP figure: {int(changed.sum())} px repaired ({int(dots.sum())} dots cleared)")


def is_pink(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    return (r - g > MR_PINK_DELTA) & (r - b > MR_PINK_DELTA)


def unband(lum: np.ndarray) -> np.ndarray:
    # A red-tinted pixel mixes band red with paper (lighter than the band) or with ink
    # (darker). Paper mixes become paper; ink mixes become the same share of ink on
    # paper, which rebuilds the outline and the toe line with their own weight.
    ink_share = np.clip((MR_BAND_LUM - lum) / (MR_BAND_LUM - MR_INK_LUM), 0.0, 1.0)
    return np.round(255.0 - ink_share * (255.0 - MR_INK_LUM)).astype(np.uint8)


def find_mr_specks(rgb: np.ndarray, lum: np.ndarray, leg: np.ndarray) -> np.ndarray:
    """Light-gray dots left on open paper next to the bands (not outline fragments)."""
    red = is_pink(rgb)
    pending = np.where(red, unband(lum), lum)
    gray = (pending < MR_SPECK_LUM) & leg
    labels, count = ndi.label(gray, structure=np.ones((3, 3)))
    ink = ndi.binary_dilation((pending < MR_SPECK_INK) & leg, iterations=2)
    specks = np.zeros(gray.shape, dtype=bool)
    for index, region in enumerate(ndi.find_objects(labels), start=1):
        component = labels[region] == index
        if component.sum() > MR_SPECK_MAX_PX or pending[region][component].min() < MR_SPECK_DARKEST:
            continue
        if (ink[region] & component).any():
            continue
        specks[region] |= component
    return specks


def clean_mr_base(path: Path, leg: np.ndarray) -> None:
    base = np.asarray(Image.open(path).convert("RGB"))
    lum = np.asarray(Image.open(path).convert("L")).astype(float)
    arrows = is_pink(base) & ~leg
    r, g, b = (base[..., i].astype(int) for i in range(3))
    fringe = ndi.binary_dilation(arrows, iterations=1) & ~leg & (r - np.maximum(g, b) >= MR_ARROW_TINT)
    specks = find_mr_specks(base, lum, leg)
    cleared = arrows | fringe | specks
    if not cleared.any():
        print("MR base: already clean")
        return
    fixed = base.copy()
    fixed[cleared] = 255
    if (is_pink(fixed) & ~leg).any():
        fail("MR base still has red outside the leg after removing the arrows")
    Image.fromarray(fixed, "RGB").save(path, optimize=True)
    print(f"MR base: {int((arrows | fringe).sum())} arrow px and {int(specks.sum())} speck px cleared")


def repair_mr(folder: Path) -> None:
    base_path = folder / "mr-leg-right-base.png"
    shape = np.asarray(Image.open(base_path).convert("L")).shape
    leg = np.zeros(shape, dtype=bool)
    leg[:, :MR_LEG_MAX_X] = True
    clean_mr_base(base_path, leg)

    base = np.asarray(Image.open(base_path).convert("RGB"))
    base_lum = np.asarray(Image.open(base_path).convert("L")).astype(float)
    red = is_pink(base) & leg
    unbanded = unband(base_lum)
    filled_by_station = {
        station: np.asarray(Image.open(folder / f"mr-leg-right-tape-{station}-filled.png").convert("RGBA"))
        for station in MR_STATIONS
    }

    composite = base.astype(float)
    outputs: dict[str, np.ndarray] = {}
    for station in MR_STATIONS:
        filled = filled_by_station[station]
        opaque = filled[..., 3] > 0
        band = ndi.binary_dilation(opaque, iterations=MR_FRINGE_ITERATIONS) & red
        # Where the band hid the outline completely, the filled cover's 1 px outline stroke
        # restores it. Its isolated edge dots are dropped: on paper they read as a dotted line.
        stroke = opaque & (filled[..., :3].max(axis=2) < MR_STROKE_MAX)
        labels, count = ndi.label(stroke, structure=np.ones((3, 3)))
        sizes = ndi.sum(stroke, labels, index=np.arange(1, count + 1))
        stroke = np.isin(labels, np.flatnonzero(sizes >= MR_MIN_STROKE_PX) + 1)
        gray = np.where(red, unbanded, base_lum.astype(np.uint8))
        gray = np.where(stroke, np.minimum(gray, MR_STROKE_INK), gray)
        cover = band | stroke
        hide = np.zeros(filled.shape, dtype=np.uint8)
        hide[cover] = np.stack([gray[cover]] * 3 + [np.full(int(cover.sum()), 255, np.uint8)], axis=1)
        # The margin never reaches another station's band or cover, which keep their own state.
        others = np.zeros(cover.shape, dtype=bool)
        for other, other_filled in filled_by_station.items():
            if other != station:
                others |= other_filled[..., 3] > 0
        others = ndi.binary_dilation(others, iterations=1)
        margin = ndi.binary_dilation(cover, iterations=MR_EDGE_MARGIN) & ~cover & ~red & ~others
        hide[margin, :3] = base[margin]
        hide[margin, 3] = 255
        outputs[station] = hide
        alpha = hide[..., 3:4].astype(float) / 255.0
        composite = composite * (1 - alpha) + hide[..., :3].astype(float) * alpha

    leftover = is_pink(composite.round().astype(np.uint8)) & leg
    if leftover.any():
        ys, xs = np.nonzero(leftover)
        fail(f"MR pending figure still has {leftover.sum()} red/pink px, e.g. at ({xs[0]}, {ys[0]})")

    for station, hide in outputs.items():
        Image.fromarray(hide, "RGBA").save(folder / f"mr-leg-right-tape-{station}-hide.png", optimize=True)
    print(f"MR hide overlays rebuilt: {len(outputs)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--format-refs", type=Path, required=True)
    args = parser.parse_args()
    repair_mp(args.format_refs / "guide-mp-figure.png")
    repair_mr(args.format_refs)


if __name__ == "__main__":
    main()
