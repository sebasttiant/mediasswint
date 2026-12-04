"use client";

import { useSyncExternalStore } from "react";
import { ArrowRight, BookOpen, ClipboardList } from "lucide-react";

import { Button } from "../ui/button";

type DashboardWelcomeProps = {
  userName: string | null;
  /** Modules the user may open; only their quick links are rendered. */
  modules: readonly string[];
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

export function DashboardWelcome({ userName, modules }: DashboardWelcomeProps) {
  const greetingName = userName?.trim() || "equipo";
  // Client-only date avoids SSR locale mismatch / hydration noise.
  const dateLabel = useSyncExternalStore(subscribeNever, todayLabel, () => "");

  return (
    <section
      aria-label="Bienvenida del día"
      className="relative overflow-hidden rounded-[1.75rem] bg-[#111113] px-6 py-8 text-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.55)] sm:px-10 sm:py-10"
    >
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand/30 blur-[90px]"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand via-brand to-transparent"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-300">
            {dateLabel ? `Hoy · ${dateLabel}` : "Hoy"}
          </p>
          <h2 className="mt-3 text-[2rem] font-extrabold leading-[1.1] tracking-tight sm:text-[2.5rem]">
            Hola, {greetingName}
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-400">
            Pacientes, medidas y operaciones del día en un solo lugar.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {modules.includes("patients") && (
            <Button href="/patients" variant="primary" size="lg">
              Ir a pacientes
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Button>
          )}
          {modules.includes("operations") && (
            <Button href="/operations" variant="secondary" size="lg" className="border-white/15 bg-white/10 text-white hover:bg-white/15">
              <ClipboardList size={18} strokeWidth={1.75} aria-hidden="true" />
              Operaciones
            </Button>
          )}
          <Button href="/help" variant="secondary" size="lg" className="border-white/15 bg-white/10 text-white hover:bg-white/15">
            <BookOpen size={18} strokeWidth={1.75} aria-hidden="true" />
            Manual
          </Button>
        </div>
      </div>
    </section>
  );
}
