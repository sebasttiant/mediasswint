"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, User } from "lucide-react";

import { buildMrTemplate } from "@/lib/mr-template";
import { buildMpBermudaTemplate } from "@/lib/mp-bermuda-template";
import type { TemplateSnapshot } from "@/lib/measurements";
import { MeasurementShell } from "../../patients/[id]/measurements/new/_components/measurement-shell";

/**
 * Local-only preview of the REAL patients measurement UI.
 * Toggle MR (paper target) vs MP Bermuda (next garment candidate).
 * No auth / no DB. Open http://127.0.0.1:3133/ux-preview/measure
 */

type PreviewGarment = "mr" | "mp";

function snapshotFromTemplate(
  template: ReturnType<typeof buildMrTemplate> | ReturnType<typeof buildMpBermudaTemplate>,
  templateId: string,
): TemplateSnapshot {
  return {
    templateId,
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
}

const GARMENTS: Record<
  PreviewGarment,
  {
    label: string;
    shortName: string;
    templateId: string;
    build: () => ReturnType<typeof buildMrTemplate> | ReturnType<typeof buildMpBermudaTemplate>;
  }
> = {
  mr: {
    label: "Media a la rodilla (MR)",
    shortName: "MR · papel interactivo",
    templateId: "preview-mr-v1",
    build: buildMrTemplate,
  },
  mp: {
    label: "Media pantalón / bermuda (MP)",
    shortName: "MP · formato",
    templateId: "preview-mp-bermuda-v1",
    build: buildMpBermudaTemplate,
  },
};

export default function UxPreviewMeasurePage() {
  const [garment, setGarment] = useState<PreviewGarment>("mr");
  const [valuesByKey, setValuesByKey] = useState<Record<string, string>>({});

  const active = GARMENTS[garment];
  const snapshot = useMemo(
    () => snapshotFromTemplate(active.build(), active.templateId),
    [active],
  );

  function selectGarment(next: PreviewGarment) {
    setGarment(next);
    setValuesByKey({});
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
        Preview local sin login · mismos componentes que{" "}
        <span className="font-semibold">patients → medición</span> · no se guarda nada
      </div>

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2.5 px-4 py-2.5 sm:gap-3 sm:py-3">
          <Link
            href="/ux-preview"
            className="flex shrink-0 items-center gap-1 text-sm font-medium text-slate-600 transition-colors hover:text-red-700"
            aria-label="Volver al preview"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Preview</span>
          </Link>

          <div className="h-5 w-px shrink-0 bg-slate-200 sm:h-6" />

          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700 sm:size-8">
              <User className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">María Pérez (ejemplo)</p>
              <p className="text-xs uppercase tracking-wide text-slate-500">Nueva medición</p>
            </div>
          </div>

          <div className="ml-3 hidden items-center gap-1.5 text-xs text-slate-500 md:flex">
            <Calendar className="h-3.5 w-3.5" />
            <span>Hoy · {active.label}</span>
          </div>

          <span className="ml-auto hidden text-xs font-bold uppercase tracking-widest text-red-700 sm:inline">
            MEDIASSWINT
          </span>
        </div>
      </header>

      <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
          Compará prendas · después de paciente
        </p>
        <div
          className="mt-3 grid grid-cols-2 gap-2 sm:max-w-xl"
          role="tablist"
          aria-label="Prenda de preview"
        >
          {(Object.keys(GARMENTS) as PreviewGarment[]).map((id) => {
            const entry = GARMENTS[id];
            const selected = garment === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectGarment(id)}
                className={`min-h-11 rounded-full px-3 py-2 text-left text-sm font-semibold transition-all ${
                  selected
                    ? "bg-brand text-white shadow-[0_8px_18px_rgba(179,3,3,0.28)]"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span className="block leading-tight">{entry.shortName}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Prenda: <strong className="text-slate-900">{active.label}</strong>
          <span className="mx-2 text-slate-300">·</span>
          Clase: <strong className="text-slate-900">ejemplo</strong>
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <MeasurementShell
          key={garment}
          templateSnapshot={snapshot}
          valuesByKey={valuesByKey}
          sex="female"
          onValueChange={(key, value) =>
            setValuesByKey((prev) => ({ ...prev, [key]: value }))
          }
          footer={
            <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
              <p className="text-center text-sm text-slate-500">
                Preview: llená los cuadros. En patients real esto guarda al servidor.
              </p>
            </div>
          }
        />
      </div>
    </div>
  );
}
