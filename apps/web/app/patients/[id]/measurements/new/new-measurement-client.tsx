"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { User } from "lucide-react";

import { normalizePatientSex, resolveBodyFigureSex } from "@/lib/body-figure-sex";
import {
  GARMENT_CATALOG,
  getGarmentSnapshot,
  isGarmentSelectionValid,
  resolveGarmentDisplay,
  resolveGarmentSelectValue,
  resolveLegacyGarmentSelectOption,
} from "@/lib/garment-catalog";
import type { TemplateSnapshot } from "@/lib/measurements";
import { isMpBermudaFixedField, MP_BERMUDA_TEMPLATE_CODE } from "@/lib/mp-bermuda-template";
import { toClinicDatetimeLocal } from "@/lib/datetime";
import { completionFieldErrors, interpretSaveResponse } from "@/lib/measurement-save-outcome";

import {
  getFilledZoneIdsFromValues,
  withMpBermudaFixedValues,
  getHeadLayoutCompletionBlock,
} from "../measurements-ui";
import { PatientHeaderStrip } from "./_components/patient-header-strip";
import { MeasurementShell } from "./_components/measurement-shell";
import { ProgressFooter } from "./_components/progress-footer";

type DraftResponse = {
  id: string;
  templateSnapshot: TemplateSnapshot;
};

type DraftState = DraftResponse & {
  valuesByKey: Record<string, string>;
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

type NewMeasurementClientProps = {
  patientId: string;
  patientName: string;
  patientSex: string | null;
  initialDraft?: {
    id: string;
    templateSnapshot: TemplateSnapshot;
    valuesByKey: Record<string, number | null>;
    measuredAt: Date;
    garmentType: string | null;
    compressionClass: string | null;
    diagnosis: string | null;
    notes: string | null;
    patientSex?: string | null;
    metadata?: Record<string, unknown> | null;
  };
};

function toDatetimeLocalValue(date: Date): string {
  // Clinic-timezone, deterministic across server/client (no getTimezoneOffset).
  return toClinicDatetimeLocal(date);
}

function toIsoInstant(datetimeLocal: string): string {
  return new Date(datetimeLocal).toISOString();
}

function valuesPayload(valuesByKey: Record<string, string>): Record<string, number | null> {
  const payload: Record<string, number | null> = {};
  for (const [key, raw] of Object.entries(valuesByKey)) {
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    payload[key] = Number(trimmed);
  }
  return payload;
}

function stringsFromSavedValues(valuesByKey: Record<string, number | null>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(valuesByKey)) {
    if (value !== null) result[key] = String(value);
  }
  return result;
}

function countTotalZones(templateSnapshot: TemplateSnapshot): number {
  let total = 0;
  for (const section of templateSnapshot.sections) {
    for (const field of section.fields) {
      // Printed fixed MP/Bermuda values are never typed, so they are not progress.
      if (templateSnapshot.code === MP_BERMUDA_TEMPLATE_CODE && isMpBermudaFixedField(field.key)) continue;
      total += 1;
    }
  }
  return total;
}

