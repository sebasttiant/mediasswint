import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

import { HELP_GUIDE_SECTIONS, getHelpGuideToc, type HelpGuideSketchRow } from "@/lib/help-guide";

import { Button } from "../../_components/ui/button";

const SKETCH_TONE: Record<HelpGuideSketchRow["tone"], string> = {
  brand: "border-brand/30 bg-brand/10 text-brand",
  clinical: "border-clinical-300 bg-clinical-50 text-clinical-800",
  muted: "border-slate-300 bg-slate-50 text-slate-700",
  mint: "border-mint-300 bg-mint-50 text-mint-800",
};

function GuideSketch({ rows }: { rows: readonly HelpGuideSketchRow[] }) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
      aria-hidden="true"
    >
      <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
        <span className="h-3 w-3 rounded-full bg-brand/80" />
        <span className="h-3 w-3 rounded-full bg-slate-200" />
        <span className="h-3 w-3 rounded-full bg-slate-200" />
        <span className="ml-auto h-2.5 w-20 rounded-full bg-slate-100" />
      </div>
      <div className="space-y-2.5">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`rounded-xl border px-3.5 py-3 text-sm font-semibold tracking-wide ${SKETCH_TONE[row.tone]}`}
          >
            {row.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function HelpGuideView() {
  const toc = getHelpGuideToc();

  return (
    <div className="space-y-10" data-help-guide="true">
      <section
        aria-label="Cómo usar esta guía"
        className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-5 py-7 shadow-card sm:px-8 md:px-10 md:py-9"
      >
        <div className="relative z-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Manual in-app</p>
            <h2 className="font-display text-[1.85rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
              Clara, grande y paso a paso
            </h2>
            <p className="max-w-2xl text-lg leading-relaxed text-slate-700">
              Pensada para usarla en clínica: tipografía legible, botones cómodos y el mismo flujo de
              siempre — paciente → medición según el modelo de prenda → operación → caja.
            </p>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-brand/10 px-3.5 py-1.5 text-sm font-semibold text-brand">
                Fácil de leer
              </span>
              <span className="rounded-full bg-clinical-50 px-3.5 py-1.5 text-sm font-semibold text-clinical-800">
                100% responsive
              </span>
              <span className="rounded-full bg-mint-50 px-3.5 py-1.5 text-sm font-semibold text-mint-800">
                Según cada modelo
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-5">
            <div className="mb-3 flex items-center gap-2 text-slate-800">
              <BookOpen size={20} className="text-brand" aria-hidden="true" />
              <p className="text-base font-bold">Índice rápido</p>
            </div>
            <nav aria-label="Índice del manual" className="grid gap-2.5 sm:grid-cols-2">
              {toc.map((entry, index) => (
                <a
                  key={entry.id}
                  href={entry.href}
                  className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base font-medium text-slate-900 transition-colors hover:border-brand/40 hover:bg-brand/5"
                >
                  <span className="font-mono text-xs text-slate-500">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate">{entry.title}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>
        <div className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-clinical-100/70 blur-2xl" />
        <div className="pointer-events-none absolute -right-8 top-0 h-36 w-36 rounded-full bg-brand/10 blur-2xl" />
      </section>

      <div className="space-y-12">
        {HELP_GUIDE_SECTIONS.map((section, index) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`help-${section.id}-title`}
            className="scroll-mt-28 border-t border-slate-200 pt-10"
          >
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 font-mono text-base font-bold text-brand">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <h3
                  id={`help-${section.id}-title`}
                  className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]"
                >
                  {section.title}
                </h3>
                <p className="mt-1 text-sm font-medium text-slate-500">{section.routeLabel}</p>
              </div>
            </div>

            {/* Text first on small screens so the path is readable before the sketch. */}
            <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
              <div className="order-1 space-y-5 lg:order-2">
                <p className="text-lg leading-relaxed text-slate-700">{section.summary}</p>
                <ol className="space-y-4">
                  {section.steps.map((step, stepIndex) => (
                    <li key={step} className="flex gap-3.5 text-base text-slate-800">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                        {stepIndex + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
                <Button href={section.route} variant="secondary" size="md" className="min-h-11 px-5 text-base">
                  Ir a {section.routeLabel}
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
              </div>
              <div className="order-2 lg:order-1">
                <GuideSketch rows={section.sketch} />
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-navy px-5 py-7 text-white shadow-elevated sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">Atajo</p>
        <p className="mt-2 max-w-2xl font-display text-2xl font-bold leading-snug tracking-tight sm:text-[1.7rem]">
          En computadora, Ctrl+K abre la búsqueda rápida. En celular, usá el menú o el índice de esta
          guía: todo queda a un toque.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-white underline-offset-4 hover:underline"
        >
          Volver al panel
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
