"use client";

import { motion } from "framer-motion";
import { Save, CheckCircle2 } from "lucide-react";

type ProgressFooterProps = {
  filledCount: number;
  totalCount: number;
  saving: boolean;
  onSaveDraft: () => void;
  onComplete: () => void;
  /**
   * When set, completion is disabled and this explains why. Used when the
   * session's template snapshot is degraded/empty so a partial head session
   * can never be finalized silently. Draft saving stays available so measured
   * values are not lost.
   */
  completeBlockedReason?: string | null;
};

export function ProgressFooter({
  filledCount,
  totalCount,
  saving,
  onSaveDraft,
  onComplete,
  completeBlockedReason = null,
}: ProgressFooterProps) {
  const percentage = totalCount > 0 ? Math.round((filledCount / totalCount) * 100) : 0;
  const isComplete = filledCount === totalCount && totalCount > 0;

  return (
    <footer
      className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 shadow-sm backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex flex-col gap-2 px-4 py-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-4">
        <div className="flex-1 space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <span className="flex-1">Progreso de la toma de medidas</span>
            <span className="shrink-0 rounded-full bg-navy/5 px-2.5 py-1 text-xs font-semibold tabular-nums text-navy ring-1 ring-navy/10">
              {filledCount}/{totalCount} zonas
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 sm:h-2.5">
            <motion.div
              className={`h-full rounded-full ${isComplete ? "bg-emerald-500" : "bg-brand"}`}
              initial={false}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            />
          </div>
          <p className="text-xs leading-snug text-slate-500">
            {completeBlockedReason
              ? completeBlockedReason
              : isComplete
                ? "Todas las zonas están registradas. Ya podés cerrar la sesión."
                : `${percentage}% completado. Podés guardar borrador o finalizar con pendientes si el caso clínico lo requiere.`}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 min-[420px]:flex-row lg:w-auto lg:justify-end lg:gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={onSaveDraft}
            className="flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 min-[420px]:w-auto lg:w-auto"
          >
            <Save className="w-4 h-4" />
            <span className="hidden sm:inline">Guardar borrador</span>
          </button>
          <button
            type="button"
            disabled={saving || completeBlockedReason !== null}
            title={completeBlockedReason ?? undefined}
            data-complete-blocked={completeBlockedReason !== null ? "true" : "false"}
            onClick={onComplete}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 lg:w-auto lg:flex-none ${
              isComplete ? "bg-emerald-600 hover:bg-emerald-700" : "bg-brand hover:bg-brand-strong"
            }`}
          >
            {isComplete ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Finalizar sesión</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Finalizar con pendientes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
