import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";

import { MeasurementGuideExample } from "../app/_components/dashboard/measurement-guide-example";
import { measureHrefForPatient } from "../app/_components/dashboard/measure-patient-picker";
import { render, textContent } from "./support/render";

/**
 * The Gestión dashboard's "Ir a paciente y medir" button used to link to the patient list,
 * so it never started a measurement. It now opens a patient picker, and choosing a patient
 * goes straight to that patient's new measurement.
 */

describe("Dashboard measurement guide action", () => {
  it("offers a picker button instead of a link to the patient list", () => {
    const markup = render(createElement(MeasurementGuideExample));

    assert.match(textContent(markup), /Ir a paciente y medir/);
    assert.doesNotMatch(markup, /href="\/patients"/);
    assert.match(markup, /<button[^>]*type="button"[^>]*>\s*Ir a paciente y medir/);
  });
});

describe("measureHrefForPatient", () => {
  it("routes a chosen patient to the new measurement of that patient", () => {
    assert.equal(measureHrefForPatient("cuid_123"), "/patients/cuid_123/measurements/new");
  });

  it("encodes the patient id so the route stays valid", () => {
    assert.equal(measureHrefForPatient("a/b"), "/patients/a%2Fb/measurements/new");
  });
});
