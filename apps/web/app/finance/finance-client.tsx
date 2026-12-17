"use client";

import { FormEvent, useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  FileText,
  Plus,
  Receipt,
  UserRound,
  Wallet,
} from "lucide-react";

import { AdminDrawer } from "../_components/ui/admin-drawer";
import { PesoInput } from "../_components/ui/peso-input";
import { parsePesosInput } from "@/lib/money-input";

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

type RegisterKind = "expense" | "count" | "close";

type FinanceClientProps = {
  rows: DailyCashboxRow[];
  today: string;
  range: CashboxRange;
  movements: PaymentMovementDetail[];
  expenses: ExpenseDetail[];
  cashCounts: CashCountDetail[];
  movementFilters: MovementFilterState;
  /** Open the guided close drawer once (from ?close=1 after jumping to Hoy). */
  autoOpenClose?: boolean;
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

// The cash difference always reads as a word plus a color, never color alone:
// green when the drawer squares, red when cash is missing, orange when there is extra.
// Orange/green/red stay clear of the Excel group colors (yellow, pink, blue).
type DiferenciaTone = { label: string; icon: ReactNode; badge: string; text: string };

function diferenciaTone(value: number | null): DiferenciaTone {
  if (value === null) {
    return {
      label: "Pendiente",
      icon: <Clock size={16} aria-hidden="true" />,
      badge: "border-slate-300 bg-slate-100 text-slate-600",
      text: "text-slate-500",
    };
  }
  if (value < 0) {
    return {
      label: "Falta",
      icon: <ArrowDown size={16} aria-hidden="true" />,
      badge: "border-red-300 bg-red-50 text-red-800",
      text: "text-red-700",
    };
  }
  if (value > 0) {
    return {
      label: "Sobra",
      icon: <ArrowUp size={16} aria-hidden="true" />,
      badge: "border-orange-300 bg-orange-50 text-orange-800",
      text: "text-orange-700",
    };
  }
  return {
    label: "Cuadrada",
    icon: <CheckCircle2 size={16} aria-hidden="true" />,
    badge: "border-emerald-300 bg-emerald-50 text-emerald-800",
    text: "text-emerald-700",
  };
}

function sumRows(rows: DailyCashboxRow[], pick: (row: DailyCashboxRow) => number): number {
  return rows.reduce((total, row) => total + pick(row), 0);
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
  autoOpenClose = false,
}: FinanceClientProps) {
  // Index the counted-cash audit by day so each reconciliation card can show the note
  // and the moment the drawer was last counted, tracing where a difference came from.
  const countsByDay = new Map(cashCounts.map((count) => [count.dateKey, count]));
  // Open from the prop (e.g. ?close=1 after jumping to Hoy) — no setState-in-effect.
  const [registering, setRegistering] = useState<RegisterKind | null>(autoOpenClose ? "close" : null);
  // When an egreso is opened from Cerrar el día, cancel/save returns to that drawer.
  const [returnToClose, setReturnToClose] = useState(false);
  const closeRegister = () => {
    setReturnToClose(false);
    setRegistering(null);
  };
  const closeExpenseDrawer = () => {
    if (returnToClose) {
      setReturnToClose(false);
      setRegistering("close");
      return;
    }
    setRegistering(null);
  };
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!savedMessage) return;
    const timer = setTimeout(() => setSavedMessage(null), 8000);
    return () => clearTimeout(timer);
  }, [savedMessage]);

  // Strip ?close=1 without a Next navigation so the open drawer is not remounted away.
  useEffect(() => {
    if (!autoOpenClose || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("close")) return;
    url.searchParams.delete("close");
    const query = url.searchParams.toString();
    window.history.replaceState(null, "", query ? `${url.pathname}?${query}` : url.pathname);
  }, [autoOpenClose]);

  const paymentsToday = movements.filter((m) => m.dateKey === today).length;
  const expensesToday = expenses.filter((e) => e.dateKey === today).length;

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

      <SavedNotice message={savedMessage} onDismiss={() => setSavedMessage(null)} />

      <CashboxHowItWorks defaultOpen={rows.length === 0} />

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
          <CashboxReconciliationSummary
            rows={rows}
            today={today}
            countsByDay={countsByDay}
            onCloseDay={() => setRegistering("close")}
          />
          <CashboxDetailTable rows={rows} />
          <ExpensesAuditSection expenses={expenses} />
        </>
      )}

      <ExpenseDrawer
        open={registering === "expense"}
        today={today}
        onClose={closeExpenseDrawer}
        onSaved={setSavedMessage}
      />
      <CashCountDrawer
        open={registering === "count"}
        today={today}
        rows={rows}
        range={range}
        countsByDay={countsByDay}
        onClose={closeRegister}
        onSaved={setSavedMessage}
      />
      <CloseDayDrawer
        open={registering === "close"}
        today={today}
        rows={rows}
        countsByDay={countsByDay}
        paymentCount={paymentsToday}
        expenseCount={expensesToday}
        onAddExpense={() => {
          setReturnToClose(true);
          setRegistering("expense");
        }}
        onClose={closeRegister}
        onSaved={setSavedMessage}
      />

      {rows.length > 0 || movements.length > 0 || movementFilters.method || movementFilters.search ? (
        <MovementDetailSection
          key={`${range.from}:${range.to}:${movementFilters.method}:${movementFilters.search}`}
          movements={movements}
          range={range}
          filters={movementFilters}
        />
      ) : null}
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
  onRegister: (kind: RegisterKind) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const todayInRange = today >= range.from && today <= range.to;

  function applyRange(nextFrom: string, nextTo: string, extra?: { close?: boolean }) {
    const ordered = nextFrom <= nextTo ? { from: nextFrom, to: nextTo } : { from: nextTo, to: nextFrom };
    setFrom(ordered.from);
    setTo(ordered.to);
    const params = new URLSearchParams({ from: ordered.from, to: ordered.to });
    // Keep the movement-detail filters composed when only the date changes.
    if (movementFilters.method) params.set("method", movementFilters.method);
    if (movementFilters.search) params.set("search", movementFilters.search);
    if (extra?.close) params.set("close", "1");
    startTransition(() => router.push(`/finance?${params.toString()}`));
  }

  function startCloseDay() {
    // Closing always needs today's numbers loaded. If the range excludes today,
    // jump to Hoy with ?close=1 so the drawer opens after the server refresh.
    if (todayInRange) {
      onRegister("close");
      return;
    }
    applyRange(today, today, { close: true });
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
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:flex-none"
          >
            <Plus size={15} aria-hidden="true" />
            Real contado
          </button>
          <button
            type="button"
            onClick={startCloseDay}
            disabled={isPending}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-sm font-bold text-white shadow-[0_8px_18px_rgba(179,3,3,0.22)] transition hover:bg-brand-strong disabled:opacity-50 sm:flex-none"
          >
            <ClipboardCheck size={15} aria-hidden="true" />
            Cerrar el día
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
            <h2 className="text-lg font-bold text-slate-900">Pagos</h2>
            <p className="text-sm text-slate-600">Cada pago de estas fechas. Los filtros no cambian los totales.</p>
          </div>
          {isPending && <span className="text-sm font-semibold text-brand">Actualizando…</span>}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Método de pago">
          {[{ value: "", label: "Todos" }, ...PAYMENT_METHODS].map((m) => {
            const active = method === m.value;
            return (
              <button
                key={m.value || "all"}
                type="button"
                aria-pressed={active}
                disabled={isPending}
                onClick={() => {
                  setMethod(m.value);
                  apply(m.value, search);
                }}
                className={`h-11 rounded-full border px-4 text-base font-semibold transition disabled:opacity-60 ${
                  active ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            apply(method, search);
          }}
        >
          <label className="block flex-1 text-sm font-bold text-slate-800 sm:max-w-sm">
            Paciente
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nombre o documento"
              className="mt-1 block h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </label>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-12 items-center rounded-xl bg-brand px-5 text-base font-bold text-white shadow-sm transition hover:bg-brand-strong disabled:opacity-50"
          >
            Buscar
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
              className="inline-flex h-12 items-center rounded-xl border border-slate-300 bg-white px-5 text-base font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Limpiar
            </button>
          )}
        </form>

        <p className="mt-3 text-base text-slate-800">
          {movements.length} pago{movements.length === 1 ? "" : "s"}
          {" · "}Total <strong className="tabular-nums text-slate-950">{formatCurrency(listedTotal)}</strong>
        </p>
      </div>

      {movements.length === 0 ? (
        <p className="px-4 py-6 text-base text-slate-700 sm:px-5">Sin pagos para mostrar.</p>
      ) : (
        <MovementDetailTable movements={movements} />
      )}
    </section>
  );
}

function MovementDetailTable({ movements }: { movements: PaymentMovementDetail[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[48rem] w-full border-collapse text-sm sm:text-base">
        <caption className="sr-only">Detalle de movimientos por paciente, método y monto</caption>
        <thead>
          <tr className="border-b border-slate-300 bg-slate-100 text-left text-sm font-bold text-slate-900">
            <th scope="col" className="px-3 py-2.5">Fecha</th>
            <th scope="col" className="px-3 py-2.5">Paciente</th>
            <th scope="col" className="px-3 py-2.5">Método</th>
            <th scope="col" className="px-3 py-2.5">Tipo</th>
            <th scope="col" className="px-3 py-2.5">Banco</th>
            <th scope="col" className="px-3 py-2.5 text-right">Monto</th>
            <th scope="col" className="px-3 py-2.5">Nota</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((m) => (
            <tr key={m.id} className="border-b border-slate-200 transition-colors last:border-b-0 hover:bg-slate-50">
              <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-900">{formatDate(m.dateKey)}</td>
              <td className="px-3 py-3 text-slate-900">{m.patientName}</td>
              <td className="whitespace-nowrap px-3 py-3 text-slate-800">{METHOD_LABELS.get(m.method) ?? m.method}</td>
              <td className="whitespace-nowrap px-3 py-3 text-slate-800">{INCOME_TYPE_LABELS.get(m.incomeType) ?? m.incomeType}</td>
              <td className="whitespace-nowrap px-3 py-3 text-slate-800">{m.bank ? BANK_LABELS.get(m.bank) ?? m.bank : "—"}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-slate-950">{formatCurrency(m.amount)}</td>
              <td className="px-3 py-3 text-slate-700">{m.note ?? ""}</td>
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-slate-700">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-2">
          <span
            className="inline-block h-4 w-4 rounded border border-slate-400"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

const HOW_IT_WORKS_STEPS: ReadonlyArray<{ icon: ReactNode; title: string; body: ReactNode }> = [
  {
    icon: <UserRound size={20} aria-hidden="true" />,
    title: "1. Los pagos entran desde el paciente",
    body: (
      <>
        Pacientes → abrí el paciente → en su operación tocá <strong>+ Abono</strong>. Elegí el monto, cómo pagó
        (efectivo, transferencia, BOLD, tarjeta) y el tipo: <strong>1 Vez, R o MEFE</strong> cuando deja el abono,{" "}
        <strong>Reclamado</strong> cuando paga el saldo al retirar. Es lo mismo que $Abono y $Reclamo en el Excel.
      </>
    ),
  },
  {
    icon: <Receipt size={20} aria-hidden="true" />,
    title: "2. Lo que sale, acá con + Egreso",
    body: "Taxi, insumos, almuerzo… cualquier plata que sale de la caja ese día.",
  },
  {
    icon: <ClipboardCheck size={20} aria-hidden="true" />,
    title: "3. Al cerrar, tocá Cerrar el día",
    body: "Te guía: revisá pagos y egresos, contá el efectivo y guardá. La pantalla te dice si cuadra, falta o sobra.",
  },
  {
    icon: <Calculator size={20} aria-hidden="true" />,
    title: "4. La caja hace las cuentas sola (igual que el Excel)",
    body: (
      <>
        Abonos + Reclamados − Bancos = <strong>Venta bruta</strong> (el efectivo que entró). Venta bruta − Egresos ={" "}
        <strong>Venta neta efectivo</strong>. Real contado − Venta neta = <strong>Diferencia</strong>.
      </>
    ),
  },
];

function CashboxHowItWorks({ defaultOpen }: { defaultOpen: boolean }) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-2xl border border-slate-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 sm:px-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
          <CircleHelp size={20} aria-hidden="true" />
        </span>
        <span className="flex-1 text-lg font-bold text-slate-900">¿Cómo funciona la caja?</span>
        <ChevronDown size={22} aria-hidden="true" className="text-slate-500 transition group-open:rotate-180" />
      </summary>
      <div className="grid gap-3 border-t border-slate-100 px-4 py-4 sm:grid-cols-2 sm:px-5">
        {HOW_IT_WORKS_STEPS.map((step) => (
          <div key={step.title} className="flex gap-3 rounded-xl bg-slate-50 p-4">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 ring-1 ring-slate-200">
              {step.icon}
            </span>
            <div>
              <p className="text-base font-bold text-slate-900">{step.title}</p>
              <p className="mt-1 text-base text-slate-700">{step.body}</p>
            </div>
          </div>
        ))}
        <div className="sm:col-span-2">
          <Link
            href="/patients"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-5 text-base font-bold text-white transition hover:bg-brand-strong"
          >
            Ir a Pacientes para registrar un pago
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </details>
  );
}

function MoneyTile({
  label,
  value,
  color,
  hint,
}: {
  label: string;
  value: number;
  color?: string;
  hint?: string;
}) {
  return (
    <div
      className="rounded-xl border border-slate-300 px-4 py-3"
      style={{ backgroundColor: color ?? "#FFFFFF" }}
    >
      <p className="text-sm font-bold text-slate-800">{label}</p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-950">{formatCurrency(value)}</p>
      {hint ? <p className="mt-0.5 text-xs font-medium text-slate-700">{hint}</p> : null}
    </div>
  );
}

function DiferenciaTile({ value }: { value: number | null }) {
  const tone = diferenciaTone(value);
  return (
    <div className={`rounded-xl border-2 px-4 py-3 ${tone.badge}`}>
      <p className="inline-flex items-center gap-1.5 text-sm font-bold">
        {tone.icon}
        Diferencia · {tone.label}
      </p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
        {value === null ? "—" : formatCurrency(Math.abs(value))}
      </p>
      {value === null ? <p className="mt-0.5 text-xs font-medium">Falta el real contado</p> : null}
    </div>
  );
}

// Same groups and colors as the "Caja" sheet of the original workbook: what came in
// (Abonos, Reclamados, Bancos), then the cash reconciliation.
function CashboxRangeTotalsStrip({
  rows,
  range,
}: {
  rows: DailyCashboxRow[];
  range: { from: string; to: string };
}) {
  const headline = summarizeCashboxHeadline(rows);

  return (
    <section
      aria-label="Totales del rango"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div>
        <h2 className="text-lg font-bold text-slate-900">Totales</h2>
        <p className="text-sm text-slate-600">
          {formatDate(range.from)} – {formatDate(range.to)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MoneyTile label="Abonos" value={sumRows(rows, (r) => r.totalAbonos)} color={CASHBOX_COLORS.abonos} />
        <MoneyTile
          label="Reclamados"
          value={sumRows(rows, (r) => r.totalReclamados)}
          color={CASHBOX_COLORS.reclamados}
        />
        <MoneyTile
          label="Bancos"
          value={headline.totalBancos}
          color={CASHBOX_COLORS.bancos}
          hint="No entra en la caja"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MoneyTile label="Venta bruta" value={headline.ventaBruta} />
        <MoneyTile label="Egresos" value={headline.egresos} />
        <MoneyTile
          label="Venta neta efectivo"
          value={headline.ventaNetaEfectivo}
          color={CASHBOX_COLORS.ventaNetaEfectivo}
        />
        <DiferenciaTile value={headline.diferencia} />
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
  onCloseDay,
}: {
  rows: DailyCashboxRow[];
  today: string;
  countsByDay: Map<string, CashCountDetail>;
  onCloseDay: () => void;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3">
        <h2 className="text-lg font-bold text-slate-900">Cuadre por día</h2>
        <p className="text-sm text-slate-600">Venta bruta − Egresos = Venta neta, y se compara con el real contado.</p>
      </div>

      <div className="grid gap-3">
        {rows.map((row) => {
          const tone = diferenciaTone(row.diferencia);
          const count = countsByDay.get(row.date);
          const isTodayPending = row.date === today && row.diferencia === null;
          return (
            <article key={row.date} className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{formatDate(row.date)}</h3>
                  {row.date === today && (
                    <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-white">Hoy</span>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-base font-bold ${tone.badge}`}
                >
                  {tone.icon}
                  {tone.label}
                  {row.diferencia !== null && <span className="tabular-nums">{formatCurrency(Math.abs(row.diferencia))}</span>}
                </span>
              </div>

              <div className="flex flex-wrap items-stretch gap-2">
                <ChainCell label="Venta bruta" value={row.ventaBruta} />
                <ChainOperator symbol="−" />
                <ChainCell label="Egresos" value={row.egresos} />
                <ChainOperator symbol="=" />
                <ChainCell
                  label="Venta neta efectivo"
                  value={row.ventaNetaEfectivo}
                  color={CASHBOX_COLORS.ventaNetaEfectivo}
                />
                <ChainOperator symbol="vs" />
                <ChainCell label="Real contado" value={row.realContado} pendingWhenNull />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-800">
                <span
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1"
                  style={{ backgroundColor: CASHBOX_COLORS.bancos }}
                >
                  Bancos <strong className="tabular-nums">{formatCurrency(row.totalBancos)}</strong>
                </span>
                {row.otros > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1">
                    Otros <strong className="tabular-nums">{formatCurrency(row.otros)}</strong>
                  </span>
                )}
              </div>

              {count && (
                <p className="mt-2 text-sm text-slate-600">
                  Contado el {formatTimestamp(count.updatedAt)}
                  {count.note ? ` · ${count.note}` : ""}
                </p>
              )}

              {isTodayPending ? (
                <button
                  type="button"
                  onClick={onCloseDay}
                  className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-base font-bold text-white transition hover:bg-brand-strong sm:w-auto"
                >
                  <ClipboardCheck size={18} aria-hidden="true" />
                  Cerrar el día
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ChainCell({
  label,
  value,
  color,
  pendingWhenNull,
}: {
  label: string;
  value: number | null;
  color?: string;
  pendingWhenNull?: boolean;
}) {
  const isPending = value === null && pendingWhenNull;
  return (
    <div
      className="min-w-[min(100%,9rem)] flex-1 rounded-xl border border-slate-300 px-4 py-2.5"
      style={{ backgroundColor: color ?? "#FFFFFF" }}
    >
      <p className="text-sm font-bold text-slate-800">{label}</p>
      {isPending ? (
        <p className="mt-0.5 text-lg font-bold text-slate-500">Pendiente</p>
      ) : (
        <p className="mt-0.5 text-xl font-extrabold tabular-nums text-slate-950">{formatCurrency(value)}</p>
      )}
    </div>
  );
}

function ChainOperator({ symbol }: { symbol: string }) {
  return (
    <span aria-hidden="true" className="hidden select-none items-center text-lg font-bold text-slate-500 sm:flex">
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
            <h2 className="text-lg font-bold text-slate-900">Detalle por día</h2>
            <p className="text-sm text-slate-600">Igual que la hoja Caja del Excel.</p>
          </div>
          <CashboxLegend />
        </div>
      </div>

      <p className="px-4 pt-2 text-sm text-slate-600 sm:hidden">Deslizá hacia el costado para ver todo →</p>
      <div className="overflow-x-auto">
        <table className="min-w-[72rem] w-full border-collapse text-right text-sm sm:text-base">
          <caption className="sr-only">Detalle completo de caja diaria por método y conciliación</caption>
          <thead>
            <tr>
              <th
                scope="col"
                rowSpan={2}
                className="sticky left-0 z-20 bg-slate-100 px-3 py-2 text-left align-bottom text-sm font-bold text-slate-900 shadow-[1px_0_0_0_rgba(226,232,240,1)]"
              >
                Fecha
              </th>
              {DETAIL_GROUPS.map((group) => (
                <th
                  key={group.label}
                  scope="colgroup"
                  colSpan={group.span}
                  className={`border-l border-slate-300 px-3 py-2 text-center text-sm font-bold text-slate-900 ${
                    group.bg ? "" : "bg-slate-100"
                  }`}
                  style={group.bg ? { backgroundColor: group.bg } : undefined}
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
                  className="whitespace-nowrap border-l border-slate-300 px-3 py-2 text-right text-sm font-bold text-slate-900"
                  style={{ backgroundColor: header.bg ?? "#F1F5F9" }}
                >
                  {header.label}
                </th>
              ))}
              <th
                scope="col"
                className="whitespace-nowrap border-l border-slate-300 bg-slate-100 px-3 py-2 text-right text-sm font-bold text-slate-900"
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
                    ? "font-semibold text-slate-500"
                    : header.strong
                      ? "font-extrabold text-slate-950 tabular-nums"
                      : "font-medium text-slate-900 tabular-nums";
                  return (
                    <td
                      key={header.key}
                      className={`whitespace-nowrap border-l border-slate-300/70 px-3 py-3 ${tone}`}
                      style={header.bg ? { backgroundColor: header.bg } : undefined}
                    >
                      {pending ? "Pendiente" : formatCurrency(value)}
                    </td>
                  );
                })}
                <td
                  className={`whitespace-nowrap border-l border-slate-300 bg-white px-3 py-3 font-extrabold tabular-nums ${
                    diferenciaTone(row.diferencia).text
                  }`}
                >
                  {row.diferencia === null
                    ? "Pendiente"
                    : `${diferenciaTone(row.diferencia).label} ${formatCurrency(Math.abs(row.diferencia))}`}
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
        <h2 className="text-lg font-bold text-slate-900">Egresos</h2>
        <p className="text-sm text-slate-600">Lo que salió de la caja en estas fechas.</p>
      </div>

      {expenses.length === 0 ? (
        <p className="px-4 py-6 text-base text-slate-700 sm:px-5">Sin egresos en estas fechas.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[40rem] w-full border-collapse text-sm sm:text-base">
            <caption className="sr-only">Detalle de egresos por fecha, concepto y monto</caption>
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-left text-sm font-bold text-slate-900">
                <th scope="col" className="px-3 py-2.5">Fecha</th>
                <th scope="col" className="px-3 py-2.5">Concepto</th>
                <th scope="col" className="px-3 py-2.5 text-right">Monto</th>
                <th scope="col" className="px-3 py-2.5">Observación</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id} className="border-b border-slate-200 transition-colors last:border-b-0 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-900">{formatDate(expense.dateKey)}</td>
                  <td className="px-3 py-3 text-slate-900">{expense.concept}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-slate-950">
                    {formatCurrency(expense.amount)}
                  </td>
                  <td className="px-3 py-3 text-slate-700">{expense.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100">
                <th scope="row" colSpan={2} className="px-3 py-3 text-left text-sm font-bold text-slate-900">
                  Total egresos
                </th>
                <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold tabular-nums text-slate-950">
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
  "h-14 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand/50 focus:ring-2 focus:ring-brand/15";
const MONEY_CLASS =
  "h-16 w-full rounded-2xl border border-slate-300 bg-white pl-10 pr-4 text-3xl font-bold tabular-nums text-slate-950 outline-none transition placeholder:text-slate-300 focus:border-brand/50 focus:ring-2 focus:ring-brand/15";
const CANCEL_CLASS =
  "inline-flex h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 transition hover:bg-slate-50";
const SAVE_CLASS =
  "inline-flex h-12 flex-1 items-center justify-center rounded-full bg-brand px-6 text-base font-bold text-white shadow-[0_10px_24px_rgba(179,3,3,0.28)] transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none";

const EXPENSE_CONCEPTS = [
  "Taxi",
  "Almuerzo",
  "Insumos",
  "Papelería",
  "Aseo",
  "Domicilio",
  "Servicios públicos",
] as const;

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-base font-semibold text-slate-800">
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
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <span
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-500"
          aria-hidden="true"
        >
          $
        </span>
        <PesoInput
          id={id}
          value={value}
          onChange={onChange}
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
    <div className="flex items-center gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-base text-slate-800">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      {children}
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-base font-semibold text-red-800">
      {message}
    </p>
  );
}

export function SavedNotice({ message, onDismiss }: { message: string | null; onDismiss: () => void }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-base font-bold text-emerald-900"
    >
      <CheckCircle2 size={22} aria-hidden="true" />
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded-full px-3 py-1 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
      >
        Cerrar
      </button>
    </div>
  );
}

const EXPENSE_FORM_ID = "cashbox-expense-form";

function ExpenseDrawer({
  open,
  today,
  onClose,
  onSaved,
}: {
  open: boolean;
  today: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [concept, setConcept] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountValue = parsePesosInput(amount);
  const trimmedConcept = concept.trim();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (amountValue === null || amountValue <= 0 || !trimmedConcept) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, amount: String(amountValue), concept: trimmedConcept, note: note.trim() || undefined }),
      });
      if (response.ok) {
        setAmount("");
        setConcept("");
        setNote("");
        router.refresh();
        onSaved(`Egreso guardado: ${trimmedConcept} ${formatCurrency(amountValue)} (${formatDate(date)})`);
        onClose();
      } else {
        setError("No se pudo guardar el egreso. Revisá el monto, el concepto y la fecha.");
      }
    } catch {
      setError("No hay conexión. Intentá de nuevo.");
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
          disabled={amountValue === null || amountValue <= 0 || !trimmedConcept}
          saving={saving}
          label="Guardar egreso"
          onCancel={onClose}
        />
      }
    >
      <form id={EXPENSE_FORM_ID} onSubmit={onSubmit} className="space-y-5">
        <DrawerIntro icon={<Receipt size={18} aria-hidden="true" />} tone="bg-amber-100 text-amber-800">
          Plata que salió de la caja.
        </DrawerIntro>
        <MoneyField id="expense-amount" label="¿Cuánto?" value={amount} onChange={setAmount} />
        <Field label="¿En qué?" htmlFor="expense-concept">
          <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Conceptos frecuentes">
            {EXPENSE_CONCEPTS.map((option) => {
              const active = trimmedConcept === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setConcept(option)}
                  className={`h-11 rounded-full border px-4 text-base font-semibold transition ${
                    active
                      ? "border-brand bg-brand text-white"
                      : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <input
            id="expense-concept"
            type="text"
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="O escribilo acá"
            required
            className={FIELD_CLASS}
          />
        </Field>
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
        <FormError message={error} />
      </form>
    </AdminDrawer>
  );
}

const CASH_COUNT_FORM_ID = "cashbox-count-form";

// Expected cash for the chosen day, read from the same rows the screen shows so the
// preview can never disagree with the saved reconciliation. A day inside the loaded
// range without a row had no movements (expected 0); outside the range it is unknown.
export function expectedCashForDay(rows: DailyCashboxRow[], range: CashboxRange, date: string): number | null {
  const row = rows.find((candidate) => candidate.date === date);
  if (row) return row.ventaNetaEfectivo;
  return date >= range.from && date <= range.to ? 0 : null;
}

// Guided close always targets a known day already loaded (Hoy). No row means no
// movements that day, so expected cash is 0 — never "unknown".
export function expectedCashForClose(rows: DailyCashboxRow[], date: string): number {
  return rows.find((candidate) => candidate.date === date)?.ventaNetaEfectivo ?? 0;
}

export function closeDaySummary(rows: DailyCashboxRow[], date: string) {
  const row = rows.find((candidate) => candidate.date === date);
  return {
    totalAbonos: row?.totalAbonos ?? 0,
    totalReclamados: row?.totalReclamados ?? 0,
    egresos: row?.egresos ?? 0,
    ventaNetaEfectivo: row?.ventaNetaEfectivo ?? 0,
  };
}

function CashCountDrawer({
  open,
  today,
  rows,
  range,
  countsByDay,
  onClose,
  onSaved,
}: {
  open: boolean;
  today: string;
  rows: DailyCashboxRow[];
  range: CashboxRange;
  countsByDay: Map<string, CashCountDetail>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [countedAmount, setCountedAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const countedValue = parsePesosInput(countedAmount);
  const expected = expectedCashForDay(rows, range, date);
  const previous = countsByDay.get(date);
  const preview =
    countedValue === null || expected === null ? null : Math.round((countedValue - expected) * 100) / 100;
  const tone = diferenciaTone(preview);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (countedValue === null) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/cash-count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, countedAmount: String(countedValue), note: note.trim() || undefined }),
      });
      if (response.ok) {
        setCountedAmount("");
        setNote("");
        router.refresh();
        onSaved(`Real contado guardado: ${formatCurrency(countedValue)} (${formatDate(date)})`);
        onClose();
      } else {
        setError("No se pudo guardar el real contado. Revisá el monto y la fecha.");
      }
    } catch {
      setError("No hay conexión. Intentá de nuevo.");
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
          disabled={countedValue === null}
          saving={saving}
          label="Guardar"
          onCancel={onClose}
        />
      }
    >
      <form id={CASH_COUNT_FORM_ID} onSubmit={onSubmit} className="space-y-5">
        <DrawerIntro icon={<Wallet size={18} aria-hidden="true" />} tone="bg-emerald-100 text-emerald-800">
          Contá el efectivo de la caja y escribí el total.
        </DrawerIntro>
        <MoneyField id="cash-count-amount" label="Efectivo contado" value={countedAmount} onChange={setCountedAmount} />

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-300 px-4 py-3" style={{ backgroundColor: CASHBOX_COLORS.ventaNetaEfectivo }}>
            <p className="text-sm font-bold text-slate-800">Debería haber</p>
            <p className="text-xl font-extrabold tabular-nums text-slate-950">
              {expected === null ? "—" : formatCurrency(expected)}
            </p>
          </div>
          <div className={`rounded-xl border-2 px-4 py-3 ${tone.badge}`} aria-live="polite">
            <p className="inline-flex items-center gap-1.5 text-sm font-bold">
              {tone.icon}
              {preview === null ? "Diferencia" : tone.label}
            </p>
            <p className="text-xl font-extrabold tabular-nums">
              {preview === null ? "—" : formatCurrency(Math.abs(preview))}
            </p>
          </div>
        </div>
        {expected === null ? (
          <p className="text-sm text-slate-700">Para ver la diferencia, elegí una fecha del rango de arriba.</p>
        ) : null}

        {previous ? (
          <p className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 text-base text-orange-900">
            Ese día ya tiene <strong className="tabular-nums">{formatCurrency(previous.countedAmount)}</strong>. Si
            guardás, se reemplaza.
          </p>
        ) : null}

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
        <FormError message={error} />
      </form>
    </AdminDrawer>
  );
}

const CLOSE_DAY_FORM_ID = "cashbox-close-day-form";

function CloseStep({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">
          {number}
        </span>
        {title}
      </p>
      <div className="pl-10 text-base text-slate-700">{children}</div>
    </div>
  );
}

/** Guided close body — exported so render tests can check the checklist without the portal. */
export function CloseDayChecklist({
  today,
  summary,
  paymentCount,
  expenseCount,
  expected,
  countedAmount,
  onCountedAmountChange,
  note,
  onNoteChange,
  previous,
  preview,
  error,
  onAddExpense,
}: {
  today: string;
  summary: ReturnType<typeof closeDaySummary>;
  paymentCount: number;
  expenseCount: number;
  expected: number;
  countedAmount: string;
  onCountedAmountChange: (value: string) => void;
  note: string;
  onNoteChange: (value: string) => void;
  previous: CashCountDetail | undefined;
  preview: number | null;
  error: string | null;
  onAddExpense: () => void;
}) {
  const tone = diferenciaTone(preview);
  return (
    <div className="space-y-4">
      <DrawerIntro icon={<ClipboardCheck size={18} aria-hidden="true" />} tone="bg-brand/10 text-brand">
        Cierre de {formatDate(today)}. Revisá, contá y guardá.
      </DrawerIntro>

      <CloseStep number={1} title="Pagos del día">
        <p>
          {paymentCount === 0
            ? "Todavía no hay pagos cargados hoy."
            : `${paymentCount} pago${paymentCount === 1 ? "" : "s"} · Abonos ${formatCurrency(summary.totalAbonos)} · Reclamados ${formatCurrency(summary.totalReclamados)}`}
        </p>
        <Link
          href="/patients"
          className="mt-2 inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 transition hover:bg-white"
        >
          Ir a Pacientes
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </CloseStep>

      <CloseStep number={2} title="Egresos del día">
        <p>
          {expenseCount === 0
            ? "Sin egresos hoy."
            : `${expenseCount} egreso${expenseCount === 1 ? "" : "s"} · ${formatCurrency(summary.egresos)}`}
        </p>
        <button
          type="button"
          onClick={onAddExpense}
          className="mt-2 inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 transition hover:bg-slate-100"
        >
          <Plus size={16} aria-hidden="true" />
          Registrar egreso
        </button>
      </CloseStep>

      <CloseStep number={3} title="Contá el efectivo">
        <MoneyField
          id="close-day-amount"
          label="¿Cuánto hay en la caja?"
          value={countedAmount}
          onChange={onCountedAmountChange}
        />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div
            className="rounded-xl border border-slate-300 px-4 py-3"
            style={{ backgroundColor: CASHBOX_COLORS.ventaNetaEfectivo }}
          >
            <p className="text-sm font-bold text-slate-800">Debería haber</p>
            <p className="text-xl font-extrabold tabular-nums text-slate-950">{formatCurrency(expected)}</p>
          </div>
          <div className={`rounded-xl border-2 px-4 py-3 ${tone.badge}`} aria-live="polite">
            <p className="inline-flex items-center gap-1.5 text-sm font-bold">
              {tone.icon}
              {preview === null ? "Diferencia" : tone.label}
            </p>
            <p className="text-xl font-extrabold tabular-nums">
              {preview === null ? "—" : formatCurrency(Math.abs(preview))}
            </p>
          </div>
        </div>
        {previous ? (
          <p className="mt-3 rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 text-base text-orange-900">
            Hoy ya tiene <strong className="tabular-nums">{formatCurrency(previous.countedAmount)}</strong>. Si
            guardás, se reemplaza.
          </p>
        ) : null}
        <div className="mt-3">
          <Field label="Nota (opcional)" htmlFor="close-day-note">
            <input
              id="close-day-note"
              type="text"
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              className={FIELD_CLASS}
            />
          </Field>
        </div>
      </CloseStep>

      <FormError message={error} />
    </div>
  );
}

function CloseDayDrawer({
  open,
  today,
  rows,
  countsByDay,
  paymentCount,
  expenseCount,
  onAddExpense,
  onClose,
  onSaved,
}: {
  open: boolean;
  today: string;
  rows: DailyCashboxRow[];
  countsByDay: Map<string, CashCountDetail>;
  paymentCount: number;
  expenseCount: number;
  onAddExpense: () => void;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const [countedAmount, setCountedAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const countedValue = parsePesosInput(countedAmount);
  const expected = expectedCashForClose(rows, today);
  const summary = closeDaySummary(rows, today);
  const previous = countsByDay.get(today);
  const preview = countedValue === null ? null : Math.round((countedValue - expected) * 100) / 100;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (countedValue === null) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/cash-count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: today,
          countedAmount: String(countedValue),
          note: note.trim() || undefined,
        }),
      });
      if (response.ok) {
        const tone = diferenciaTone(Math.round((countedValue - expected) * 100) / 100);
        setCountedAmount("");
        setNote("");
        router.refresh();
        onSaved(`Día cerrado: ${tone.label} · Contado ${formatCurrency(countedValue)} (${formatDate(today)})`);
        onClose();
      } else {
        setError("No se pudo cerrar el día. Revisá el monto contado.");
      }
    } catch {
      setError("No hay conexión. Intentá de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Cerrar el día"
      eyebrow="Caja"
      description={formatDate(today)}
      size="md"
      footer={
        <DrawerFooter
          formId={CLOSE_DAY_FORM_ID}
          disabled={countedValue === null}
          saving={saving}
          label="Cerrar caja"
          onCancel={onClose}
        />
      }
    >
      <form id={CLOSE_DAY_FORM_ID} onSubmit={onSubmit}>
        <CloseDayChecklist
          today={today}
          summary={summary}
          paymentCount={paymentCount}
          expenseCount={expenseCount}
          expected={expected}
          countedAmount={countedAmount}
          onCountedAmountChange={setCountedAmount}
          note={note}
          onNoteChange={setNote}
          previous={previous}
          preview={preview}
          error={error}
          onAddExpense={onAddExpense}
        />
      </form>
    </AdminDrawer>
  );
}

