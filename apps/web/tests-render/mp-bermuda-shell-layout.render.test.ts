import assert from "node:assert/strict";
import { createElement } from "react";
import { describe, it } from "node:test";

import {
  focusMpBermudaField,
  mpBermudaFieldInputId,
} from "../app/patients/[id]/measurements/new/_components/mp-bermuda-field-strip";
import { MpBermudaShellLayout } from "../app/patients/[id]/measurements/new/_components/mp-bermuda-shell-layout";
import { usesMpBermudaLayout } from "../app/patients/[id]/measurements/measurements-ui";
import type { TemplateSnapshot, TemplateSnapshotField } from "../lib/measurements";
import { buildMentoneraTemplate } from "../lib/mentonera-template";
import {
  buildMpBermudaTemplate,
  isMpBermudaFixedField,
  MP_BERMUDA_FIXED_DISTANCE_CM,
  MP_BERMUDA_TEMPLATE_CODE,
} from "../lib/mp-bermuda-template";
import { countAttributeValue, openingTagFor, render } from "./support/render";

type Edit = {
  code?: string;
  map?: (field: TemplateSnapshotField) => TemplateSnapshotField;
  drop?: (field: TemplateSnapshotField) => boolean;
  empty?: boolean;
};

function snapshot({ code, map = (f) => f, drop = () => false, empty = false }: Edit = {}): TemplateSnapshot {
  const t = buildMpBermudaTemplate();
  return {
    templateId: "tpl",
    code: code ?? t.code,
    name: t.name,
    version: t.version,
    description: t.description,
    sections: empty
      ? []
      : t.sections.map((s) => ({
          title: s.title,
          sortOrder: s.sortOrder,
          fields: s.fields
            .map((f) => map({ ...f, id: `fld-${f.key}`, metadata: { ...f.metadata } }))
            .filter((f) => !drop(f)),
        })),
  };
}

function headSnapshot(map: (f: TemplateSnapshotField) => TemplateSnapshotField = (f) => f): TemplateSnapshot {
  const t = buildMentoneraTemplate();
  return {
    templateId: "t",
    code: t.code,
    name: t.name,
    version: t.version,
    description: t.description,
    sections: t.sections.map((s) => ({
      title: s.title,
      sortOrder: s.sortOrder,
      fields: s.fields.map((f) => map({ ...f, id: `f-${f.key}`, metadata: { ...f.metadata } })),
    })),
  };
}

function element(props: Partial<Parameters<typeof MpBermudaShellLayout>[0]> = {}) {
  return createElement(MpBermudaShellLayout, {
    snapshot: snapshot(),
    valuesByKey: {},
    activeFieldKey: null,
    onFocus: () => undefined,
    onMarkerActivate: () => undefined,
    onChange: () => undefined,
    ...props,
  });
}

const layout = (props: Partial<Parameters<typeof MpBermudaShellLayout>[0]> = {}) =>
  render(element(props));

describe("MP/Bermuda shell ownership", () => {
  it("routes by exact frozen template code, not by field metadata", () => {
    assert.equal(usesMpBermudaLayout(snapshot()), true);
    assert.equal(snapshot().code, MP_BERMUDA_TEMPLATE_CODE);
    assert.equal(usesMpBermudaLayout(headSnapshot()), false);
    assert.equal(usesMpBermudaLayout(snapshot({ code: "compression-v1" })), false);
  });

  it("presents an explicit empty state instead of a silent blank form", () => {
    const markup = layout({ snapshot: snapshot({ empty: true }) });
    assert.equal(markup.includes("guide-mp-figure.png"), false);
    assert.equal(countAttributeValue(markup, "data-mp-field-state", "pending"), 0);
    assert.match(markup, /Esta sesión no tiene medidas utilizables/);
  });
});

