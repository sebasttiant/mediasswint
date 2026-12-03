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
const SPECK_LUM = 235;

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

  it("leaves no red anywhere on the figure", () => {
    const red: string[] = [];
    for (let y = 0; y < base.height; y += 1) {
      for (let x = 0; x < base.width; x += 1) {
        if (isRedTinted(pendingPixel(x, y))) red.push(`(${x}, ${y})`);
      }
    }
    assert.deepEqual(red.slice(0, 10), [], `${red.length} red px left, first ones listed`);
  });

  // The browser resamples each layer on its own before compositing, so a hide cover
  // whose edge sits right on the band lets the base red bleed through as pink lines.
  for (const factor of [2, 3]) {
    it(`leaves no pink on the leg when each layer is downscaled ${factor}x`, () => {
      const pink: string[] = [];
      for (let by = 0; by + factor <= base.height; by += factor) {
        for (let bx = 0; bx + factor <= MR_LEG_MAX_X; bx += factor) {
          const color = [0, 0, 0];
          for (let y = by; y < by + factor; y += 1) {
            for (let x = bx; x < bx + factor; x += 1) {
              const pixel = pixelAt(base, x, y);
              for (let c = 0; c < 3; c += 1) color[c]! += pixel[c]!;
            }
          }
          const area = factor * factor;
          for (let c = 0; c < 3; c += 1) color[c]! /= area;
          for (const hide of hides) {
            const premultiplied = [0, 0, 0];
            let alphaSum = 0;
            for (let y = by; y < by + factor; y += 1) {
              for (let x = bx; x < bx + factor; x += 1) {
                const [hr, hg, hb, ha] = pixelAt(hide, x, y);
                const alpha = ha / 255;
                premultiplied[0]! += hr * alpha;
                premultiplied[1]! += hg * alpha;
                premultiplied[2]! += hb * alpha;
                alphaSum += alpha;
              }
            }
            const alpha = alphaSum / area;
            for (let c = 0; c < 3; c += 1) color[c] = color[c]! * (1 - alpha) + premultiplied[c]! / area;
          }
          if (isRedTinted(color.map(Math.round))) pink.push(`(${bx}, ${by})`);
        }
      }
      assert.deepEqual(pink.slice(0, 10), [], `${pink.length} pink blocks, first ones listed`);
    });
  }

  it("leaves no stray gray specks inside the leg", () => {
    const width = MR_LEG_MAX_X;
    const lums = new Float64Array(width * base.height);
    for (let y = 0; y < base.height; y += 1) {
      for (let x = 0; x < width; x += 1) lums[y * width + x] = lum(pendingPixel(x, y));
    }
    const at = (x: number, y: number) => lums[y * width + x]!;
    const seen = new Uint8Array(lums.length);
    const specks: string[] = [];
    for (let y = 0; y < base.height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (seen[y * width + x] || at(x, y) >= SPECK_LUM) continue;
        const stack = [[x, y]];
        const component: number[][] = [];
        seen[y * width + x] = 1;
        while (stack.length > 0) {
          const [cx, cy] = stack.pop()!;
          component.push([cx!, cy!]);
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              const nx = cx! + dx;
              const ny = cy! + dy;
              if (nx < 0 || ny < 0 || nx >= width || ny >= base.height) continue;
              if (seen[ny * width + nx] || at(nx, ny) >= SPECK_LUM) continue;
              seen[ny * width + nx] = 1;
              stack.push([nx, ny]);
            }
          }
        }
        // Outline fragments are dark; a speck is a few light-gray pixels on open paper.
        if (component.length > 4 || component.some(([cx, cy]) => at(cx!, cy!) < 120)) continue;
        const nearInk = component.some(([cx, cy]) => {
          for (let dy = -2; dy <= 2; dy += 1) {
            for (let dx = -2; dx <= 2; dx += 1) {
              const nx = cx! + dx;
              const ny = cy! + dy;
              if (nx >= 0 && ny >= 0 && nx < width && ny < base.height && at(nx, ny) < 100) return true;
            }
          }
          return false;
        });
        if (!nearInk) specks.push(`(${component[0]![0]}, ${component[0]![1]})`);
      }
    }
    assert.deepEqual(specks, [], `${specks.length} stray specks`);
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