export default function NewMeasurementClient({ patientId, patientName, patientSex, initialDraft }: NewMeasurementClientProps) {
  const router = useRouter();
  const [measuredAt, setMeasuredAt] = useState(() => toDatetimeLocalValue(initialDraft?.measuredAt ?? new Date()));
  const [garmentType, setGarmentType] = useState(() =>
    resolveGarmentSelectValue(initialDraft?.garmentType, initialDraft?.metadata),
  );
  const [compressionClass, setCompressionClass] = useState(initialDraft?.compressionClass ?? "");
  const [diagnosis, setDiagnosis] = useState(initialDraft?.diagnosis ?? "");
  const [notes, setNotes] = useState(initialDraft?.notes ?? "");
  const [draft, setDraft] = useState<DraftState | null>(() => initialDraft
    ? {
        id: initialDraft.id,
        templateSnapshot: initialDraft.templateSnapshot,
        valuesByKey: stringsFromSavedValues(initialDraft.valuesByKey),
      }
    : null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const patientSexSnapshot = initialDraft?.patientSex ?? patientSex;
  const bodyFigureSex = resolveBodyFigureSex(patientSexSnapshot);

  const filledCount = draft
    ? getFilledZoneIdsFromValues(
        draft.templateSnapshot,
        withMpBermudaFixedValues(draft.templateSnapshot, draft.valuesByKey),
      ).size
    : 0;

  const totalCount = draft ? countTotalZones(draft.templateSnapshot) : 0;

  // Visible garment context while capturing values (incl. edit/reload), so a
  // selected catalog garment or preserved legacy free-text is never hidden.
  const garmentDisplay = resolveGarmentDisplay(garmentType, initialDraft?.metadata);

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isGarmentSelectionValid(garmentType)) {
      setError("Seleccioná un tipo de prenda para iniciar la medición.");
      setSaveStatus("error");
      return;
    }

    setSaveStatus("saving");
    setError(null);

    try {
      const response = await fetch(`/api/patients/${encodeURIComponent(patientId)}/measurements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          measuredAt: toIsoInstant(measuredAt),
          garmentType,
          compressionClass,
          diagnosis,
          notes,
          productFlags: null,
          patientSex: normalizePatientSex(patientSex),
          metadata: {
            garmentSnapshot: getGarmentSnapshot(garmentType) ?? undefined,
          },
        }),
      });

      if (!response.ok) {
        setError("No se pudo crear la medición. Revisá los datos iniciales.");
        setSaveStatus("error");
        return;
      }

      const created = (await response.json()) as DraftResponse;
      setDraft({ ...created, valuesByKey: {} });
      setSaveStatus("idle");
    } catch {
      setError("No se pudo crear la medición");
      setSaveStatus("error");
    }
  }

  async function saveValues(complete: boolean) {
    if (!draft) return;
    setSaveStatus("saving");
    setError(null);
    // Each attempt reports only its own field errors, never a previous response's.
    setFieldErrors({});

    try {
      const response = await fetch(
        `/api/patients/${encodeURIComponent(patientId)}/measurements/${encodeURIComponent(draft.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            valuesByKey: valuesPayload(withMpBermudaFixedValues(draft.templateSnapshot, draft.valuesByKey)),
            complete,
            measuredAt: toIsoInstant(measuredAt),
            garmentType,
            compressionClass,
            diagnosis,
            notes,
            productFlags: null,
          }),
        },
      );

      // A refused completion still persisted the draft. Reporting it as a save
      // failure would push the clinician to re-enter data that is already
      // stored, so the outcome is interpreted rather than assumed from `ok`.
      let payload: unknown = null;
      try {
        payload = (await response.json()) as unknown;
      } catch {
        payload = null;
      }

      const outcome = interpretSaveResponse(response.status, payload);

      if (outcome.kind === "draft-saved-completion-refused") {
        setError(outcome.message);
        setFieldErrors(completionFieldErrors(payload));
        // The values ARE saved, so the status must not read as an error.
        setSaveStatus("saved");
        return;
      }

      if (outcome.kind === "failed") {
        setError(outcome.message);
        // A 400 names the out-of-range fields; mark them like a refused completion.
        setFieldErrors(completionFieldErrors(payload));
        setSaveStatus("error");
        return;
      }

      setSaveStatus("saved");
      router.push(`/patients/${encodeURIComponent(patientId)}/measurements/${encodeURIComponent(draft.id)}`);
      router.refresh();
    } catch {
      setError("No se pudieron guardar las medidas");
      setSaveStatus("error");
    }
  }

  function updateValue(key: string, value: string) {
    setFieldErrors((current) => {
      return Object.fromEntries(Object.entries(current).filter(([fieldKey]) => fieldKey !== key));
    });
    setDraft((current) =>
      current ? { ...current, valuesByKey: { ...current.valuesByKey, [key]: value } } : current,
    );
  }

  if (!draft) {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col">
        <PatientHeaderStrip
          patientId={patientId}
          patientName={patientName}
          measuredAt={measuredAt}
          saveStatus={saveStatus}
        />

        <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-6">
          <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            {/* Session context rail — orients the clinician inside the flow */}
            <aside className="flex h-fit flex-col gap-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-3 bg-gradient-to-br from-navy via-navy-soft to-brand-strong px-6 py-5 text-white">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
                  <User className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">{patientName}</p>
                  <p className="text-xs font-medium uppercase tracking-wide text-white/70">
                    Nueva sesión de medición
                  </p>
                </div>
              </div>

              <ol className="flex flex-col gap-1 px-6">
                {[
                  { n: 1, label: "Contexto", desc: "Datos de la sesión", active: true },
                  { n: 2, label: "Medición", desc: "Toma de medidas por zona", active: false },
                  { n: 3, label: "Cierre", desc: "Guardar borrador o finalizar", active: false },
                ].map((step) => (
                  <li key={step.n} className="flex items-start gap-3 px-1 py-1.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        step.active ? "bg-red-700 text-white" : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {step.n}
                    </span>
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          step.active ? "text-slate-900" : "text-slate-500"
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="text-xs text-slate-400">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <p className="px-6 pb-6 text-xs leading-relaxed text-slate-500">
                Completá el contexto clínico para iniciar la toma de medidas. Durante la sesión vas
                a poder guardar borrador o finalizar con pendientes.
              </p>
            </aside>

            {/* Context form */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="bg-gradient-to-br from-navy via-navy-soft to-brand-strong px-6 py-4 text-white">
                <h2 className="text-base font-bold">Contexto de medición</h2>
                <p className="mt-0.5 text-sm text-white/75">
                  Datos generales que encabezan la sesión de toma de medidas.
                </p>
              </div>

              <form onSubmit={createDraft} className="p-6">
                {error ? (
                  <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Fecha y hora *
                    </span>
                    <input
                      type="datetime-local"
                      required
                      value={measuredAt}
                      onChange={(event) => setMeasuredAt(event.target.value)}
                      className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Tipo de prenda *
                    </span>
                    <select
                      required
                      value={garmentType}
                      onChange={(event) => setGarmentType(event.target.value)}
                      className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                    >
                      <option value="">— Seleccionar prenda —</option>
                      {(() => {
                        const legacyOption = resolveLegacyGarmentSelectOption(garmentType);
                        return legacyOption ? (
                          <option value={legacyOption.value}>{legacyOption.label}</option>
                        ) : null;
                      })()}
                      {Object.values(
                        GARMENT_CATALOG.reduce<Record<string, typeof GARMENT_CATALOG[number][]>>(
                          (groups, option) => {
                            const list = groups[option.family] ?? [];
                            list.push(option);
                            groups[option.family] = list;
                            return groups;
                          },
                          {},
                        ),
                      ).map((groupOptions) => (
                        <optgroup key={groupOptions[0]!.family} label={groupOptions[0]!.family}>
                          {groupOptions.map((option) => (
                            <option key={option.reference} value={option.reference}>
                              {option.reference} — {option.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Clase de compresión
                    </span>
                    <input
                      value={compressionClass}
                      onChange={(event) => setCompressionClass(event.target.value)}
                      placeholder="Ej: Clase II"
                      className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Diagnóstico
                    </span>
                    <input
                      value={diagnosis}
                      onChange={(event) => setDiagnosis(event.target.value)}
                      placeholder="Ej: Insuficiencia venosa"
                      className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Notas
                    </span>
                    <textarea
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                      className="resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </label>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <p className="text-xs text-slate-500">Los campos marcados con * son obligatorios.</p>
                  <button
                    type="submit"
                    disabled={saveStatus === "saving"}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saveStatus === "saving" ? "Creando..." : "Iniciar toma de medidas →"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    // Mobile/tablet: the page itself scrolls (header + footer stay pinned via
    // their own `sticky`), so the measurement fields are never trapped behind
    // the footer. Desktop (lg+) keeps the fixed-height, internally-scrolled
    // 3-column layout untouched.
    <div className="h-dvh flex flex-col overflow-y-auto lg:overflow-hidden bg-white">
      <PatientHeaderStrip
        patientId={patientId}
        patientName={patientName}
        measuredAt={measuredAt}
        saveStatus={saveStatus}
      />

      {error ? (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-red-700 text-sm text-center">
          {error}
        </div>
      ) : null}

      {garmentDisplay ? (
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-slate-700 text-sm text-center">
          Prenda: <span className="font-semibold">{garmentDisplay}</span>
        </div>
      ) : null}

      <MeasurementShell
        templateSnapshot={draft.templateSnapshot}
        valuesByKey={draft.valuesByKey}
        fieldErrors={fieldErrors}
        sex={bodyFigureSex}
        onValueChange={updateValue}
        footer={
          <ProgressFooter
            filledCount={filledCount}
            totalCount={totalCount}
            saving={saveStatus === "saving"}
            onSaveDraft={() => saveValues(false)}
            onComplete={() => saveValues(true)}
            completeBlockedReason={getHeadLayoutCompletionBlock(draft.templateSnapshot)}
          />
        }
      />
    </div>
  );
}
