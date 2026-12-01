"use client";

import { useSyncExternalStore } from "react";
import { ArrowRight, BookOpen } from "lucide-react";

import { BrandLockup } from "../brand/brand-mark";
import { Button } from "../ui/button";
import { MeasurementGuideExample } from "./measurement-guide-example";

type DashboardWelcomeProps = {
  userName: string | null;
  openDrafts: number;
  activeOperations: number;
};

function todayLabel(): string {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

function subscribeNever(): () => void {
  return () => undefined;
}

export function DashboardWelcome({
  userName,
  openDrafts,
  activeOperations,
}: DashboardWelcomeProps) {
  const greetingName = userName?.trim() || "equipo";
  // Client-only date avoids SSR locale mismatch / hydration noise.
  const dateLabel = useSyncExternalStore(subscribeNever, todayLabel, () => "");

  return (
    <section
      aria-label="Bienvenida del día"
      className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch"
    >
      {/* Light panel — paper-form clarity, never a black first load */}
      <div className="relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-[1.75rem] bg-white px-6 py-8 shadow-elevated ring-1 ring-slate-200/80 sm:px-9 sm:py-10">
        <div
          className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-brand/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative space-y-6">
          <BrandLockup variant="full" />
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">
            {dateLabel ? `Hoy · ${dateLabel}` : "Hoy"}
          </p>
          <div className="space-y-3">
            <h2 className="font-display text-[2.15rem] font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-[2.45rem]">
              Hola, {greetingName}
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Acá no se mide. Flujo: paciente (datos demográficos) → tipo de prenda → medición →
              operación. Claro, ordenado, como el papel.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button href="/patients" variant="primary" size="lg">
              Ir a pacientes
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Button>
            <Button href="/help" variant="secondary" size="lg">
              <BookOpen size={18} strokeWidth={1.75} aria-hidden="true" />
              Manual
            </Button>
          </div>
        </div>

        <dl className="relative grid max-w-lg grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-200/80">
            <dt className="text-sm font-medium text-slate-500">Mediciones abiertas</dt>
            <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">
              {openDrafts}
            </dd>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-200/80">
            <dt className="text-sm font-medium text-slate-500">Operaciones activas</dt>
            <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">
              {activeOperations}
            </dd>
          </div>
        </dl>
      </div>

      <MeasurementGuideExample />
    </section>
  );
}
