"use client";

import { FormEvent, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, FileSpreadsheet, FileText, Plus, Receipt, Wallet } from "lucide-react";

import { AdminDrawer } from "../_components/ui/admin-drawer";

import {
  CASHBOX_COLORS,
  PAYMENT_METHODS,
  shiftDateKey,
  type CashboxRange,
  type CashCountDetail,
  type DailyCashboxRow,
  type ExpenseDetail,
  type PaymentMovementDetail,
} from "@/lib/cashbox";
import { summarizeCashboxHeadline } from "@/lib/finance-report";
import {
  BANK_LABELS,
  INCOME_TYPE_LABELS,
  METHOD_LABELS,
  formatDate,
  formatTimestamp,
} from "@/lib/finance-format";

type MovementFilterState = { method: string; search: string };

type FinanceClientProps = {
  rows: DailyCashboxRow[];
  today: string;
  range: CashboxRange;
  movements: PaymentMovementDetail[];
  expenses: ExpenseDetail[];
  cashCounts: CashCountDetail[];
  movementFilters: MovementFilterState;
};

// Build the export URL carrying the active filters so the file mirrors the screen:
// from/to drive the summary, method/search narrow the movement detail.
function buildExportHref(range: CashboxRange, filters: MovementFilterState, format: string): string {
  const params = new URLSearchParams({ from: range.from, to: range.to, format });
  if (filters.method) params.set("method", filters.method);
  if (filters.search) params.set("search", filters.search);
  return `/api/finance/export?${params.toString()}`;
}

function formatCurrency(value: number | null): string {
  if (value === null) return "—";
  return `$${value.toLocaleString("es-CO")}`;
}

function diferenciaClass(value: number | null): string {
  if (value === null) return "text-slate-400";
  if (value > 0) return "text-emerald-600";
  if (value < 0) return "text-red-600";
  return "text-slate-600";
}

// Softer, UI-only tints for the Excel-derived palette. The exported workbook keeps the
// saturated CASHBOX_COLORS (mirroring the original sheet); on screen those reading as
// "debug" highlights, so we map each one to a calmer pastel. This NEVER touches
// CASHBOX_COLORS or the Excel/PDF exports — it only affects the web rendering.
const UI_GROUP_BG: Readonly<Record<string, string>> = {
  [CASHBOX_COLORS.abonos]: "#FEF9C3", // soft yellow
  [CASHBOX_COLORS.reclamados]: "#FCE7F3", // soft pink (was a strong magenta)
  [CASHBOX_COLORS.bancos]: "#DBEAFE", // soft blue
  [CASHBOX_COLORS.ventaNetaEfectivo]: "#FEF3C7", // soft amber (was pure #FFFF00)
};

function uiBg(color?: string): string | undefined {
  if (!color) return undefined;
  return UI_GROUP_BG[color] ?? color;
}

// Human-readable reading of the daily cash difference, so caja sees instantly whether the
// drawer is over, short or square — not just a signed number.
function diferenciaLabel(value: number | null): string {
  if (value === null) return "Diferencia pendiente";
  if (value > 0) return "Sobrante";
  if (value < 0) return "Faltante";
  return "Caja cuadrada";
}

