import Link from "next/link";
import { ClipboardPlus, Plus } from "lucide-react";

import type { PatientSummary } from "./patient-detail-summary";

type PatientSummaryStripProps = {
  summary: PatientSummary;
  pendingBalanceLabel: string;
  newMeasurementHref: string;
  onNewOperation: () => void;
};

function Figure({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "warning" }) {
  return (
    <div className="min-w-[7.5rem] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums text-navy">{value}</p>
      {hint ? (
        <p className={tone === "warning" ? "text-xs font-medium text-amber-700" : "text-xs text-slate-500"}>{hint}</p>
      ) : null}
    </div>
  );
}

/** Top strip of the patient page: who the patient is, the numbers that matter and the two main actions. */
export function PatientSummaryStrip({
  summary,
  pendingBalanceLabel,
  newMeasurementHref,
  onNewOperation,
}: PatientSummaryStripProps) {
  return (
    <section aria-label="Resumen del paciente" className="grid gap-3">
      {summary.identityLine ? (
        <p data-testid="patient-identity" className="text-sm font-medium text-slate-600">
          {summary.identityLine}
        </p>
      ) : null}
      <div className="flex flex-wrap items-stretch gap-3">
        <Figure
          label="Mediciones"
          value={String(summary.measurementCount)}
          hint={summary.draftCount > 0 ? `${summary.draftCount} en borrador` : undefined}
          tone="warning"
        />
        <Figure label="Operaciones activas" value={String(summary.activeOperationCount)} />
        <Figure label="Saldo pendiente" value={pendingBalanceLabel} />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Link
            href={newMeasurementHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ClipboardPlus className="size-4" aria-hidden="true" />
            Nueva medición
          </Link>
          <button
            type="button"
            onClick={onNewOperation}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-navy shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Plus className="size-4" aria-hidden="true" />
            Nueva operación
          </button>
        </div>
      </div>
    </section>
  );
}
