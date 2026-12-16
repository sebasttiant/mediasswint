import { cookies } from "next/headers";
import { effectiveAccessOf } from "@/lib/access/policy";
import { redirect } from "next/navigation";

import { getSessionCookieName, requireActiveUserFromRequest } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/access/policy";
import { isPaymentMethod, resolveCashboxRange } from "@/lib/cashbox";
import {
  fetchCashCountDetail,
  fetchDailyCashbox,
  fetchExpenseDetail,
  fetchPaymentMovements,
  toCashboxDateKeyForForm,
} from "@/lib/finance";

import { AppShell } from "../_components/app-shell/app-shell";
import { FinanceClient } from "./finance-client";

type FinanceSearchParams = { from?: string; to?: string; method?: string; search?: string; close?: string };

export default async function FinanceDailyCashboxPage({
  searchParams,
}: {
  searchParams: Promise<FinanceSearchParams>;
}) {
  const sessionCookie = (await cookies()).get(getSessionCookieName())?.value;
  const request = new Request("http://localhost/finance", {
    headers: sessionCookie
      ? { cookie: `${getSessionCookieName()}=${encodeURIComponent(sessionCookie)}` }
      : undefined,
  });
  const user = await requireActiveUserFromRequest(request);

  if (!user) {
    redirect("/login");
  }

  if (!hasModuleAccess(user, "finance")) {
    redirect("/");
  }

  const today = toCashboxDateKeyForForm(new Date());
  const params = await searchParams;
  // Default to "Hoy" instead of the full ledger: the range drives both the DB query
  // and the in-memory day filter, so the screen never loads all history by default.
  const range = resolveCashboxRange(params, today);
  // The range narrows BOTH datasets; method/search narrow the movement detail only,
  // so the daily reconciliation stays whole. Invalid method is dropped server-side.
  const method = isPaymentMethod(params.method) ? params.method : undefined;
  const search = params.search?.trim() || undefined;

  // Audit detail (expenses, cash counts) is narrowed by date range ONLY — never by
  // method/search — so it explains the same numbers the reconciliation shows.
  const [rows, movements, expenses, cashCounts] = await Promise.all([
    fetchDailyCashbox({ from: range.from, to: range.to }),
    fetchPaymentMovements({ from: range.from, to: range.to, method, search }),
    fetchExpenseDetail({ from: range.from, to: range.to }),
    fetchCashCountDetail({ from: range.from, to: range.to }),
  ]);

  return (
    <AppShell
      currentPath="/finance"
      description="Ingresos, egresos y cuadre de efectivo"
      headerVariant="band"
      kicker="MEDIASSWINT · Caja y Finanzas"
      title="Caja diaria"
      role={user.role}
      modules={effectiveAccessOf(user).modules}
      userLabel={user.fullName ?? undefined}
    >
      <FinanceClient
        rows={rows}
        today={today}
        range={range}
        movements={movements}
        expenses={expenses}
        cashCounts={cashCounts}
        movementFilters={{ method: method ?? "", search: search ?? "" }}
        autoOpenClose={params.close === "1"}
      />
    </AppShell>
  );
}
