import { cookies } from "next/headers";
import { effectiveAccessOf } from "@/lib/access/policy";
import Link from "next/link";
import { redirect } from "next/navigation";
import { KpiCard } from "./_components/dashboard/kpi-card";

import { getSessionCookieName, requireActiveUserFromRequest } from "@/lib/auth";
import { fetchDashboardData } from "@/lib/dashboard";

import { AppShell } from "./_components/app-shell/app-shell";
import { Button } from "./_components/ui/button";
import { Card, CardBody, CardHeader } from "./_components/ui/card";
import { Avatar } from "./_components/dashboard/avatar";
import { DashboardWelcome } from "./_components/dashboard/dashboard-welcome";
import { DataTable, type DataTableColumn } from "./_components/dashboard/data-table";
import { MeasurementGuideExample } from "./_components/dashboard/measurement-guide-example";
import { PendingTimeline } from "./_components/dashboard/pending-timeline";
import { StatusBadge } from "./_components/dashboard/status-badge";
import type { DashboardMeasurement, DashboardOperation, DashboardPatient } from "@/lib/dashboard";
import { formatClinicDate } from "@/lib/datetime";

function formatCurrency(value: string | number): string {
  const num = typeof value === "string" ? Number(value) : value;
  return `$${num.toLocaleString("es-AR")}`;
}

const MEASUREMENT_COLUMNS: DataTableColumn<DashboardMeasurement>[] = [
  {
    key: "patient",
    header: "Paciente",
    render: (row) => (
      <div className="flex items-center gap-2.5">
        <Avatar name={row.patientName ?? "?"} />
        {row.patientId ? (
          <Link className="font-medium text-brand hover:underline" href={`/patients/${row.patientId}`}>
            {row.patientName ?? "—"}
          </Link>
        ) : (
          <span className="text-slate-400">{row.patientName ?? "—"}</span>
        )}
      </div>
    ),
  },
  {
    key: "status",
    header: "Estado",
    render: (row) => <StatusBadge status={row.status} variant="measurement" />,
  },
  {
    key: "date",
    header: "Fecha",
    render: (row) => (
      <span className="text-slate-500">{formatClinicDate(row.measuredAt)}</span>
    ),
  },
  {
    key: "garment",
    header: "Prenda",
    render: (row) => <span className="text-slate-500">{row.garmentType ?? "—"}</span>,
  },
  {
    key: "class",
    header: "Clase",
    render: (row) => <span className="text-slate-500">{row.compressionClass ?? "—"}</span>,
  },
  {
    key: "action",
    header: "Acción",
    render: (row) => {
      const href = row.patientId
        ? `/patients/${row.patientId}/measurements/${row.id}${row.status === "DRAFT" ? "/edit" : ""}`
        : null;
      return href ? (
        <Link className="font-semibold text-brand hover:underline" href={href}>
          {row.status === "DRAFT" ? "Continuar" : "Ver detalle"}
        </Link>
      ) : (
        <span className="text-slate-300">—</span>
      );
    },
  },
];

const PATIENT_COLUMNS: DataTableColumn<DashboardPatient>[] = [
  {
    key: "name",
    header: "Nombre",
    render: (row) => (
      <div className="flex items-center gap-2.5">
        <Avatar name={row.fullName} />
        <Link className="font-medium text-brand hover:underline" href={`/patients/${row.id}`}>
          {row.fullName}
        </Link>
      </div>
    ),
  },
  {
    key: "document",
    header: "Documento",
    render: (row) => (
      <span className="text-slate-500">
        {[row.documentType, row.documentNumber].filter(Boolean).join(" ") || "—"}
      </span>
    ),
  },
  {
    key: "since",
    header: "Alta",
    render: (row) => (
      <span className="text-slate-500">{formatClinicDate(row.createdAt)}</span>
    ),
  },
];

const OPERATION_COLUMNS: DataTableColumn<DashboardOperation>[] = [
  {
    key: "patient",
    header: "Paciente",
    render: (row) => (
      <div className="flex items-center gap-2.5">
        <Avatar name={row.patientName ?? "?"} />
        {row.patientId ? (
          <Link className="font-medium text-brand hover:underline" href={`/patients/${row.patientId}`}>
            {row.patientName ?? "—"}
          </Link>
        ) : (
          <span className="text-slate-400">{row.patientName ?? "—"}</span>
        )}
      </div>
    ),
  },
  {
    key: "garment",
    header: "Prenda",
    render: (row) => <span className="text-slate-500">{row.garmentType ?? "—"}</span>,
  },
  {
    key: "status",
    header: "Estado",
    render: (row) => <StatusBadge status={row.status} variant="operation" />,
  },
  {
    key: "total",
    header: "Total",
    align: "right",
    render: (row) => (
      <span className="font-mono font-semibold tabular-nums text-slate-800">
        {formatCurrency(row.totalAmount)}
      </span>
    ),
  },
  {
    key: "deposit",
    header: "Abono",
    align: "right",
    render: (row) => (
      <span className="font-mono tabular-nums text-slate-500">{formatCurrency(row.depositPaid)}</span>
    ),
  },
];

/** Compact tile for a pending-work count. Each number appears only once on the page. */
function PendingTile({
  label,
  value,
  tone,
  href,
}: {
  label: string;
  value: number;
  tone: "brand" | "ink";
  href: string;
}) {
  const valueClass = tone === "brand" ? "text-brand" : "text-stone-900";
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-stone-200 bg-white px-5 py-4 transition hover:border-stone-300 hover:shadow-sm"
    >
      <p className="text-[13px] font-semibold text-stone-500">{label}</p>
      <strong className={`mt-2 block font-display text-4xl font-bold leading-none tabular-nums ${valueClass}`}>
        {value}
      </strong>
    </Link>
  );
}