const DETAIL_HEADERS: ReadonlyArray<{
  label: string;
  key: keyof DailyCashboxRow;
  bg?: string;
  strong?: boolean;
}> = [
  { label: "1 Vez", key: "primeraVez", bg: CASHBOX_COLORS.abonos },
  { label: "R", key: "r", bg: CASHBOX_COLORS.abonos },
  { label: "MEFE", key: "mefe", bg: CASHBOX_COLORS.abonos },
  { label: "Total Abonos", key: "totalAbonos", bg: CASHBOX_COLORS.abonos, strong: true },
  { label: "Recl. 1 Vez", key: "reclamadoPrimeraVez", bg: CASHBOX_COLORS.reclamados },
  { label: "Recl. R", key: "reclamadoR", bg: CASHBOX_COLORS.reclamados },
  { label: "Total Reclamados", key: "totalReclamados", bg: CASHBOX_COLORS.reclamados, strong: true },
  { label: "Bancolombia", key: "bancolombia", bg: CASHBOX_COLORS.bancos },
  { label: "Otras transferencias", key: "transferencias", bg: CASHBOX_COLORS.bancos },
  { label: "BOLD", key: "bold", bg: CASHBOX_COLORS.bancos },
  { label: "Tarjeta débito", key: "tarjetaDebito", bg: CASHBOX_COLORS.bancos },
  { label: "Tarjeta crédito", key: "tarjetaCredito", bg: CASHBOX_COLORS.bancos },
  { label: "Total bancos", key: "totalBancos", bg: CASHBOX_COLORS.bancos, strong: true },
  { label: "Otros", key: "otros" },
  { label: "Venta bruta", key: "ventaBruta", strong: true },
  { label: "Egresos", key: "egresos" },
  { label: "Venta neta", key: "ventaNetaEfectivo", bg: CASHBOX_COLORS.ventaNetaEfectivo, strong: true },
  { label: "Real contado", key: "realContado" },
];

// Group band shown above the detail columns so the table reads by section instead
// of as one long strip. Spans must add up to DETAIL_HEADERS.length + 1 (the trailing
// Diferencia column lives in the Conciliación group).
const DETAIL_GROUPS: ReadonlyArray<{ label: string; span: number; bg?: string }> = [
  { label: "Abonos", span: 4, bg: CASHBOX_COLORS.abonos },
  { label: "Reclamados", span: 3, bg: CASHBOX_COLORS.reclamados },
  { label: "Bancos / electrónicos", span: 6, bg: CASHBOX_COLORS.bancos },
  { label: "Otros", span: 1 },
  { label: "Conciliación", span: 5 },
];

export function FinanceClient({
  rows,
  today,
  range,
  movements,
  expenses,
  cashCounts,
  movementFilters,
}: FinanceClientProps) {
  // Index the counted-cash audit by day so each reconciliation card can show the note
  // and the moment the drawer was last counted, tracing where a difference came from.
  const countsByDay = new Map(cashCounts.map((count) => [count.dateKey, count]));
  const [registering, setRegistering] = useState<"expense" | "count" | null>(null);
  const closeRegister = () => setRegistering(null);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* key on the range remounts the toolbar so its local inputs always re-initialise
          from the URL-driven range (e.g. after browser back/forward). The active movement
          filters are forwarded so changing the date keeps them composed. */}
      <CashboxToolbar
        key={`${range.from}:${range.to}`}
        range={range}
        today={today}
        movementFilters={movementFilters}
        onRegister={setRegistering}
      />

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[1.35rem] bg-white px-6 py-12 text-center shadow-sm ring-1 ring-slate-200/70">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <CalendarDays size={22} aria-hidden="true" />
          </span>
          <p className="text-base font-semibold text-slate-800">Sin movimientos</p>
          <p className="text-sm text-slate-500">
            {formatDate(range.from)} – {formatDate(range.to)}
          </p>
        </div>
      ) : (
        <>
          <CashboxRangeTotalsStrip rows={rows} range={range} />
          {/* Executive read first: the cash reconciliation is the headline of the screen. */}
          <CashboxReconciliationSummary rows={rows} today={today} countsByDay={countsByDay} />
          <CashboxDetailTable rows={rows} />
          <ExpensesAuditSection expenses={expenses} />
        </>
      )}

      <ExpenseDrawer open={registering === "expense"} today={today} onClose={closeRegister} />
      <CashCountDrawer open={registering === "count"} today={today} onClose={closeRegister} />

      <MovementDetailSection
        key={`${range.from}:${range.to}:${movementFilters.method}:${movementFilters.search}`}
        movements={movements}
        range={range}
        filters={movementFilters}
      />
    </div>
  );
}

const DATE_INPUT_CLASS =
  "h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-brand/40 focus:ring-2 focus:ring-brand/10";