describe("MP/Bermuda paper shell layout", () => {
  it("shows bilateral paper contornos without pierna tabs", () => {
    const markup = layout({ activeFieldKey: "mpRightKneeCircumference" });

    assert.match(markup, /guide-mp-figure\.png/);
    assert.match(markup, /data-mp-paper="true"/);
    assert.equal(countAttributeValue(markup, "data-mp-marker-side", "right"), 13);
    assert.equal(countAttributeValue(markup, "data-mp-marker-side", "left"), 13);
    assert.equal(markup.includes("Pierna derecha"), false);
    assert.equal(markup.includes("Pierna izquierda"), false);
    assert.match(markup, /Formato/);
    assert.match(markup, /Cuerpo/);
    assert.match(markup, /<input[^>]*id="mp-field-mpRightKneeCircumference"/);
  });

  it("gives every operator-measured per-leg distance an enterable field in the Formato view", () => {
    const markup = layout({ activeFieldKey: "mpRightKneeCircumference" });
    const distanceKeys = buildMpBermudaTemplate()
      .sections.flatMap((section) => section.fields)
      .filter((field) => field.metadata.kind === "distance")
      .map((field) => field.key);

    assert.equal(distanceKeys.length, 24);
    for (const key of distanceKeys) {
      if (isMpBermudaFixedField(key)) continue;
      assert.ok(markup.includes(`id="${mpBermudaFieldInputId(key)}"`), `missing input for ${key}`);
    }
  });

  it("prints the fixed 10 cm groin distance as an instruction, never as an input", () => {
    const markup = layout({ activeFieldKey: "mpRightKneeCircumference" });

    assert.equal(countAttributeValue(markup, "data-mp-field-state", "fixed"), 2);
    for (const key of Object.keys(MP_BERMUDA_FIXED_DISTANCE_CM)) {
      assert.equal(markup.includes(`id="${mpBermudaFieldInputId(key)}"`), false, `${key} must not be an input`);
      assert.ok(markup.includes(`data-mp-field-key="${key}"`), `${key} must stay listed`);
    }
    assert.match(markup, /Fijo/);
  });

  it("lists all 55 required fields between the Formato and Cuerpo views", () => {
    const legs = layout({ activeFieldKey: "mpRightKneeCircumference" });
    const body = layout({ activeFieldKey: "mpHeight" });
    const required = buildMpBermudaTemplate()
      .sections.flatMap((section) => section.fields)
      .map((field) => field.key);

    assert.equal(required.length, 55);
    const missing = required.filter(
      (key) => !legs.includes(`data-mp-field-key="${key}"`) && !body.includes(`data-mp-field-key="${key}"`),
    );
    assert.deepEqual(missing, []);
  });

  it("marks active and filled together on the paper cuadro", () => {
    const markup = layout({
      valuesByKey: { mpRightKneeCircumference: "38" },
      activeFieldKey: "mpRightKneeCircumference",
    });
    const marker = openingTagFor(markup, "data-mp-marker-id", "right-knee-circumference") ?? "";
    const row = openingTagFor(markup, "data-mp-field-key", "mpRightKneeCircumference") ?? "";

    assert.match(marker, /data-filled="true"/);
    assert.match(marker, /aria-current="true"/);
    assert.match(row, /data-filled="true"/);
    assert.match(row, /aria-current="true"/);
  });

  it("focuses sticky coach first, then strip, and tolerates absence", () => {
    const seen: string[] = [];
    const doc = {
      getElementById: (id: string) => {
        if (id === "mp-active-mpRightKneeCircumference") {
          return { focus: () => seen.push(id) } as unknown as HTMLElement;
        }
        if (id === mpBermudaFieldInputId("mpRightKneeCircumference")) {
          return { focus: () => seen.push(id) } as unknown as HTMLElement;
        }
        return null;
      },
    };

    focusMpBermudaField("mpRightKneeCircumference", doc);
    assert.deepEqual(seen, ["mp-active-mpRightKneeCircumference"]);
    assert.doesNotThrow(() => focusMpBermudaField("mpHeight", { getElementById: () => null }));
    assert.doesNotThrow(() => focusMpBermudaField("mpHeight", null));
  });
});
