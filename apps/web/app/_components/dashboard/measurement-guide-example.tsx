"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * First-screen guide: complete how-to images (diagram + Nota), never cut off.
 * Does NOT capture measurements — that starts after patient + garment context.
 */
type GuideSection = "mr" | "mp" | "brazos" | "mascara";

type SectionConfig = {
  id: GuideSection;
  label: string;
  formatName: string;
  how: string;
  note: string;
  imageSrc: string;
  imageAlt: string;
};

const CLINICAL_NOTE =
  "Piernas deshinchadas, medidas preferible por la mañana, paciente acostado; completar todos los campos.";

const SECTIONS: readonly SectionConfig[] = [
  {
    id: "mr",
    label: "MR / Pierna",
    formatName: "Media a la rodilla",
    how: "Cinta en cada circunferencia de la pierna; distancias en los intermedios. Derecha e izquierda iguales.",
    note: CLINICAL_NOTE,
    imageSrc: "/format-refs/guide-mr.png",
    imageAlt: "Cómo medir media a la rodilla completo, con nota clínica",
  },
  {
    id: "mp",
    label: "MP / Cintura",
    formatName: "Media pantalón y bermuda",
    how: "Cinta alrededor del contorno (cintura, cadera, ingle…) y distancias entre puntos.",
    note: CLINICAL_NOTE,
    imageSrc: "/format-refs/guide-mp.png",
    imageAlt: "Cómo medir media pantalón completo, con nota clínica",
  },
  {
    id: "brazos",
    label: "Brazos",
    formatName: "Chaqueta y brazos",
    how: "Cada manga se mide por segmentos (5A / 5B).",
    note: "Completá todos los campos del formato de mangas.",
    imageSrc: "/format-refs/guide-brazos.png",
    imageAlt: "Cómo medir chaqueta y brazos completo",
  },
  {
    id: "mascara",
    label: "Cabeza",
    formatName: "Máscara y mentonera",
    how: "Solo cabeza: frente y perfil, cinta en el contorno que toca.",
    note: "Completá todos los campos del formato de cabeza.",
    imageSrc: "/format-refs/guide-mascara.png",
    imageAlt: "Cómo medir máscara y mentonera completo",
  },
];

export function MeasurementGuideExample() {
  const [section, setSection] = useState<GuideSection>("mr");
  const active = useMemo(
    () => SECTIONS.find((entry) => entry.id === section) ?? SECTIONS[0]!,
    [section],
  );

  return (
    <aside
      aria-label="Cómo se mide"
      className="flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-elevated ring-1 ring-slate-200/80"
    >
      <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
          Solo cómo se mide
        </p>
        <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900">
          {active.formatName}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{active.how}</p>
        <p className="mt-2 rounded-xl bg-brand/5 px-3 py-2 text-xs leading-relaxed text-slate-700 ring-1 ring-brand/10">
          <span className="font-bold text-brand">Nota: </span>
          {active.note}
        </p>
      </div>

      <div className="flex flex-1 items-start justify-center overflow-auto bg-slate-50 px-3 py-4 sm:px-5">
        <figure className="w-full max-w-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active.imageSrc}
            alt={active.imageAlt}
            className="keep-light mx-auto h-auto w-full rounded-xl bg-white object-contain shadow-sm ring-1 ring-slate-200/70"
          />
        </figure>
      </div>

      <div className="space-y-3 border-t border-slate-100 px-5 py-4 sm:px-6">
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          role="tablist"
          aria-label="Ver cómo se mide otro formato"
        >
          {SECTIONS.map((entry) => {
            const selected = entry.id === section;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSection(entry.id)}
                className={`min-h-11 rounded-full px-2.5 py-2 text-sm font-semibold transition-all ${
                  selected
                    ? "bg-brand text-white shadow-[0_8px_18px_rgba(179,3,3,0.28)]"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </div>

        <p className="text-sm leading-relaxed text-slate-600">
          Acá no se mide. Primero paciente (datos demográficos) → tipo de prenda → recién ahí la
          toma con límites en cm.
        </p>
        <Link
          href="/patients"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(179,3,3,0.28)] transition-colors hover:bg-brand-strong sm:w-auto"
        >
          Ir a paciente y medir
          <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