// Date/range toolbar for the daily summary + reconciliation, plus export and the
// register actions. Per the cashbox accounting rule this only narrows by DATE —
// method/patient filters belong to the movement detail, never here, so the
// reconciliation stays whole. Navigation is server-driven (URL search params) so the
// bounded DB query is the single source of truth; nothing is recomputed on the client.
function CashboxToolbar({
  range,
  today,
  movementFilters,
  onRegister,
}: {
  range: CashboxRange;
  today: string;
  movementFilters: MovementFilterState;
  onRegister: (kind: "expense" | "count") => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);

  function applyRange(nextFrom: string, nextTo: string) {
    const ordered = nextFrom <= nextTo ? { from: nextFrom, to: nextTo } : { from: nextTo, to: nextFrom };
    setFrom(ordered.from);
    setTo(ordered.to);
    const params = new URLSearchParams({ from: ordered.from, to: ordered.to });
    // Keep the movement-detail filters composed when only the date changes.
    if (movementFilters.method) params.set("method", movementFilters.method);
    if (movementFilters.search) params.set("search", movementFilters.search);
    startTransition(() => router.push(`/finance?${params.toString()}`));
  }

  const presets: ReadonlyArray<{ label: string; from: string; to: string }> = [
    { label: "Hoy", from: today, to: today },
    { label: "7 días", from: shiftDateKey(today, -6), to: today },
    { label: "30 días", from: shiftDateKey(today, -29), to: today },
  ];

  return (
    <section className="rounded-[1.35rem] bg-white p-4 shadow-sm ring-1 ring-slate-200/70 sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div role="group" aria-label="Rango rápido" className="inline-flex self-start rounded-full bg-slate-100 p-1">
            {presets.map((preset) => {
              const active = preset.from === range.from && preset.to === range.to;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyRange(preset.from, preset.to)}
                  disabled={isPending}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${
                    active ? "bg-white text-brand shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              applyRange(from, to);
            }}
          >
            <label className="sr-only" htmlFor="cashbox-from">
              Desde
            </label>
            <input
              id="cashbox-from"
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
              className={`${DATE_INPUT_CLASS} min-w-0 flex-1 sm:flex-none`}
            />
            <span className="text-sm text-slate-400" aria-hidden="true">
              –
            </span>
            <label className="sr-only" htmlFor="cashbox-to">
              Hasta
            </label>
            <input
              id="cashbox-to"
              type="date"
              value={to}
              min={from}
              onChange={(e) => setTo(e.target.value)}
              className={`${DATE_INPUT_CLASS} min-w-0 flex-1 sm:flex-none`}
            />
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {isPending ? "…" : "Ver"}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildExportHref(range, movementFilters, "xlsx")}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            Excel
          </a>
          <a
            href={buildExportHref(range, movementFilters, "pdf")}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-sky-700 transition hover:bg-sky-50"
          >
            <FileText size={15} aria-hidden="true" />
            PDF
          </a>
          <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onRegister("expense")}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:flex-none"
          >
            <Plus size={15} aria-hidden="true" />
            Egreso
          </button>
          <button
            type="button"
            onClick={() => onRegister("count")}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-sm font-bold text-white shadow-[0_8px_18px_rgba(179,3,3,0.22)] transition hover:bg-brand-strong sm:flex-none"
          >
            <Plus size={15} aria-hidden="true" />
            Real contado
          </button>
        </div>
      </div>
    </section>
  );
}

