import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  measurementRangeHint,
  softOutOfRangeMessage,
} from "../lib/measurement-range-hint";

describe("measurementRangeHint", () => {
  it("treats blank as empty", () => {
    assert.equal(measurementRangeHint("", 5, 150).kind, "empty");
    assert.equal(measurementRangeHint("  ", 5, 150).kind, "empty");
    assert.equal(measurementRangeHint(undefined, 5, 150).kind, "empty");
  });

  it("accepts values inside the suggested range", () => {
    assert.equal(measurementRangeHint("5", 5, 150).kind, "in_range");
    assert.equal(measurementRangeHint("42.5", 5, 150).kind, "in_range");
    assert.equal(measurementRangeHint("150", 5, 150).kind, "in_range");
    assert.equal(measurementRangeHint("42,5", 5, 150).kind, "in_range");
  });

  it("flags out-of-range without blocking capture", () => {
    const low = measurementRangeHint("4.9", 5, 150, "cm");
    assert.deepEqual(low, { kind: "out_of_range", min: 5, max: 150, unit: "cm" });
    const high = measurementRangeHint("151", 5, 150, "cm");
    assert.deepEqual(high, { kind: "out_of_range", min: 5, max: 150, unit: "cm" });
  });

  it("flags non-numeric input as invalid", () => {
    assert.equal(measurementRangeHint("abc", 5, 150).kind, "invalid");
  });

  it("builds the soft Spanish warning copy", () => {
    assert.equal(
      softOutOfRangeMessage(5, 150, "cm"),
      "Fuera del rango sugerido (5–150 cm). Podés seguir midiendo; al guardar hay que corregirlo.",
    );
  });
});
