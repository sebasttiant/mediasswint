import Link from "next/link";
import { ArrowRight, Ruler } from "lucide-react";

import { BrandLockup } from "../_components/brand/brand-mark";
import { DashboardWelcome } from "../_components/dashboard/dashboard-welcome";
import { QuickActions } from "../_components/dashboard/quick-actions";
import { KpiCard } from "../_components/dashboard/kpi-card";
import { Card, CardBody, CardHeader } from "../_components/ui/card";
import { PageHeader } from "../_components/ui/page-header";

/**
 * Local-only visual preview of the dashboard UX (no auth, no database).
 * Open http://127.0.0.1:3133/ux-preview while reviewing feat/ux-modern-impact.
 * Measurement UI (same shell as patients): /ux-preview/measure
 */
export default function UxPreviewPage() {
  return (
    <main className="min-h-dvh">
      <div className="mx-auto w-full max-w-[96rem] space-y-7 px-4 py-6 sm:px-6 md:px-8 lg:px-10 xl:px-12">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[1.35rem] bg-white px-5 py-4 shadow-sm ring-1 ring-slate-200/80">
          <BrandLockup variant="full" />
          <p className="text-sm font-medium text-slate-500">Preview local · sin deploy</p>
        </div>

        <Link
          href="/ux-preview/measure"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[1.35rem] bg-brand px-5 py-4 text-white shadow-[0_10px_24px_rgba(179,3,3,0.28)] transition-colors hover:bg-brand-strong"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-white/15">
              <Ruler size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/80">
                Ver medición como en patients
              </p>
              <p className="font-display text-lg font-bold leading-tight sm:text-xl">
                Misma pantalla de medidas (MR) · sin login
              </p>
            </div>
          </div>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-brand">
            Abrir
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </span>
        </Link>

        <PageHeader
          kicker="PREVIEW LOCAL · sin deploy"
          title="Panel de gestión"
          subtitle="Ejemplo del dashboard. Pacientes pide login; la medición real se previsualiza acá arriba sin auth."
        />

        {/* Dashboard example only — real demographics/garment/measure live under /patients */}
        <DashboardWelcome userName="María" openDrafts={3} activeOperations={5} />

        <QuickActions />

        <section aria-label="Indicadores de ejemplo" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon="users"
            iconClassName="bg-slate-100 text-slate-700"
            label="Pacientes totales"
            value={128}
          />
          <KpiCard
            icon="calendar"
            iconClassName="bg-brand/10 text-brand"
            label="Creados hoy"
            value={4}
          />
          <KpiCard
            icon="activity"
            iconClassName="bg-slate-100 text-slate-700"
            label="Finalizadas hoy"
            value={7}
          />
          <KpiCard
            icon="briefcase"
            iconClassName="bg-slate-100 text-slate-700"
            label="Operaciones activas"
            value={5}
          />
        </section>

        <Card>
          <CardHeader title="Trabajo de hoy (ejemplo)" />
          <CardBody>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 px-4 py-4">
                <p className="text-sm font-medium text-slate-500">Saldos por cobrar</p>
                <strong className="mt-2 block font-display text-4xl font-bold text-brand">0</strong>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-4">
                <p className="text-sm font-medium text-slate-500">Producción / entrega</p>
                <strong className="mt-2 block font-display text-4xl font-bold text-slate-900">2</strong>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-4">
                <p className="text-sm font-medium text-slate-500">Mediciones a continuar</p>
                <strong className="mt-2 block font-display text-4xl font-bold text-slate-900">3</strong>
              </div>
            </div>
          </CardBody>
        </Card>

        <p className="text-sm text-slate-500">
          Preview local. Producción todavía tiene el dashboard anterior hasta que autorices el merge.
          Medición MR (como patients):{" "}
          <Link href="/ux-preview/measure" className="font-semibold text-brand underline-offset-2 hover:underline">
            /ux-preview/measure
          </Link>
        </p>
      </div>
    </main>
  );
}