// Movement-level detail. This is the ONLY surface narrowed by method / patient:
// per the cashbox accounting rule those filters must never reach the daily
// reconciliation above. Navigation is server-driven and always carries the shared
// from/to range so the date window stays in sync with the summary.
function MovementDetailSection({
  movements,
  range,
  filters,
}: {
  movements: PaymentMovementDetail[];
  range: CashboxRange;
  filters: MovementFilterState;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [method, setMethod] = useState(filters.method);
  const [search, setSearch] = useState(filters.search);

  function apply(nextMethod: string, nextSearch: string) {
    const params = new URLSearchParams({ from: range.from, to: range.to });
    if (nextMethod) params.set("method", nextMethod);
    const trimmed = nextSearch.trim();
    if (trimmed) params.set("search", trimmed);
    startTransition(() => router.push(`/finance?${params.toString()}`));
  }

  const hasActiveFilters = Boolean(filters.method || filters.search);
  const listedTotal = Math.round(movements.reduce((sum, m) => sum + m.amount, 0) * 100) / 100;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Detalle de movimientos</h2>
            <p className="text-xs text-slate-400">
              Acotado por el rango de fecha de arriba. Método y paciente filtran{" "}
              <strong>solo este detalle</strong>, no la conciliación diaria.
            </p>
          </div>
          {isPending && <span className="text-xs font-medium text-brand">Actualizando…</span>}
        </div>

        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            apply(method, search);
          }}
        >
          <label className="block text-xs font-medium text-slate-500">
            Método
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="mt-1 block h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              <option value="">Todos</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Paciente
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nombre o documento"
              className="mt-1 block h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </label>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong disabled:opacity-50"
          >
            Aplicar
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setMethod("");
                setSearch("");
                apply("", "");
              }}
              disabled={isPending}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Limpiar
            </button>
          )}
        </form>

        <p className="mt-2 text-xs text-slate-400">
          {movements.length} movimiento{movements.length === 1 ? "" : "s"}
          {" · "}Total listado <span className="text-slate-400">(todos los métodos)</span>{" "}
          <span className="font-semibold tabular-nums text-slate-500">{formatCurrency(listedTotal)}</span>
          {". "}No es la venta bruta efectivo de la conciliación.
        </p>
      </div>

      {movements.length === 0 ? (
        <p className="px-3 py-6 text-sm text-slate-500 sm:px-4">
          No hay movimientos para los filtros seleccionados en este rango.
        </p>
      ) : (
        <MovementDetailTable movements={movements} />
      )}
    </section>
  );
}

