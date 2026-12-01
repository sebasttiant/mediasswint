"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, User } from "lucide-react";

import { buildMrTemplate } from "@/lib/mr-template";
import type { TemplateSnapshot } from "@/lib/measurements";
import { MeasurementShell } from "../../patients/[id]/measurements/new/_components/measurement-shell";

/**
 * Local-only preview of the REAL patients measurement UI (MR shell).
 * No auth / no DB — same MeasurementShell used after patient + garment.
 * Open http://127.0.0.1:3133/ux-preview/measure
 */
function buildPreviewSnapshot(): TemplateSnapshot {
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
}

export default function UxPreviewMeasurePage() {
  const snapshot = useMemo(() => buildPreviewSnapshot(), []);
  const [valuesByKey, setValuesByKey] = useState<Record<string, string>>({});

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
            <span>Hoy · Media a la rodilla (MR)</span>
          </div>

          <span className="ml-auto hidden text-xs font-bold uppercase tracking-widest text-red-700 sm:inline">
            MEDIASSWINT
          </span>
        </div>
      </header>

      <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
          Paso medición · después de paciente y prenda
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Prenda: <strong className="text-slate-900">Media a la rodilla</strong>
          <span className="mx-2 text-slate-300">·</span>
          Clase: <strong className="text-slate-900">ejemplo</strong>
          <span className="mx-2 text-slate-300">·</span>
          Diagnóstico: <strong className="text-slate-900">—</strong>
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <MeasurementShell
          templateSnapshot={snapshot}
          valuesByKey={valuesByKey}
          sex="female"
          onValueChange={(key, value) =>
            setValuesByKey((prev) => ({ ...prev, [key]: value }))
          }
          footer={
            <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
              <p className="text-center text-sm text-slate-500">
                Preview: llená los cuadros del formato. En patients real esto guarda al servidor.
              </p>
            </div>
          }
        />
      </div>
    </div>
  );
}
