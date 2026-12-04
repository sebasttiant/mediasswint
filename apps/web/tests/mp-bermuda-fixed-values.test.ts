import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withMpBermudaFixedValues } from "../app/patients/[id]/measurements/measurements-ui";
import type { TemplateSnapshot } from "../lib/measurements";
import {
  buildMpBermudaTemplate,
  isMpBermudaFixedField,
  MP_BERMUDA_FIXED_DISTANCE_CM,
  MP_BERMUDA_TEMPLATE_CODE,
} from "../lib/mp-bermuda-template";

const mpSnapshot = { code: MP_BERMUDA_TEMPLATE_CODE } as TemplateSnapshot;
const otherSnapshot = { code: "mr-v1" } as TemplateSnapshot;

describe("MP/Bermuda fixed distances", () => {
  it("fixes exactly the printed groin-to-10cm distance on each leg, at 10 cm", () => {
    const fields = buildMpBermudaTemplate().sections.flatMap((section) => section.fields);
    const fixedKeys = Object.keys(MP_BERMUDA_FIXED_DISTANCE_CM).sort();

    assert.deepEqual(fixedKeys, [
      "mpLeftGroinToBelowGroin10Distance",
      "mpRightGroinToBelowGroin10Distance",
    ]);
    for (const key of fixedKeys) {
      const field = fields.find((entry) => entry.key === key);
      assert.ok(field, `${key} must exist in the canonical catalog`);
      assert.equal(field.metadata.kind, "distance");
      assert.equal(MP_BERMUDA_FIXED_DISTANCE_CM[key], 10);
      assert.ok(MP_BERMUDA_FIXED_DISTANCE_CM[key] >= field.minValue);
      assert.ok(MP_BERMUDA_FIXED_DISTANCE_CM[key] <= field.maxValue);
      assert.equal(isMpBermudaFixedField(key), true);
    }
    assert.equal(isMpBermudaFixedField("mpRightWaistToHipDistance"), false);
  });

  it("adds the fixed values to MP/Bermuda payloads only", () => {
    const typed = { mpRightWaistCircumference: "90" };

    assert.deepEqual(withMpBermudaFixedValues(mpSnapshot, typed), {
      mpRightWaistCircumference: "90",
      mpRightGroinToBelowGroin10Distance: "10",
      mpLeftGroinToBelowGroin10Distance: "10",
    });
    assert.equal(withMpBermudaFixedValues(otherSnapshot, typed), typed);
  });
});
