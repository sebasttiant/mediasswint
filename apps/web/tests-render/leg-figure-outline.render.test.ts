import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";

import { MR_STATIONS } from "../lib/mr-template";
import { pixelAt, readPng, type DecodedPng } from "./support/png";

/**
 * The leg silhouette is the clinician's reference for where each tape goes. Asset edits
 * (removing distance boxes, hiding pending bands) once erased parts of it, so these
 * tests read the shipped pixels: the outline must stay continuous and a pending MR
 * station must not leave band red on the border.
 */

const REFS = join(process.cwd(), "public/format-refs");
const INK_LUM = 140;
const MR_LEG_MAX_X = 290;

function lum([r, g, b]: readonly number[]): number {
  return 0.299 * r! + 0.587 * g! + 0.114 * b!;
}

function isRedTinted([r, g, b]: readonly number[]): boolean {
  return r! - g! > 8 && r! - b! > 8;
}

function rowHasInk(image: DecodedPng, y: number, x0: number, x1: number): boolean {
  for (let x = x0; x < x1; x += 1) {
    if (lum(pixelAt(image, x, y)) < INK_LUM) return true;
  }
  return false;
}

describe("MP paper figure outline", () => {
  const figure = readPng(join(REFS, "guide-mp-figure.png"));

  // Outer calf-to-ankle outline of each leg, where the distance-box removal cut it.
  const windows = {
    left: { x0: 405, x1: 440 },
    right: { x0: 650, x1: 690 },
  };

  for (const [side, { x0, x1 }] of Object.entries(windows)) {
    it(`keeps the ${side} outer ankle outline continuous`, () => {
      const emptyRows: number[] = [];
      for (let y = 1015; y < 1100; y += 1) {
        if (!rowHasInk(figure, y, x0, x1)) emptyRows.push(y);
      }
      assert.deepEqual(emptyRows, [], `rows without outline ink: ${emptyRows.join(", ")}`);
    });
  }
});

describe("MR leg figure with every station pending", () => {
  const base = readPng(join(REFS, "mr-leg-right-base.png"));
  const hides = MR_STATIONS.map(({ id }) => readPng(join(REFS, `mr-leg-right-tape-${id}-hide.png`)));

  function pendingPixel(x: number, y: number): [number, number, number] {
    let [r, g, b] = pixelAt(base, x, y);
    for (const hide of hides) {
      const [hr, hg, hb, ha] = pixelAt(hide, x, y);
      const alpha = ha / 255;
      r = r * (1 - alpha) + hr * alpha;
      g = g * (1 - alpha) + hg * alpha;
      b = b * (1 - alpha) + hb * alpha;
    }
    return [Math.round(r), Math.round(g), Math.round(b)];
  }

  it("leaves no band red on the leg", () => {
    const red: string[] = [];
    for (let y = 0; y < base.height; y += 1) {
      for (let x = 0; x < MR_LEG_MAX_X; x += 1) {
        if (isRedTinted(pendingPixel(x, y))) red.push(`(${x}, ${y})`);
      }
    }
    assert.deepEqual(red.slice(0, 10), [], `${red.length} red px left, first ones listed`);
  });

  it("keeps neutral outline ink on both borders of every leg row", () => {
    const broken: number[] = [];
    for (let y = 40; y < 540; y += 1) {
      const inkColumns: number[] = [];
      for (let x = 0; x < MR_LEG_MAX_X; x += 1) {
        const pixel = pendingPixel(x, y);
        if (lum(pixel) < INK_LUM && !isRedTinted(pixel)) inkColumns.push(x);
      }
      // Two borders = ink at both ends of the row, well apart from each other.
      const spread = inkColumns.length > 0 ? inkColumns[inkColumns.length - 1]! - inkColumns[0]! : 0;
      if (spread < 40) broken.push(y);
    }
    assert.deepEqual(broken, [], `rows missing a border: ${broken.join(", ")}`);
  });
});
