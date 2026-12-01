import Link from "next/link";
import { ArrowUpRight, ClipboardList, Ruler, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type QuickAction = {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: "brand" | "ink" | "soft";
};

const ACTIONS: readonly QuickAction[] = [
  {
    href: "/patients",
    title: "Paciente",
    description: "Buscar o crear ficha",
    icon: UserRound,
    tone: "brand",
  },
  {
    href: "/patients",
    title: "Medición",
    description: "Empezar por el modelo",
    icon: Ruler,
    tone: "ink",
  },
  {
    href: "/operations",
    title: "Operaciones",
    description: "Cola de producción",
    icon: ClipboardList,
    tone: "soft",
  },
];

const TONE: Record<QuickAction["tone"], string> = {
  brand: "bg-brand text-white shadow-[0_10px_22px_rgba(179,3,3,0.28)]",
  ink: "bg-navy text-white shadow-[0_10px_22px_rgba(15,23,42,0.22)]",
  soft: "bg-slate-100 text-slate-800 ring-1 ring-slate-200",
};

export function QuickActions() {
  return (
    <section aria-label="Acciones rápidas" className="grid gap-3 sm:grid-cols-3">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.title}
            href={action.href}
            className="group flex min-h-[6.25rem] items-center gap-4 rounded-[1.35rem] bg-white px-5 py-4 shadow-sm ring-1 ring-slate-200/80 transition-all hover:-translate-y-0.5 hover:shadow-md hover:ring-brand/25"
          >
            <span
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${TONE[action.tone]}`}
            >
              <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-slate-900">
                {action.title}
                <ArrowUpRight
                  size={18}
                  strokeWidth={2}
                  className="text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1 block text-sm leading-snug text-slate-500">
                {action.description}
              </span>
            </span>
          </Link>
        );
      })}
    </section>
  );
}