export default async function DashboardPage() {
  const sessionCookie = (await cookies()).get(getSessionCookieName())?.value;
  const request = new Request("http://localhost/", {
    headers: sessionCookie
      ? { cookie: `${getSessionCookieName()}=${encodeURIComponent(sessionCookie ?? "")}` }
      : undefined,
  });
  const user = await requireActiveUserFromRequest(request);

  if (!user) {
    redirect("/login");
  }

  const data = await fetchDashboardData();
  // Sections follow the user's granted modules (lib/access/policy.ts). The data is
  // fetched on the server and never serialized to the client, but a module the user
  // lacks must not appear on the dashboard either.
  const modules = effectiveAccessOf(user).modules;
  const canPatients = modules.includes("patients");
  const canOperations = modules.includes("operations");
  const canFinance = modules.includes("finance");
  const pendingItems = data.pendingWork.items.filter((item) =>
    item.kind === "MEASUREMENT" ? canPatients : canOperations,
  );
  return (
    <AppShell
      currentPath="/"
      description="Pacientes, mediciones y operaciones del día."
      kicker="MEDIASSWINT · Gestión Interna"
      title="Panel de gestión"
      role={user.role}
      modules={modules}
      userLabel={user.fullName ? `Bienvenido, ${user.fullName}` : "Bienvenido"}
    >
      <div className="space-y-6">
        <DashboardWelcome userName={user.fullName} modules={modules} />

        {(canPatients || canOperations) && (
          <section aria-label="Indicadores clave" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {canPatients && (
              <>
                <KpiCard
                  icon="users"
                  iconClassName="bg-stone-100 text-stone-700"
                  label="Pacientes totales"
                  value={data.totalPatients}
                />
                <KpiCard
                  icon="calendar"
                  iconClassName="bg-brand/10 text-brand"
                  label="Creados hoy"
                  value={data.patientsCreatedTodayCount}
                />
                <KpiCard
                  icon="activity"
                  iconClassName="bg-stone-100 text-stone-700"
                  label="Finalizadas hoy"
                  value={data.completedMeasurementsTodayCount}
                />
              </>
            )}
            {canOperations && (
              <KpiCard
                icon="briefcase"
                iconClassName="bg-stone-100 text-stone-700"
                label="Operaciones activas"
                value={data.activeOperationsCount}
              />
            )}
          </section>
        )}

        {(canPatients || canOperations) && (
          <section aria-label="Trabajo del día" className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Trabajo de hoy"
                action={
                  canOperations ? (
                    <Button href="/operations" variant="link" size="sm">
                      Ver cola operativa →
                    </Button>
                  ) : undefined
                }
              />
              <CardBody className="space-y-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {canOperations && (
                    <>
                      <PendingTile
                        label="Saldos por cobrar"
                        value={data.pendingWork.paymentFollowUpsCount}
                        tone="brand"
                        href="/operations"
                      />
                      <PendingTile
                        label="Producción / entrega"
                        value={data.pendingWork.productionFollowUpsCount}
                        tone="ink"
                        href="/operations"
                      />
                    </>
                  )}
                  {canPatients && (
                    <PendingTile
                      label="Mediciones a continuar"
                      value={data.pendingWork.draftMeasurementsCount}
                      tone="ink"
                      href="/patients"
                    />
                  )}
                </div>

                <PendingTimeline items={pendingItems} />
              </CardBody>
            </Card>

            {canFinance && (
              <Card>
                <CardHeader title="Caja del día" />
                <CardBody className="space-y-4">
                  <div className="rounded-2xl bg-stone-50 px-5 py-4 ring-1 ring-stone-200/70">
                    <p className="text-[13px] font-semibold text-stone-500">Total abonado</p>
                    <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-stone-900">
                      {formatCurrency(data.totalDeposits)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-brand/20 bg-brand/5 px-5 py-4">
                    <p className="text-[13px] font-semibold text-stone-600">Saldo pendiente</p>
                    <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-brand">
                      {formatCurrency(data.totalPendingBalance)}
                    </p>
                  </div>
                  <Button href="/finance" variant="secondary" className="min-h-11 w-full">
                    Abrir caja
                  </Button>
                </CardBody>
              </Card>
            )}
          </section>
        )}

        {canPatients && (
          <section aria-label="Actividad reciente" className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="Mediciones recientes"
                action={
                  <Button href="/patients" variant="link" size="sm">
                    Buscar paciente →
                  </Button>
                }
              />
              <CardBody>
                <DataTable
                  columns={MEASUREMENT_COLUMNS}
                  rows={data.latestMeasurements}
                  getKey={(row) => row.id}
                  emptyMessage="Todavía no hay mediciones registradas."
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Últimos pacientes"
                action={
                  <Button href="/patients" variant="link" size="sm">
                    Ver todos →
                  </Button>
                }
              />
              <CardBody>
                <DataTable
                  columns={PATIENT_COLUMNS}
                  rows={data.latestPatients}
                  getKey={(row) => row.id}
                  emptyMessage="Todavía no hay pacientes registrados."
                />
              </CardBody>
            </Card>
          </section>
        )}

        {canOperations && (
          <section aria-label="Operaciones recientes">
            <Card>
              <CardHeader title="Operaciones recientes" />
              <CardBody>
                <DataTable
                  columns={OPERATION_COLUMNS}
                  rows={data.latestOperations}
                  getKey={(row) => row.id}
                  emptyMessage="Todavía no hay operaciones activas."
                />
              </CardBody>
            </Card>
          </section>
        )}

        {canPatients && (
          <section aria-label="Guía de medición">
            <MeasurementGuideExample />
          </section>
        )}
      </div>
    </AppShell>
  );
}
