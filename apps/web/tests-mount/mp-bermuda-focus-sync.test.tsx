import assert from "node:assert/strict";
import { describe, it, afterEach } from "node:test";
import { createElement } from "react";
import { flushSync } from "react-dom";

import { MeasurementShell } from "../app/patients/[id]/measurements/new/_components/measurement-shell";
import { buildMpBermudaTemplate } from "../lib/mp-bermuda-template";
import type { TemplateSnapshot, TemplateSnapshotField } from "../lib/measurements";
import { mount, cleanup, type MountResult } from "./support/mount";

function mpSnapshot(): TemplateSnapshot {
  const template = buildMpBermudaTemplate();
  return {
    templateId: "tpl",
    code: template.code,
    name: template.name,
    version: template.version,
    description: template.description,
    sections: template.sections.map((s) => ({
      title: s.title,
      sortOrder: s.sortOrder,
      fields: s.fields.map(
        (f): TemplateSnapshotField => ({ ...f, id: `fld-${f.key}`, metadata: { ...f.metadata } }),
      ),
    })),
  };
}

const MP_FIELD_KEY = "mpRightKneeCircumference";
const MP_MARKER_ID = "right-knee-circumference";
const MP_INPUT_ID = `mp-field-${MP_FIELD_KEY}`;
const MP_STICKY_ID = `mp-active-${MP_FIELD_KEY}`;

// Passive effects of the shell are scheduled, not run inline. Each case waits a
// tick so that work finishes inside the test, as the runner requires.
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function focusedCaptureInput(doc: Document): HTMLInputElement | null {
  const sticky = doc.getElementById(MP_STICKY_ID);
  if (sticky instanceof HTMLInputElement) return sticky;
  const strip = doc.getElementById(MP_INPUT_ID);
  return strip instanceof HTMLInputElement ? strip : null;
}

describe("MeasurementShell MP/Bermuda paper focus synchronization", () => {
  afterEach(async () => {
    await cleanup();
  });

  function shell(
    valuesByKey: Record<string, string> = {},
    onValueChange: (k: string, v: string) => void = () => {},
  ): MountResult {
    return mount(
      createElement(MeasurementShell, {
        templateSnapshot: mpSnapshot(),
        valuesByKey,
        sex: "male" as never,
        footer: null,
        onValueChange,
      } as never) as React.ReactElement,
    );
  }

  function paperCuadro(doc: Document): HTMLInputElement | null {
    return doc.querySelector<HTMLInputElement>(`input[data-mp-marker-id="${MP_MARKER_ID}"]`);
  }

  it("focusing a paper cuadro marks that contorno active in strip and coach", async () => {
    const { document } = shell();
    const cuadro = paperCuadro(document);
    assert.ok(cuadro, `paper cuadro ${MP_MARKER_ID} rendered`);

    flushSync(() => {
      cuadro!.focus();
      cuadro!.dispatchEvent(new Event("focus", { bubbles: true }));
    });

    const activeMarkers = document.querySelectorAll(
      '[aria-current="true"][data-mp-marker-id]',
    );
    assert.ok(activeMarkers.length >= 1, "at least one marker is active");
    assert.equal(activeMarkers[0].getAttribute("data-mp-marker-id"), MP_MARKER_ID);

    const activeRows = document.querySelectorAll(
      'li[aria-current="true"][data-mp-field-key]',
    );
    assert.equal(activeRows.length, 1, "exactly one strip row is active");
    assert.equal(activeRows[0].getAttribute("data-mp-field-key"), MP_FIELD_KEY);
    await settle();
  });

  it("active and filled coexist on the same paper cuadro", async () => {
    const { document } = shell({ [MP_FIELD_KEY]: "38" });
    const cuadro = paperCuadro(document)!;
    flushSync(() => {
      cuadro.focus();
      cuadro.dispatchEvent(new Event("focus", { bubbles: true }));
    });

    assert.equal(cuadro.value, "38", "value preserved, not overwritten");
    assert.match(cuadro.getAttribute("data-filled") ?? "", /true/, "cuadro is filled");
    assert.match(cuadro.getAttribute("aria-current") ?? "", /true/, "cuadro is active");

    const rowEl = document.querySelector<HTMLElement>(`[data-mp-field-key="${MP_FIELD_KEY}"]`)!;
    assert.match(rowEl.getAttribute("data-filled") ?? "", /true/, "row is filled");
    assert.match(rowEl.getAttribute("aria-current") ?? "", /true/, "row is active");
    await settle();
  });

  it("sticky coach can receive focus for the active field", async () => {
    const { document } = shell();
    const cuadro = paperCuadro(document)!;
    flushSync(() => {
      cuadro.focus();
      cuadro.dispatchEvent(new Event("focus", { bubbles: true }));
    });
    const input = focusedCaptureInput(document);
    assert.ok(input, "sticky or strip input available after activation");
    await settle();
  });
});
