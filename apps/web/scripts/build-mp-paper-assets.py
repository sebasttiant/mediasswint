#!/usr/bin/env python3
"""
Build the MP/Bermuda paper guide assets from the editable CorelDRAW export.

Sources of truth:
  - the CDR exported to SVG with Inkscape: vector geometry (cuadros, red bands, outline)
  - the printed PDF: the figure's rótulos and dimension text, rasterized at the page's own scale

Outputs (written to apps/web/public/format-refs and the measurements _components folder):
  - guide-mp-figure.png                 base figure: paper crop with the red bands removed
  - mp-tape-<side>-<station>-<tone>.png  per-leg overlays, tone: active (paper red) | filled (mint)
  - mp-bermuda-paper-geometry.ts        hit boxes derived from the cuadro geometry

A station with no overlay is pending: its band is simply not drawn over the base.

Run:
  python3 apps/web/scripts/build-mp-paper-assets.py \
    --svg <export of the CDR, e.g. 18oct.svg> \
    --pdf "<printed form, Formato Toma de medidas Bermuda y MP 2024 18oct.pdf>"

Export the CDR first with:
  inkscape "<file>.CDR" --export-type=svg --export-filename=<file>.svg

Then restore the outer ankle outline that the distance-box removal erases, and crop
the tape overlays to their band (the guide positions them from the generated boxes):
  python3 apps/web/scripts/repair-leg-figure-outlines.py --format-refs apps/web/public/format-refs
  python3 apps/web/scripts/crop-mp-tape-overlays.py --format-refs apps/web/public/format-refs \
    --out "apps/web/app/patients/[id]/measurements/new/_components/mp-bermuda-tape-boxes.ts"
"""

from __future__ import annotations

import argparse
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SVG_NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG_NS)
ET.register_namespace("inkscape", "http://www.inkscape.org/namespaces/inkscape")
ET.register_namespace("sodipodi", "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd")
ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")

# Figure crop in page points (x0, y0, x1, y1): excludes the how-to column, the header
# fields, the "Nota" paragraph and the WhatsApp footer.
CROP = (220.0, 201.0, 586.0, 662.0)
PX_PER_PT = 3  # 216 dpi; the printed page is vector, so this is the paper's own scale
MIDLINE_X = 402.0  # boundary between the left and right legs, in pt
# Raster zone (y0, y1, x0, x1) in figure px that holds the leg distance boxes, between the
# outer label columns (x<300 and x>790) and below the "10 cm" marks; excludes the Talla box.
LEG_ZONE_PX = (500, 1100, 330, 770)
DISTANCE_BOX_COUNT = 12

STATIONS = [
    "waist", "hip", "groin", "belowGroin10", "midThigh", "knee", "belowKnee",
    "calfMax", "calfStart", "aboveAnkle", "heelAnkle", "toeRoot", "footDorsum",
]

# Red band paths per station, read from the 18oct CDR export. "shared" bands cross the
# body midline and are clipped per leg. The coverage check below fails if a red path
# inside the crop is not listed here.
BANDS: dict[str, dict[str, list[str]]] = {
    "waist": {"shared": ["path9"]},
    "hip": {"shared": ["path10"]},
    "groin": {"left": ["path20"], "right": ["path21"]},
    "belowGroin10": {"left": ["path19"], "right": ["path11"]},
    "midThigh": {"left": ["path22"], "right": ["path23"]},
    "knee": {"left": ["path12"], "right": ["path2"]},
    "belowKnee": {"left": ["path13"], "right": ["path3"]},
    "calfMax": {"left": ["path14"], "right": ["path4"]},
    "calfStart": {"left": ["path25"], "right": ["path24"]},
    "aboveAnkle": {"left": ["path15"], "right": ["path5"]},
    "heelAnkle": {"left": ["path16"], "right": ["path6"]},
    "toeRoot": {"left": ["path17", "path18"], "right": ["path7", "path8"]},
    "footDorsum": {},
}

RED_FILLS = ("#e5261e", "#f08281", "#ef7b5b")
CUADRO_STROKE = "#9c9e9f"
CUADRO_W, CUADRO_H = 28.9, 23.2
TOLERANCE = 1.5
FILLED_COLOR = "#0f766e"


@dataclass(frozen=True)
class Box:
    id: str
    x: float
    y: float
    w: float
    h: float

    @property
    def cx(self) -> float:
        return self.x + self.w / 2

    @property
    def cy(self) -> float:
        return self.y + self.h / 2


