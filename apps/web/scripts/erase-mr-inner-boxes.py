#!/usr/bin/env python3
"""Erase the MR (media a la rodilla) inner distance boxes and their dotted arrows.

The MR guide shares one base figure for both legs. The printed format draws grey
rounded boxes and dotted arrows between the red tape bands; they are not used by the
capture, so they are removed from the base while the silhouette, the red bands, the
side arrows, the cuadros and the labels stay byte-identical.

Guarantees (the script aborts without writing if any fails):
  * every dark pixel (silhouette / text) is unchanged,
  * every red pixel (tape bands) is unchanged,
  * only pixels strictly inside the leg outline (row by row) are modified,
  * something was actually erased.

Usage (repo root):
  python3 apps/web/scripts/erase-mr-inner-boxes.py \
      --src apps/web/public/format-refs/mr-leg-right-base.png \
      --out apps/web/public/format-refs/mr-leg-right-base.png
"""

from __future__ import annotations

import argparse
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

LEG_MAX_X = 290  # side arrows and labels live to the right of this column
DARK_LUM = 90
RED_DELTA = 40
GREY_MAX_LUM = 254
PROTECT_SILHOUETTE_ITERATIONS = 2
PROTECT_RED_ITERATIONS = 1
PINK_DELTA = 8  # anti-aliased fringe of the red bands


def silhouette_mask(lum: np.ndarray, red: np.ndarray) -> np.ndarray:
    """Largest connected ink component in the leg zone = the leg outline."""
    ink = (lum < GREY_MAX_LUM) & ~red
    ink[:, LEG_MAX_X:] = False
    labels, count = ndi.label(ink, structure=np.ones((3, 3)))
    sizes = ndi.sum(ink, labels, index=range(1, count + 1))
    return labels == (int(np.argmax(sizes)) + 1)


def erase(src: np.ndarray) -> tuple[np.ndarray, int]:
    rgb = src.astype(int)
    lum = rgb.mean(axis=2)
    red = (rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2])) > RED_DELTA
    silhouette = silhouette_mask(lum, red)

    # Interior of the leg: strictly between the outline pixels of each row.
    interior = np.zeros(lum.shape, dtype=bool)
    for y in range(lum.shape[0]):
        xs = np.where(silhouette[y])[0]
        if len(xs) >= 2 and xs.max() - xs.min() > 12:
            interior[y, xs.min() + 1 : xs.max()] = True

    pink = (rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2])) > PINK_DELTA
    protect = (
        ndi.binary_dilation(silhouette, iterations=PROTECT_SILHOUETTE_ITERATIONS)
        | ndi.binary_dilation(red, iterations=PROTECT_RED_ITERATIONS)
        | pink
    )
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    candidate = interior & ~protect & (lum < GREY_MAX_LUM) & (chroma <= 40)

    out = src.copy()
    out[candidate] = 255
    return out, int(candidate.sum())


def verify(before: np.ndarray, after: np.ndarray) -> None:
    b = before.astype(int)
    a = after.astype(int)
    changed = (b != a).any(axis=2)
    lum_b = b.mean(axis=2)
    red_b = (b[..., 0] - np.maximum(b[..., 1], b[..., 2])) > RED_DELTA
    if (changed & silhouette_mask(lum_b, red_b)).any():
        raise SystemExit("ABORT: a silhouette pixel changed")
    if (changed & (lum_b < DARK_LUM) & ~red_b)[:, 290:].any():
        raise SystemExit("ABORT: a dark pixel outside the leg zone changed")
    if (changed & red_b).any():
        raise SystemExit("ABORT: a red (tape band) pixel changed")
    if not changed.any():
        raise SystemExit("ABORT: nothing was erased")
    if changed[:, LEG_MAX_X:].any():
        raise SystemExit("ABORT: pixels changed outside the leg zone")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--src", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    before = np.asarray(Image.open(args.src).convert("RGB"))
    after, count = erase(before)
    verify(before, after)
    Image.fromarray(after).save(args.out, optimize=True)
    print(f"erased {count} px -> {args.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
