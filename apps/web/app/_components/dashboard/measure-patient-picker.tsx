"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";

import { buildNewMeasurementHref } from "../../patients/[id]/patient-detail-helpers";
import { Modal } from "../ui/modal";

type PickerPatient = {
  id: string;
  fullName: string;
  documentNumber: string | null;
};

const SEARCH_DEBOUNCE_MS = 250;
const RESULT_LIMIT = 20;

/** A measurement always belongs to a patient, so the only target is that patient's new measurement. */
export function measureHrefForPatient(patientId: string): string {
  return buildNewMeasurementHref(patientId);
}

/**
 * Dashboard entry point for measuring: pick a patient, then go straight to their new
 * measurement. Replaces a link to the patient list, which did not start a measurement.
 */
export function MeasurePatientPicker() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(179,3,3,0.28)] transition-colors hover:bg-brand-strong sm:w-auto"
      >
        Ir a paciente y medir
        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
      </button>

      {open ? <PatientPickerDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Mounted only while open, so the router and search run only when the user asks for them. */
function PatientPickerDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<PickerPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: String(RESULT_LIMIT) });
        const normalized = query.trim();
        if (normalized) params.set("q", normalized);

        const response = await fetch(`/api/patients?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          setError("No se pudo cargar pacientes");
          setPatients([]);
          return;
        }
        setPatients((await response.json()) as PickerPatient[]);
      } catch {
        if (!controller.signal.aborted) setError("No se pudo cargar pacientes");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function choose(patientId: string) {
    onClose();
    router.push(measureHrefForPatient(patientId));
  }

  return (
    <Modal open onClose={onClose} title="Elegí paciente para medir">
      <label className="relative block">
        <span className="sr-only">Buscar paciente</span>
        <Search
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nombre o documento"
          className="min-h-11 w-full rounded-full border border-slate-200 bg-white py-2 pl-9 pr-4 text-sm text-slate-900 outline-none focus:border-brand"
        />
      </label>

      <div className="mt-4" aria-live="polite">
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {loading ? <p className="text-sm text-slate-500">Buscando…</p> : null}
        {!loading && !error && patients.length === 0 ? (
          <p className="text-sm text-slate-500">No hay pacientes para mostrar.</p>
        ) : null}
        {!loading && !error && patients.length > 0 ? (
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {patients.map((patient) => (
              <li key={patient.id}>
                <button
                  type="button"
                  onClick={() => choose(patient.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="min-w-0 truncate text-sm font-semibold text-slate-900">
                    {patient.fullName}
                  </span>
                  {patient.documentNumber ? (
                    <span className="shrink-0 text-xs text-slate-500">{patient.documentNumber}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Modal>
  );
}