def query_boxes(svg: Path) -> dict[str, Box]:
    """Inkscape reports px at 96 dpi; the page uses pt (px * 0.75)."""
    out = subprocess.run(
        ["inkscape", "--query-all", str(svg)],
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    boxes: dict[str, Box] = {}
    for line in out.splitlines():
        parts = line.strip().split(",")
        if len(parts) < 5:
            continue
        ident, *vals = parts
        x, y, w, h = (float(v) * 0.75 for v in vals[:4])
        boxes[ident] = Box(ident, x, y, w, h)
    return boxes


def inside_crop(box: Box) -> bool:
    x0, y0, x1, y1 = CROP
    return box.x >= x0 - 0.5 and box.y >= y0 - 0.5 and box.x + box.w <= x1 + 0.5 and box.y + box.h <= y1 + 0.5


def fill_of(elem: ET.Element) -> str:
    m = re.search(r"fill:\s*(#[0-9a-fA-F]{6})", elem.get("style", ""))
    return m.group(1).lower() if m else ""


def stroke_of(elem: ET.Element) -> str:
    m = re.search(r"stroke:\s*(#[0-9a-fA-F]{6})", elem.get("style", ""))
    return m.group(1).lower() if m else ""


def set_crop_viewbox(root: ET.Element) -> None:
    x0, y0, x1, y1 = CROP
    root.set("viewBox", f"{x0} {y0} {x1 - x0} {y1 - y0}")
    root.set("width", f"{x1 - x0}pt")
    root.set("height", f"{y1 - y0}pt")


def export_svg_png(tree: ET.ElementTree, out_png: Path, workdir: Path, name: str) -> None:
    svg_path = workdir / f"{name}.svg"
    tree.write(svg_path, encoding="utf-8", xml_declaration=True)
    subprocess.run(
        [
            "inkscape",
            str(svg_path),
            "--export-type=png",
            f"--export-dpi={72 * PX_PER_PT}",
            "--export-background-opacity=0",
            f"--export-filename={out_png}",
        ],
        check=True,
        capture_output=True,
    )


def copy_tree(source: ET.ElementTree) -> ET.ElementTree:
    return ET.ElementTree(ET.fromstring(ET.tostring(source.getroot())))


def keep_only(tree: ET.ElementTree, ids: set[str]) -> ET.Element:
    root = tree.getroot()
    set_crop_viewbox(root)
    for child in list(root):
        if child.tag != f"{{{SVG_NS}}}path" or child.get("id") not in ids:
            root.remove(child)
    return root


def clip_to_side(root: ET.Element, side: str) -> None:
    """Restrict every remaining path to one leg (waist and hip bands cross the midline)."""
    x0, y0, x1, y1 = CROP
    left, right = (x0, MIDLINE_X) if side == "left" else (MIDLINE_X, x1)
    defs = ET.Element(f"{{{SVG_NS}}}defs")
    root.insert(0, defs)
    clip = ET.SubElement(defs, f"{{{SVG_NS}}}clipPath", {"id": f"mp-clip-{side}"})
    ET.SubElement(clip, f"{{{SVG_NS}}}rect", {
        "x": str(left), "y": str(y0), "width": str(right - left), "height": str(y1 - y0),
    })
    for child in root:
        child.set("clip-path", f"url(#mp-clip-{side})")


def paper_crop(pdf: Path, workdir: Path) -> Image.Image:
    """Rasterize the printed form at the paper's scale and crop the figure."""
    x0, y0, x1, y1 = CROP
    out_prefix = workdir / "paper"
    subprocess.run(
        [
            "pdftoppm", "-r", str(72 * PX_PER_PT), "-singlefile", "-png",
            "-x", str(round(x0 * PX_PER_PT)), "-y", str(round(y0 * PX_PER_PT)),
            "-W", str(round((x1 - x0) * PX_PER_PT)), "-H", str(round((y1 - y0) * PX_PER_PT)),
            str(pdf), str(out_prefix),
        ],
        check=True,
        capture_output=True,
    )
    return Image.open(f"{out_prefix}.png").convert("RGB")


def whiten_bands(paper: Image.Image) -> Image.Image:
    """
    Remove every red band from the printed crop so the base is the empty figure.

    The bands are then drawn only from the CDR vectors, which are the editable master.
    The printed bands sit a few points away from the CDR in places (e.g. left groin:
    print y≈327–333, CDR y≈331–337), so keeping the print's red would double them.
    The crop holds no other red: the header logo and the how-to illustrations are outside it.
    """
    pixels = np.asarray(paper).astype(np.int16)
    red = pixels[:, :, 0] - np.maximum(pixels[:, :, 1], pixels[:, :, 2]) > 12
    pixels[red] = 255
    return Image.fromarray(pixels.astype(np.uint8), "RGB")


def erase_distance_boxes(paper: Image.Image) -> tuple[Image.Image, int]:
    """
    Remove the 12 inner distance boxes (6 per leg) from the printed raster.

    They have no label and no input, so the figure does not need them. The printed boxes
    are not where the CDR rectangles are (they are wider and offset by a few points), so
    they are found in the raster: light grey outline components of box size inside the leg
    zone. Only those pixels are cleared, plus a 2 px halo; the leg outline is near-black
    and stays intact.
    """
    pixels = np.asarray(paper).astype(np.int16)
    lum = pixels.mean(axis=2)
    chroma = pixels.max(axis=2) - pixels.min(axis=2)
    y0, y1, x0, x1 = LEG_ZONE_PX
    zone = np.zeros(lum.shape, dtype=bool)
    zone[y0:y1, x0:x1] = True
    grey = (lum >= 90) & (lum <= 215) & (chroma <= 25) & zone
    labels, count = ndimage.label(grey, structure=np.ones((3, 3)))
    accepted = []
    for index, region in enumerate(ndimage.find_objects(labels), start=1):
        if region is None:
            continue
        height = region[0].stop - region[0].start
        width = region[1].stop - region[1].start
        area = int((labels[region] == index).sum())
        if 30 <= width <= 140 and 25 <= height <= 120 and area / (width * height) < 0.35:
            accepted.append(index)
    if len(accepted) != DISTANCE_BOX_COUNT:
        raise SystemExit(f"expected {DISTANCE_BOX_COUNT} distance boxes in the raster, found {len(accepted)}")

    original = pixels.copy()
    mask = np.isin(labels, accepted)
    # Never touch anything next to the near-black silhouette, so its anti-aliased edge survives.
    protect = ndimage.binary_dilation(lum < 90, iterations=2)
    mask = ndimage.binary_dilation(mask, iterations=2) & (lum > 60) & ~protect
    pixels[mask] = 255

    # Guarantees: the silhouette and all text/arrows stay byte-identical; changes stay inside the boxes.
    changed = (pixels != original).any(axis=2)
    if (changed & (lum < 90)).any():
        raise SystemExit("erase touched dark pixels (silhouette/text); aborting")
    allowed = np.zeros(lum.shape, dtype=bool)
    for index in accepted:
        region = ndimage.find_objects((labels == index).astype(int))[0]
        allowed[
            max(0, region[0].start - 4) : region[0].stop + 4,
            max(0, region[1].start - 4) : region[1].stop + 4,
        ] = True
    if (changed & ~allowed).any():
        raise SystemExit("erase changed pixels outside the detected boxes; aborting")
    if not changed.any():
        raise SystemExit("erase changed nothing; detection is wrong")
    return Image.fromarray(pixels.astype(np.uint8), "RGB"), len(accepted)


def cuadro_slots(boxes: dict[str, Box]) -> dict[str, dict[str, Box]]:
    """Map the 13 circumference cuadros per leg to stations, top to bottom."""
    candidates = [b for b in boxes.values() if abs(b.w - CUADRO_W) < TOLERANCE and abs(b.h - CUADRO_H) < TOLERANCE]
    # The CDR draws some cuadros twice at the same position; keep one per position.
    unique: dict[tuple[float, float], Box] = {}
    for box in candidates:
        unique.setdefault((round(box.cx * 2) / 2, round(box.cy * 2) / 2), box)
    candidates = list(unique.values())
    left = sorted(
        (b for b in candidates if 295 <= b.cx <= 320 and b.cy > 220 and inside_crop(b)),
        key=lambda b: b.cy,
    )
    right = sorted(
        (b for b in candidates if 485 <= b.cx <= 510 and b.cy > 220 and inside_crop(b)),
        key=lambda b: b.cy,
    )
    if len(left) != len(STATIONS) or len(right) != len(STATIONS):
        raise SystemExit(f"expected 13 cuadros per leg, got left={len(left)} right={len(right)}")
    return {"left": dict(zip(STATIONS, left)), "right": dict(zip(STATIONS, right))}


def shoe_box(root: ET.Element, boxes: dict[str, Box]) -> Box:
    candidates = []
    for elem in root.iter(f"{{{SVG_NS}}}path"):
        box = boxes.get(elem.get("id", ""))
        if box is None or not inside_crop(box):
            continue
        if stroke_of(elem) == CUADRO_STROKE and 40 <= box.w <= 55 and 36 <= box.h <= 50 and box.cy > 600:
            candidates.append(box)
    if len(candidates) != 1:
        raise SystemExit(f"expected one Talla box, found {len(candidates)}")
    return candidates[0]


def hit_entry(box: Box) -> dict[str, float]:
    x0, y0, x1, y1 = CROP
    W, H = x1 - x0, y1 - y0
    return {
        "cx": round((box.cx - x0) / W, 4),
        "cy": round((box.cy - y0) / H, 4),
        "wPx": round(box.w * PX_PER_PT, 1),
        "hPx": round(box.h * PX_PER_PT, 1),
    }


def write_geometry_ts(path: Path, figure_px: tuple[int, int], right: dict, left: dict, shoe: Box, version: str) -> None:
    def block(name: str, entries: dict[str, dict[str, float]]) -> str:
        rows = "\n".join(
            f"  {station}: {{ cx: {e['cx']}, cy: {e['cy']}, wPx: {e['wPx']}, hPx: {e['hPx']} }},"
            for station, e in entries.items()
        )
        return f"export const {name}: Record<string, MpPaperHit> = {{\n{rows}\n}};\n"

    w, h = figure_px
    s = hit_entry(shoe)
    text = f"""// Generated by apps/web/scripts/build-mp-paper-assets.py — do not edit by hand.
// Source: 18oct CDR export (vector geometry). Version {version}.

export type MpPaperHit = {{ cx: number; cy: number; wPx: number; hPx: number }};

/** Cache-busting version shared by the figure and every tape overlay. */
export const MP_PAPER_VERSION = "{version}";

export const MP_PAPER_FIGURE = {{
  src: `/format-refs/guide-mp-figure.png?v=${{MP_PAPER_VERSION}}`,
  width: {w},
  height: {h},
}} as const;

{block("MP_PAPER_HIT_RIGHT", right)}
{block("MP_PAPER_HIT_LEFT", left)}
export const MP_PAPER_SHOE_HIT: MpPaperHit = {{ cx: {s['cx']}, cy: {s['cy']}, wPx: {s['wPx']}, hPx: {s['hPx']} }};
"""
    path.write_text(text, encoding="utf8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--svg", required=True, type=Path)
    parser.add_argument("--pdf", required=True, type=Path)
    parser.add_argument("--version", default="mp12")
    # The 12 inner distance boxes are removed by default (product decision: they do not go).
    parser.add_argument("--keep-distance-boxes", action="store_true")
    parser.add_argument("--out-dir", type=Path, default=Path("apps/web/public/format-refs"))
    parser.add_argument(
        "--geometry-ts",
        type=Path,
        default=Path("apps/web/app/patients/[id]/measurements/new/_components/mp-bermuda-paper-geometry.ts"),
    )
    args = parser.parse_args()

    out_dir: Path = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    source = ET.parse(args.svg)
    root = source.getroot()
    boxes = query_boxes(args.svg)

    # Coverage: every red band inside the crop must belong to a station.
    red_in_crop = {
        elem.get("id")
        for elem in root.iter(f"{{{SVG_NS}}}path")
        if fill_of(elem) in RED_FILLS and elem.get("id") in boxes and inside_crop(boxes[elem.get("id")])
    }
    listed = {pid for station in BANDS.values() for ids in station.values() for pid in ids}
    if red_in_crop != listed:
        raise SystemExit(
            f"band coverage mismatch: unmapped={sorted(red_in_crop - listed)} missing={sorted(listed - red_in_crop)}"
        )

    slots = cuadro_slots(boxes)
    shoe = shoe_box(root, boxes)

    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp)

        paper = paper_crop(args.pdf, workdir)
        base = whiten_bands(paper)
        if not args.keep_distance_boxes:
            base, erased = erase_distance_boxes(base)
            print(f"distance boxes erased: {erased}")
        base.save(out_dir / "guide-mp-figure.png", optimize=True)
        width_px, height_px = base.size

        for station in STATIONS:
            for side in ("left", "right"):
                ids = set(BANDS[station].get(side, []) + BANDS[station].get("shared", []))
                if not ids:
                    continue
                for tone in ("active", "filled"):
                    tree = copy_tree(source)
                    keep = keep_only(tree, ids)
                    if BANDS[station].get("shared"):
                        clip_to_side(keep, side)
                    if tone == "filled":
                        for child in keep:
                            if child.tag == f"{{{SVG_NS}}}path":
                                child.set("style", f"fill:{FILLED_COLOR};stroke:none")
                    export_svg_png(tree, out_dir / f"mp-tape-{side}-{station}-{tone}.png", workdir, f"{side}-{station}-{tone}")

    right_hits = {station: hit_entry(slots["right"][station]) for station in STATIONS}
    left_hits = {station: hit_entry(slots["left"][station]) for station in STATIONS}
    write_geometry_ts(args.geometry_ts, (width_px, height_px), right_hits, left_hits, shoe, args.version)

    print(f"figure {width_px}x{height_px}px, bands {len(red_in_crop)}, cuadros 26, shoe {shoe.w:.1f}x{shoe.h:.1f}pt")


if __name__ == "__main__":
    main()
