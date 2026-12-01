import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildMrTemplate,
  MR_FIELD_COUNT,
  MR_STATIONS,
  MR_TEMPLATE_CODE,
} from "../lib/mr-template";
import { resolveTemplateCode } from "../lib/garment-template-resolver";

describe("buildMrTemplate", () => {
  it("matches paper: 7 circumferences + 6 distances per leg (26 fields)", () => {
    const template = buildMrTemplate();
    assert.equal(template.code, MR_TEMPLATE_CODE);
    assert.equal(MR_STATIONS.length, 7);
    assert.equal(MR_FIELD_COUNT, 26);
    assert.equal(template.sections.length, 2);

    const fields = template.sections.flatMap((s) => s.fields);
    const circ = fields.filter((f) => f.metadata.kind === "circumference");
    const dist = fields.filter((f) => f.metadata.kind === "distance");
    assert.equal(circ.length, 14);
    assert.equal(dist.length, 12);
    assert.ok(fields.every((f) => f.metadata.layout === "mr"));
    assert.ok(fields.every((f) => f.unit === "cm"));
    assert.ok(fields.every((f) => typeof f.minValue === "number" && typeof f.maxValue === "number"));
  });
});

describe("resolveTemplateCode MR garments", () => {
  it("routes MR family to mr-v1", () => {
    for (const ref of ["MR", "MRD", "MRI", "MRC", "mr"]) {
      assert.equal(resolveTemplateCode(ref), MR_TEMPLATE_CODE);
    }
  });
});
