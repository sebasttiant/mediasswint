"use client";

import { useMemo, useState } from "react";

import { buildMrTemplate } from "@/lib/mr-template";
import {
  firstEmptyMrGuideFieldKey,
  MrGuide,
  type MrGuideSide,
} from "../patients/[id]/measurements/new/_components/mr-guide";
import {
  focusMrField,
  MrFieldStrip,
} from "../patients/[id]/measurements/new/_components/mr-field-strip";
import { buildMrFieldStripItems } from "../patients/[id]/measurements/measurements-ui";
import type { TemplateSnapshot } from "@/lib/measurements";

/**
 * Local preview of the MR paper figure — same component the measurement shell uses.
 */
export function MrInteractivePreview() {
  const snapshot = useMemo((): TemplateSnapshot => {
    const template = buildMrTemplate();
    return {
      templateId: "preview-mr-v1",
      code: template.code,
      name: template.name,
      version: template.version,
      description: template.description,
      sections: template.sections.map((section) => ({
        title: section.title,
        sortOrder: section.sortOrder,
        fields: section.fields.map((field) => ({
          id: field.key,
          key: field.key,
          label: field.label,
          fieldType: field.fieldType,
          unit: field.unit,
          isRequired: field.isRequired,
          sortOrder: field.sortOrder,
          minValue: field.minValue,
          maxValue: field.maxValue,
          metadata: field.metadata,
        })),
      })),
    };
  }, []);

  const fields = useMemo(
    () => snapshot.sections.flatMap((section) => section.fields),
    [snapshot],
  );

  const [legSide, setLegSide] = useState<MrGuideSide>("right");
  const [valuesByKey, setValuesByKey] = useState<Record<string, string>>({});
  const [activeFieldKey, setActiveFieldKey] = useState<string | null>(null);

  const stripItems = useMemo(
    () =>
      buildMrFieldStripItems(snapshot).filter(
        (item) => item.side === legSide && Boolean(item.station),
      ),
    [snapshot, legSide],
  );

  const markerIdByKey = useMemo(
    () =>
      new Map(
        fields.map((f) => [
          f.key,
          typeof f.metadata.markerId === "string" ? f.metadata.markerId : null,
        ]),
      ),
    [fields],
  );

  const activeMarkerId = activeFieldKey ? (markerIdByKey.get(activeFieldKey) ?? null) : null;

  function activate(key: string) {
    setActiveFieldKey(key);
    focusMrField(key, document);
  }

  function selectLeg(side: MrGuideSide) {
    setLegSide(side);
    const nextKey = firstEmptyMrGuideFieldKey(fields, valuesByKey, side);
    if (nextKey) activate(nextKey);
  }

  return (
    <section
      aria-label="Preview medición MR interactiva"
      className="overflow-hidden rounded-[1.75rem] bg-white shadow-elevated ring-1 ring-slate-200/80"
    >
      <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
          Paso 3 · Medición · Media a la rodilla
        </p>
        <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
          Una pierna por vez — fácil en celular
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Formato con su espacio. Tocá Pierna derecha o izquierda, llená contornos, Enter para el
          siguiente.
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-200 bg-slate-50 p-3">
        {(
          [
            { side: "right" as const, label: "Pierna derecha" },
            { side: "left" as const, label: "Pierna izquierda" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.side}
            type="button"
            onClick={() => selectLeg(tab.side)}
            aria-pressed={legSide === tab.side}
            className={`min-h-11 flex-1 rounded-xl px-3 py-2 text-sm font-bold ${
              legSide === tab.side ? "bg-brand text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(320px,420px)_minmax(260px,1fr)]">
        <div className="bg-slate-50 p-3 sm:p-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <MrGuide
              side={legSide}
              fields={fields}
              valuesByKey={valuesByKey}
              activeMarkerId={activeMarkerId}
              onMarkerActivate={activate}
              onValueChange={(key, value) => setValuesByKey((prev) => ({ ...prev, [key]: value }))}
            />
          </div>
        </div>
        <div className="max-h-[32rem] overflow-y-auto border-t border-slate-200 bg-slate-50 lg:border-l lg:border-t-0">
          <MrFieldStrip
            items={stripItems}
            valuesByKey={valuesByKey}
            activeFieldKey={activeFieldKey}
            onFocus={setActiveFieldKey}
            onChange={(key, value) => setValuesByKey((prev) => ({ ...prev, [key]: value }))}
          />
        </div>
      </div>
    </section>
  );
}
