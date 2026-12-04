import Link from "next/link";
import { ArrowRight, ScrollText, ShieldCheck, UserCheck, UserCog } from "lucide-react";

import { Badge } from "../_components/ui/badge";
import { Card, CardBody, CardHeader } from "../_components/ui/card";
import { StatCard } from "../_components/ui/stat-card";

import type { AdminDestination, AdminDestinationKey, AdminOverview } from "./admin-view";

/** Same tints the sidebar gives each module, so a destination reads the same everywhere. */
const DESTINATION_TONE: Record<AdminDestinationKey, string> = {
  users: "bg-cyan-100 text-cyan-700",
  "audit-log": "bg-indigo-100 text-indigo-700",
  patients: "bg-rose-100 text-rose-700",
  operations: "bg-amber-100 text-amber-700",
};

function countLabel(value: number, capped: boolean): string {
  return capped ? `${value}+` : String(value);
}

function OverviewStats({ overview }: { overview: AdminOverview }) {
  return (
    <section aria-label="Resumen de administración" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard
        label="Usuarios registrados"
        value={countLabel(overview.totalUsers, overview.usersCapped)}
        icon={<UserCog size={18} aria-hidden="true" />}
        iconClassName="bg-cyan-100 text-cyan-700"
      />
      <StatCard
        label="Cuentas activas"
        value={countLabel(overview.activeUsers, overview.usersCapped)}
        icon={<UserCheck size={18} aria-hidden="true" />}
        iconClassName="bg-emerald-100 text-emerald-700"
      />
      <StatCard
        label="Administradores"
        value={countLabel(overview.adminUsers, overview.usersCapped)}
        icon={<ShieldCheck size={18} aria-hidden="true" />}
        iconClassName="bg-rose-100 text-rose-700"
      />
      <StatCard
        label="Eventos de auditoría"
        value={overview.auditTotal}
        icon={<ScrollText size={18} aria-hidden="true" />}
        iconClassName="bg-indigo-100 text-indigo-700"
      />
    </section>
  );
}

function RecentActivity({ overview }: { overview: AdminOverview }) {
  return (
    <Card>
      <CardHeader
        title="Actividad reciente"
        action={
          <Link
            href="/admin/audit-log"
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
          >
            Ver auditoría
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      />
      <CardBody>
        {overview.recent.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">Todavía no hay actividad registrada.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {overview.recent.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{item.actor}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <Badge variant={item.actionVariant}>{item.actionLabel}</Badge>
                    <span>{item.entityLabel}</span>
                  </p>
                </div>
                <time className="shrink-0 pt-0.5 text-xs font-medium text-slate-500">{item.when}</time>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

export function AdminDashboard({
  destinations,
  overview,
}: {
  destinations: readonly AdminDestination[];
  /** undefined = not requested; null = the data could not be loaded. */
  overview?: AdminOverview | null;
}) {
  return (
    <div className="space-y-6">
      {overview ? <OverviewStats overview={overview} /> : null}
      {overview === null ? (
        <p
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          No se pudo cargar el resumen. Los accesos siguen disponibles.
        </p>
      ) : null}

      <div className={overview ? "grid gap-6 lg:grid-cols-5" : ""}>
        <section
          aria-label="Accesos administrativos"
          className={`grid content-start gap-4 sm:grid-cols-2 ${overview ? "lg:col-span-3" : ""}`}
        >
          {destinations.map((destination) => {
            const Icon = destination.icon;
            return (
              <Link
                key={destination.key}
                href={destination.href}
                aria-label={`${destination.label}: ${destination.description}`}
                className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${DESTINATION_TONE[destination.key]}`}
                >
                  <Icon size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-slate-900">
                    {destination.label}
                    <ArrowRight
                      size={16}
                      className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">{destination.description}</p>
                </div>
              </Link>
            );
          })}
        </section>

        {overview ? (
          <div className="lg:col-span-2">
            <RecentActivity overview={overview} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default AdminDashboard;
