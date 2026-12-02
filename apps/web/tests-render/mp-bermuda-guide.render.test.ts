import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { describe, it } from "node:test";

import { buildMpBermudaTemplate } from "../lib/mp-bermuda-template";
import {
  MpBermudaGuide,
  resolveMpBermudaMarkers,
} from "../app/patients/[id]/measurements/new/_components/mp-bermuda-guide";
import { attributeValues, countAttributeValue, render } from "./support/render";

const fields = buildMpBermudaTemplate().sections.flatMap((section) => section.fields);

describe("MpBermudaGuide — paper capture", () => {
  it("pins the approved paper figure so its shape and format are not changed by accident", () => {
    // Approved mp11 base (silhouette, arrows, brackets and labels from the printed format).
    // If you intentionally regenerate it, review the result against the PDF, then update this hash.
    const file = join(process.cwd(), "public/format-refs/guide-mp-figure.png");
    const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
    assert.equal(sha, "001aca347a57b2c6675006eadb05e8cea1836a3298511014443399e9eaaf9bb1");
  });

  it("keeps fail-closed catalog marker resolution at 55 bilateral fields", () => {
    const markers = resolveMpBermudaMarkers(fields);
    assert.ok(markers);
    assert.equal(markers.length, 55);
    assert.equal(markers.filter((marker) => marker.side === "right").length, 25);
    assert.equal(markers.filter((marker) => marker.side === "left").length, 25);
    assert.equal(markers.filter((marker) => marker.side === "shared").length, 5);
  });

  it("renders intact bilateral paper figure with both-leg contorno cuadros", () => {
    const markup = render(
      createElement(MpBermudaGuide, {
        focusSide: "legs",
        fields,
      }),
    );

    assert.match(markup, /data-mp-paper="true"/);
    assert.match(markup, /guide-mp-figure\.png\?v=mp11/);
    assert.equal(countAttributeValue(markup, "data-mp-marker-side", "right"), 13);
    assert.equal(countAttributeValue(markup, "data-mp-marker-side", "left"), 13);
    assert.match(markup, /data-mp-marker-id="right-knee-circumference"/);
    assert.match(markup, /data-mp-marker-id="left-knee-circumference"/);
    assert.equal(markup.includes("pierna derecha"), false);
    assert.equal(markup.includes("pierna izquierda"), false);
  });

  it("overlays per leg: active shows paper red, filled turns mint, pending has no overlay", () => {
    const markup = render(
      createElement(MpBermudaGuide, {
        focusSide: "legs",
        fields,
        activeMarkerId: "right-knee-circumference",
        valuesByKey: {
          mpRightHipCircumference: "98",
          mpLeftHipCircumference: "97",
        },
      }),
    );

    // Active right knee: its own leg overlay in the paper's original red.
    assert.match(
      markup,
      /data-mp-paper-station="knee"[^>]*data-mp-paper-side="right"[^>]*data-mp-tape-tone="active"/,
    );
    assert.match(markup, /mp-tape-right-knee-active\.png/);
    // Filled hips on both legs, each leg in its own overlay.
    assert.match(
      markup,
      /data-mp-paper-station="hip"[^>]*data-mp-paper-side="right"[^>]*data-mp-tape-tone="filled"/,
    );
    assert.match(
      markup,
      /data-mp-paper-station="hip"[^>]*data-mp-paper-side="left"[^>]*data-mp-tape-tone="filled"/,
    );
    // Pending left knee and any other empty station: no overlay at all (base is red-free).
    assert.doesNotMatch(markup, /data-mp-paper-station="knee"[^>]*data-mp-paper-side="left"/);
    assert.doesNotMatch(markup, /data-mp-paper-station="waist"/);
    assert.doesNotMatch(markup, /data-mp-tape-tone="hide"/);
    // The active leg never gets a mint overlay, only the red one.
    assert.doesNotMatch(markup, /data-mp-paper-station="knee"[^>]*data-mp-tape-tone="filled"/);
    assert.match(
      markup,
      /data-mp-marker-id="right-knee-circumference"[^>]*data-mp-marker-state="active"/,
    );
  });

  it("fails closed when circumference station metadata is malformed", () => {
    const malformed = fields.map((field) =>
      field.key === "mpRightKneeCircumference"
        ? { ...field, metadata: { ...field.metadata, stationId: "unknown" } }
        : field,
    );

    assert.equal(resolveMpBermudaMarkers(malformed), null);
    assert.equal(
      render(createElement(MpBermudaGuide, { fields: malformed, focusSide: "legs" })),
      "",
    );
  });
});

describe("MpBermudaGuide — state attributes", () => {
  it("exposes filled and active on the same contorno input", () => {
    const markup = render(
      createElement(MpBermudaGuide, {
        focusSide: "legs",
        fields,
        activeMarkerId: "right-knee-circumference",
        valuesByKey: { mpRightKneeCircumference: "38" },
      }),
    );

    assert.ok(attributeValues(markup, "data-mp-marker-state").includes("active"));
    const knee = markup.match(/<input[^>]*data-mp-marker-id="right-knee-circumference"[^>]*>/)?.[0] ?? "";
    assert.match(knee, /data-filled="true"/);
    assert.match(knee, /aria-current="true"/);
    assert.match(knee, /data-mp-marker-state="active"/);
  });
});
