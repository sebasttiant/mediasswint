import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BODY_CIRCUMFERENCE_CM,
  CEPHALIC_CIRCUMFERENCE_CM,
  FACE_LENGTH_CM,
  LIMB_LENGTH_CM,
  NECK_CIRCUMFERENCE_CM,
  SEGMENT_LENGTH_CM,
  WEIGHT_KG,
} from "../lib/measurement-ranges";
import { buildMascaraTemplate } from "../lib/mascara-template";
import { buildMentoneraTemplate } from "../lib/mentonera-template";
import { buildMpBermudaTemplate } from "../lib/mp-bermuda-template";
import { COMPRESSION_MEASUREMENTS } from "../lib/compression-measurements";

describe("measurement ranges from gerencia meeting", () => {
  it("caps head measures at the meeting maxima (cefálico 65, largo 30, cuello 70)", () => {
    assert.equal(CEPHALIC_CIRCUMFERENCE_CM.max, 65);
    assert.equal(FACE_LENGTH_CM.max, 30);
    assert.equal(NECK_CIRCUMFERENCE_CM.max, 70);
    assert.ok(CEPHALIC_CIRCUMFERENCE_CM.min < CEPHALIC_CIRCUMFERENCE_CM.max);
    assert.ok(FACE_LENGTH_CM.min < FACE_LENGTH_CM.max);
    assert.ok(NECK_CIRCUMFERENCE_CM.min < NECK_CIRCUMFERENCE_CM.max);
  });

  it("rejects exaggerated body defaults nobody can measure", () => {
    assert.ok(BODY_CIRCUMFERENCE_CM.max <= 150);
    assert.ok(SEGMENT_LENGTH_CM.max <= 30);
    assert.ok(WEIGHT_KG.max <= 250);
  });

  it("applies meeting caps on Máscara and Mentonera fields", () => {
    const mascara = Object.fromEntries(
      buildMascaraTemplate()
        .sections.flatMap((section) => section.fields)
        .map((field) => [field.key, field]),
    );
    assert.equal(mascara.mascaraForehead?.maxValue, 65);
    assert.equal(mascara.mascaraNeck?.maxValue, 70);

    const mentonera = Object.fromEntries(
      buildMentoneraTemplate()
        .sections.flatMap((section) => section.fields)
        .map((field) => [field.key, field]),
    );
    assert.equal(mentonera.mentoneraCrownChin?.maxValue, 65);
    assert.equal(mentonera.mentoneraFaceLength?.maxValue, 30);
    assert.equal(mentonera.mentoneraNeck?.maxValue, 70);
  });

  it("applies clinical body ranges on MP/Bermuda and compression catalogs", () => {
    const mp = buildMpBermudaTemplate().sections.flatMap((section) => section.fields);
    const circ = mp.find((field) => field.key === "mpRightWaistCircumference");
    const distance = mp.find((field) => field.key === "mpRightWaistToHipDistance");
    const length = mp.find((field) => field.key === "mpWaistToGlutealFoldLength");
    assert.equal(circ?.maxValue, BODY_CIRCUMFERENCE_CM.max);
    assert.equal(distance?.maxValue, SEGMENT_LENGTH_CM.max);
    assert.equal(length?.maxValue, LIMB_LENGTH_CM.max);

    for (const measurement of COMPRESSION_MEASUREMENTS) {
      assert.equal(measurement.max, BODY_CIRCUMFERENCE_CM.max);
      assert.equal(measurement.min, BODY_CIRCUMFERENCE_CM.min);
    }
  });
});