function MovementDetailTable({ movements }: { movements: PaymentMovementDetail[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[48rem] w-full border-collapse text-xs sm:text-sm">
        <caption className="sr-only">Detalle de movimientos por paciente, método y monto</caption>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <th scope="col" className="px-3 py-2">Fecha</th>
            <th scope="col" className="px-3 py-2">Paciente</th>
            <th scope="col" className="px-3 py-2">Método</th>
            <th scope="col" className="px-3 py-2">Tipo</th>
            <th scope="col" className="px-3 py-2">Banco</th>
            <th scope="col" className="px-3 py-2 text-right">Monto</th>
            <th scope="col" className="px-3 py-2">Nota</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((m) => (
            <tr key={m.id} className="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-slate-50">
              <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-600">{formatDate(m.dateKey)}</td>
              <td className="px-3 py-2 text-slate-700">{m.patientName}</td>
              <td className="whitespace-nowrap px-3 py-2 text-slate-600">{METHOD_LABELS.get(m.method) ?? m.method}</td>
              <td className="whitespace-nowrap px-3 py-2 text-slate-600">{INCOME_TYPE_LABELS.get(m.incomeType) ?? m.incomeType}</td>
              <td className="whitespace-nowrap px-3 py-2 text-slate-500">{m.bank ? BANK_LABELS.get(m.bank) ?? m.bank : "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-slate-800">{formatCurrency(m.amount)}</td>
              <td className="px-3 py-2 text-slate-500">{m.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CashboxLegend() {
  const items = [
    { label: "Abonos", color: CASHBOX_COLORS.abonos },
    { label: "Reclamados", color: CASHBOX_COLORS.reclamados },
    { label: "Bancos / electrónicos", color: CASHBOX_COLORS.bancos },
    { label: "Venta neta efectivo", color: CASHBOX_COLORS.ventaNetaEfectivo },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rounded-sm border border-slate-300"
            style={{ backgroundColor: uiBg(item.color) }}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

// Visual treatment for the headline "Diferencia" badge: green when the count is
// over the expected cash, red when short, neutral when it squares or is pending.
function diferenciaBadgeClass(value: number | null): string {
  if (value === null) return "border-slate-200 bg-slate-100 text-slate-500";
  if (value > 0) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value < 0) return "border-red-200 bg-red-50 text-red-700";
  return "border-slate-200 bg-slate-100 text-slate-600";
}

// Primary cashbox view: surface the daily CASH reconciliation up front so operators
function CashboxRangeTotalsStrip({
  rows,
  range,
}: {
  rows: DailyCashboxRow[];
  range: { from: string; to: string };
}) {
  const headline = summarizeCashboxHeadline(rows);
  const tiles: ReadonlyArray<{ label: string; value: string; hint?: string; strong?: boolean }> = [
    { label: "Venta bruta", value: formatCurrency(headline.ventaBruta), hint: "Efectivo esperado" },
    { label: "Egresos", value: formatCurrency(headline.egresos) },
    { label: "Venta neta", value: formatCurrency(headline.ventaNetaEfectivo), strong: true },
    { label: "Bancos", value: formatCurrency(headline.totalBancos), hint: "Fuera de la diferencia" },
    {
      label: "Diferencia",
      value: headline.diferencia === null ? "Pendiente" : formatCurrency(headline.diferencia),
      strong: true,
      hint: headline.diferencia === null ? "Falta real contado en algún día" : undefined,
    },
  ];

  return (
    <section
      aria-label="Totales del rango"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Totales del rango</h2>
          <p className="text-xs text-slate-500">
            {formatDate(range.from)} – {formatDate(range.to)}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className={`rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 ${
              tile.strong ? "ring-1 ring-brand/15" : ""
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{tile.label}</p>
            <p
              className={`mt-1 text-lg font-bold tabular-nums sm:text-xl ${
                tile.strong ? "text-slate-900" : "text-slate-800"
              }`}
            >
              {tile.value}
            </p>
            {tile.hint ? <p className="mt-1 text-[11px] text-slate-400">{tile.hint}</p> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

// do not depend on a wide spreadsheet-style table to read the figures that matter:
// net cash, counted cash and the difference.
//
// The chain reads as a single formula: Venta bruta − Egresos = Venta neta, then
// Real contado is compared against it to produce the Diferencia (the headline).
// Bancos / Otros are electronic / ambiguous income, so they sit apart as context
// and never enter the cash difference.
function CashboxReconciliationSummary({
  rows,
  today,
  countsByDay,
}: {
  rows: DailyCashboxRow[];
  today: string;
  countsByDay: Map<string, CashCountDetail>;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3">
        <h2 className="text-base font-bold text-slate-900">Resumen de conciliación</h2>
        <p className="text-xs text-slate-500">
          Lectura rápida de la caja en efectivo: esperado, egresos, neto, real contado y diferencia.
        </p>
        <p className="mt-1 text-xs text-slate-400">
          La <strong className="font-semibold text-slate-500">venta bruta</strong> es el efectivo esperado; la{" "}
          <strong className="font-semibold text-slate-500">diferencia</strong> compara el real contado contra ese
          efectivo, no contra métodos electrónicos. Los pagos con método <strong className="font-semibold text-slate-500">Otro</strong>{" "}
          se muestran aparte y no cuentan como efectivo físico.
        </p>
      </div>

      <div className="grid gap-3">
        {rows.map((row) => (
          <article key={row.date} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-700">{formatDate(row.date)}</h3>
                {row.date === today && (
                  <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-brand">
                    Hoy
                  </span>
                )}
              </div>
              <span
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-bold ${diferenciaBadgeClass(row.diferencia)}`}
              >
                {row.diferencia === null ? (
                  "Diferencia pendiente"
                ) : (
                  <>
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {diferenciaLabel(row.diferencia)}
                    </span>
                    <span className="tabular-nums">{formatCurrency(row.diferencia)}</span>
                  </>
                )}
              </span>
            </div>

            {/* Cash chain — wraps instead of scrolling so it always stays in view. */}
            <div className="flex flex-wrap items-stretch gap-2">
              <ChainCell label="Venta bruta efectivo" value={row.ventaBruta} />
              <ChainOperator symbol="−" />
              <ChainCell label="Egresos" value={row.egresos} />
              <ChainOperator symbol="=" />
              <ChainCell label="Venta neta efectivo" value={row.ventaNetaEfectivo} highlight />
              <ChainOperator symbol="vs" muted />
              <ChainCell label="Real contado" value={row.realContado} emphasis pendingWhenNull />
            </div>

            <p className="mt-3 text-xs text-slate-400">
              Bancos / electrónicos{" "}
              <span className="font-semibold tabular-nums text-slate-500">{formatCurrency(row.totalBancos)}</span>
              {" · "}Otros (no efectivo){" "}
              <span className="font-semibold tabular-nums text-slate-500">{formatCurrency(row.otros)}</span>
            </p>

            {(() => {
              const count = countsByDay.get(row.date);
              if (!count) return null;
              return (
                <p className="mt-1 text-xs text-slate-400">
                  Real contado registrado el{" "}
                  <span className="font-semibold text-slate-500">{formatTimestamp(count.updatedAt)}</span>
                  {count.note ? (
                    <>
                      {" · "}Observación: <span className="text-slate-500">{count.note}</span>
                    </>
                  ) : null}
                </p>
              );
            })()}
          </article>
        ))}
      </div>
    </section>
  );
}

function ChainCell({
  label,
  value,
  highlight,
  emphasis,
  pendingWhenNull,
}: {
  label: string;
  value: number | null;
  highlight?: boolean;
  emphasis?: boolean;
  pendingWhenNull?: boolean;
}) {
  const isPending = value === null && pendingWhenNull;
  return (
    <div
      className={`min-w-[min(100%,8rem)] flex-1 rounded-xl border px-3.5 py-2.5 ${
        highlight
          ? "border-amber-200 bg-amber-50"
          : emphasis
            ? "border-slate-300 bg-white shadow-sm"
            : "border-slate-200 bg-white"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      {isPending ? (
        <p className="mt-1 text-sm font-semibold text-slate-400">Pendiente</p>
      ) : (
        <p
          className={`mt-1 tabular-nums ${
            highlight || emphasis ? "text-base font-bold text-slate-900" : "text-base font-bold text-slate-900"
          }`}
        >
          {formatCurrency(value)}
        </p>
      )}
    </div>
  );
}

function ChainOperator({ symbol, muted }: { symbol: string; muted?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`hidden select-none items-center text-sm font-bold sm:flex ${muted ? "text-slate-300" : "text-slate-400"}`}
    >
      {symbol}
    </span>
  );
}

function CashboxDetailTable({ rows }: { rows: DailyCashboxRow[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Detalle completo</h2>
            <p className="text-xs text-slate-400">
              Abonos, reclamados, bancos, egresos y conciliación por día.
            </p>
          </div>
          <CashboxLegend />
        </div>
      </div>

      <p className="mb-2 text-[11px] text-slate-400 sm:hidden">Deslizá horizontalmente para ver todas las columnas.</p>
      <div className="overflow-x-auto">
        <table className="min-w-[72rem] w-full border-collapse text-right text-xs sm:text-sm">
          <caption className="sr-only">Detalle completo de caja diaria por método y conciliación</caption>
          <thead>
            <tr>
              <th
                scope="col"
                rowSpan={2}
                className="sticky left-0 z-20 bg-slate-100 px-3 py-2 text-left align-bottom text-xs font-bold uppercase tracking-wide text-slate-500 shadow-[1px_0_0_0_rgba(226,232,240,1)]"
              >
                Fecha
              </th>
              {DETAIL_GROUPS.map((group) => (
                <th
                  key={group.label}
                  scope="colgroup"
                  colSpan={group.span}
                  className={`border-l border-white px-3 py-2 text-center text-xs font-bold uppercase tracking-wide ${
                    group.bg ? "text-slate-700" : "bg-slate-100 text-slate-600"
                  }`}
                  style={group.bg ? { backgroundColor: uiBg(group.bg) } : undefined}
                >
                  {group.label}
                </th>
              ))}
            </tr>
            <tr className="border-b border-slate-200">
              {DETAIL_HEADERS.map((header) => (
                <th
                  key={header.key}
                  scope="col"
                  className="whitespace-nowrap border-l border-white/70 px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
                  style={header.bg ? { backgroundColor: uiBg(header.bg) } : undefined}
                >
                  {header.label}
                </th>
              ))}
              <th
                scope="col"
                className="whitespace-nowrap border-l border-slate-200 bg-slate-100 px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Diferencia
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.date} className="border-b border-slate-100 last:border-b-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-white px-3 py-3 text-left font-semibold text-slate-700 shadow-[1px_0_0_0_rgba(226,232,240,1)]"
                >
                  {formatDate(row.date)}
                </th>
                {DETAIL_HEADERS.map((header) => {
                  const value = row[header.key] as number | null;
                  const pending = value === null && header.key === "realContado";
                  const tone = pending
                    ? "font-medium italic text-slate-400"
                    : header.strong
                      ? "font-bold text-slate-800 tabular-nums"
                      : "font-medium text-slate-600 tabular-nums";
                  return (
                    <td
                      key={header.key}
                      className={`whitespace-nowrap border-l border-white/70 px-3 py-3 ${tone}`}
                      style={header.bg ? { backgroundColor: uiBg(header.bg) } : undefined}
                    >
                      {pending ? "Pendiente" : formatCurrency(value)}
                    </td>
                  );
                })}
                <td
                  className={`whitespace-nowrap border-l border-slate-200 bg-slate-50 px-3 py-3 font-bold ${
                    row.diferencia === null ? "italic text-slate-400" : `tabular-nums ${diferenciaClass(row.diferencia)}`
                  }`}
                >
                  {row.diferencia === null ? "Pendiente" : formatCurrency(row.diferencia)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Line-item breakdown behind the daily `Egresos` total. Read-only audit: it explains
// what was paid out and why, without ever changing the reconciliation numbers.
function ExpensesAuditSection({ expenses }: { expenses: ExpenseDetail[] }) {
  const total = Math.round(expenses.reduce((sum, e) => sum + e.amount, 0) * 100) / 100;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
        <h2 className="text-base font-bold text-slate-900">Detalle de egresos</h2>
        <p className="text-xs text-slate-400">
          Desglose de los egresos sumados en la conciliación diaria. Acotado por el rango de fecha;
          no cambia los totales de caja.
        </p>
      </div>

      {expenses.length === 0 ? (
        <p className="px-3 py-6 text-sm text-slate-500 sm:px-4">
          No hay egresos registrados en el rango seleccionado.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[40rem] w-full border-collapse text-xs sm:text-sm">
            <caption className="sr-only">Detalle de egresos por fecha, concepto y monto</caption>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                <th scope="col" className="px-3 py-2">Fecha</th>
                <th scope="col" className="px-3 py-2">Concepto</th>
                <th scope="col" className="px-3 py-2 text-right">Monto</th>
                <th scope="col" className="px-3 py-2">Observación</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id} className="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-600">{formatDate(expense.dateKey)}</td>
                  <td className="px-3 py-2 text-slate-700">{expense.concept}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-slate-800">
                    {formatCurrency(expense.amount)}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{expense.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50">
                <th scope="row" colSpan={2} className="px-3 py-2 text-left text-xs font-semibold text-slate-500">
                  Total egresos del rango
                </th>
                <td className="whitespace-nowrap px-3 py-2 text-right font-bold tabular-nums text-slate-800">
                  {formatCurrency(total)}
                </td>
                <td className="px-3 py-2" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}

const FIELD_CLASS =
  "h-12 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand/40 focus:ring-2 focus:ring-brand/10";
const MONEY_CLASS =
  "h-16 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 text-3xl font-bold tabular-nums text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-brand/40 focus:ring-2 focus:ring-brand/10";
const CANCEL_CLASS =
  "inline-flex h-11 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50";
const SAVE_CLASS =
  "inline-flex h-11 flex-1 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_rgba(179,3,3,0.28)] transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none";

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-600">
        {label}
      </label>
      {children}
    </div>
  );
}

function MoneyField({
  id,
  label,
  value,
  onChange,
  min,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: string;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <span
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-400"
          aria-hidden="true"
        >
          $
        </span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          step="0.01"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          required
          data-autofocus
          className={MONEY_CLASS}
        />
      </div>
    </Field>
  );
}

function DrawerFooter({
  formId,
  disabled,
  saving,
  label,
  onCancel,
}: {
  formId: string;
  disabled: boolean;
  saving: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <>
      <button type="button" onClick={onCancel} className={CANCEL_CLASS}>
        Cancelar
      </button>
      <button type="submit" form={formId} disabled={disabled || saving} className={SAVE_CLASS}>
        {saving ? "Guardando…" : label}
      </button>
    </>
  );
}

function DrawerIntro({ icon, tone, children }: { icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      {children}
    </div>
  );
}

const EXPENSE_FORM_ID = "cashbox-expense-form";

function ExpenseDrawer({ open, today, onClose }: { open: boolean; today: string; onClose: () => void }) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [concept, setConcept] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, amount: String(parseFloat(amount)), concept, note: note || undefined }),
      });
      if (response.ok) {
        setAmount("");
        setConcept("");
        setNote("");
        router.refresh();
        onClose();
      } else {
        const json = (await response.json()) as { error?: string };
        setError(json.error ?? "No se pudo registrar el egreso");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Nuevo egreso"
      size="md"
      footer={
        <DrawerFooter
          formId={EXPENSE_FORM_ID}
          disabled={!amount || !concept}
          saving={saving}
          label="Guardar egreso"
          onCancel={onClose}
        />
      }
    >
      <form id={EXPENSE_FORM_ID} onSubmit={onSubmit} className="space-y-5">
        <DrawerIntro icon={<Receipt size={17} aria-hidden="true" />} tone="bg-amber-100 text-amber-700">
          Resta de la venta neta del día.
        </DrawerIntro>
        <MoneyField id="expense-amount" label="Monto" value={amount} onChange={setAmount} min="0.01" />
        <Field label="Concepto" htmlFor="expense-concept">
          <input
            id="expense-concept"
            type="text"
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="Pago proveedor"
            required
            className={FIELD_CLASS}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" htmlFor="expense-date">
            <input
              id="expense-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className={FIELD_CLASS}
            />
          </Field>
          <Field label="Nota (opcional)" htmlFor="expense-note">
            <input
              id="expense-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={FIELD_CLASS}
            />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        ) : null}
      </form>
    </AdminDrawer>
  );
}

const CASH_COUNT_FORM_ID = "cashbox-count-form";

function CashCountDrawer({ open, today, onClose }: { open: boolean; today: string; onClose: () => void }) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [countedAmount, setCountedAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/cash-count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, countedAmount: String(parseFloat(countedAmount)), note: note || undefined }),
      });
      if (response.ok) {
        setCountedAmount("");
        setNote("");
        router.refresh();
        onClose();
      } else {
        const json = (await response.json()) as { error?: string };
        setError(json.error ?? "No se pudo guardar el real contado");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Real contado"
      size="md"
      footer={
        <DrawerFooter
          formId={CASH_COUNT_FORM_ID}
          disabled={countedAmount === ""}
          saving={saving}
          label="Guardar"
          onCancel={onClose}
        />
      }
    >
      <form id={CASH_COUNT_FORM_ID} onSubmit={onSubmit} className="space-y-5">
        <DrawerIntro icon={<Wallet size={17} aria-hidden="true" />} tone="bg-emerald-100 text-emerald-700">
          Efectivo que hay en la caja al cerrar.
        </DrawerIntro>
        <MoneyField
          id="cash-count-amount"
          label="Efectivo contado"
          value={countedAmount}
          onChange={setCountedAmount}
          min="0"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" htmlFor="cash-count-date">
            <input
              id="cash-count-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className={FIELD_CLASS}
            />
          </Field>
          <Field label="Nota (opcional)" htmlFor="cash-count-note">
            <input
              id="cash-count-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={FIELD_CLASS}
            />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        ) : null}
      </form>
    </AdminDrawer>
  );
}
