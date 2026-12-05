import { cookies } from "next/headers";
import { effectiveAccessOf } from "@/lib/access/policy";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowRight, Factory, Wallet } from "lucide-react";

import { getSessionCookieName, requireActiveUserFromRequest } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/access/policy";
import { fetchOperationalPendingQueue, type OperationalQueueItem } from "@/lib/operations";
import { formatClinicDate } from "@/lib/datetime";

import { AppShell } from "../_components/app-shell/app-shell";
import { StatusBadge } from "../_components/dashboard/status-badge";

function formatCurrency(value: string | number | null): string {
  if (value === null) return "—";
  const numberValue = typeof value === "string" ? Number(value) : value;
  return `$${numberValue.toLocaleString("es-AR")}`;
}

function SummaryTile({
  label,
  value,
  hint,
  tone,
  icon,
}: {
  label: string;
  value: number;
  hint: string;
  tone: "amber" | "sky";
  icon: ReactNode;
}) {
  const accent = tone === "amber" ? "bg-amber-500" : "bg-sky-500";
  const iconBox = tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">{label}</p>
          <p className="mt-2 font-display text-4xl font-bold tabular-nums text-navy">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
        </div>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${iconBox}`} aria-hidden="true">
          {icon}
        </span>
      </div>
    </div>
  );
}

function QueueSection({
  title,
  description,
  count,
  emptyMessage,
  items,
}: {
  title: string;
  description: string;
  count: number;
  emptyMessage: string;
  items: OperationalQueueItem[];
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        <span className="rounded-full bg-navy/5 px-3 py-1 text-xs font-semibold tabular-nums text-navy ring-1 ring-navy/10">
          {count} {count === 1 ? "operación" : "operaciones"}
        </span>
      </header>

      {items.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50">
                {[
                  { label: "Paciente", align: "text-left" },
                  { label: "Prenda", align: "text-left" },
                  { label: "Estado", align: "text-left" },
                  { label: "Total", align: "text-right" },
                  { label: "Abono", align: "text-right" },
                  { label: "Saldo", align: "text-right" },
                  { label: "Actualizada", align: "text-left" },
                  { label: "", align: "text-right" },
                ].map((column, index) => (
                  <th
                    key={`${column.label}-${index}`}
                    scope="col"
                    className={`border-b border-slate-200 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 ${column.align}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    {item.patientId ? (
                      <Link className="font-semibold text-navy hover:text-brand hover:underline" href={item.actionHref}>
                        {item.patientName ?? "Paciente sin nombre"}
                      </Link>
                    ) : (
                      <span className="text-slate-400">{item.patientName ?? "Paciente sin nombre"}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.garmentType ?? "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} variant="operation" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-slate-700">
                    {formatCurrency(item.totalAmount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-emerald-700">
                    {formatCurrency(item.depositPaid)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-amber-700">
                    {formatCurrency(item.pendingBalance)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatClinicDate(item.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      className="inline-flex items-center gap-1 rounded-lg border border-brand/30 px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/5"
                      href={item.actionHref}
                    >
                      Abrir paciente
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function OperationsQueuePage() {
  const sessionCookie = (await cookies()).get(getSessionCookieName())?.value;
  const request = new Request("http://localhost/operations", {
    headers: sessionCookie ? { cookie: `${getSessionCookieName()}=${encodeURIComponent(sessionCookie)}` } : undefined,
  });
  const user = await requireActiveUserFromRequest(request);

  if (!user) {
    redirect("/login");
  }

  if (!hasModuleAccess(user, "operations")) {
    redirect("/");
  }

  const queue = await fetchOperationalPendingQueue();

  return (
    <AppShell
      currentPath="/operations"
      description="Saldos, producción y entrega para trabajar desde la ficha del paciente."
      headerVariant="band"
      kicker="MEDIASSWINT · Operación"
      title="Cola de operaciones pendientes"
      role={user.role}
      modules={effectiveAccessOf(user).modules}
      userLabel={user.fullName ?? undefined}
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <SummaryTile
            label="Saldos por cobrar"
            value={queue.paymentCount}
            hint="Operaciones con saldo pendiente"
            tone="amber"
            icon={<Wallet className="size-5" />}
          />
          <SummaryTile
            label="Producción / entrega"
            value={queue.productionCount}
            hint="Confirmadas o en producción"
            tone="sky"
            icon={<Factory className="size-5" />}
          />
        </div>

        <QueueSection
          title="Saldos pendientes"
          description="Lo que falta cobrar a cada paciente."
          count={queue.paymentCount}
          emptyMessage="No hay operaciones con saldo pendiente."
          items={queue.paymentItems}
        />

        <QueueSection
          title="Producción y entrega"
          description="Pedidos confirmados o en producción."
          count={queue.productionCount}
          emptyMessage="No hay operaciones confirmadas o en producción."
          items={queue.productionItems}
        />
      </div>
    </AppShell>
  );
}
