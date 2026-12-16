import assert from "node:assert/strict";
import { createElement } from "react";
import { describe, it } from "node:test";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";

import { FinanceClient } from "../app/finance/finance-client";
import {
  CASHBOX_COLORS,
  type DailyCashboxRow,
  type ExpenseDetail,
  type PaymentMovementDetail,
} from "../lib/cashbox";
import { render, textContent } from "./support/render";

function row(overrides: Partial<DailyCashboxRow>): DailyCashboxRow {
  return {
    date: "2026-12-07",
    primeraVez: 100000,
    r: 50000,
    mefe: 0,
    totalAbonos: 150000,
    reclamadoPrimeraVez: 20000,
    reclamadoR: 0,
    totalReclamados: 20000,
    efectivo: 170000,
    bancolombia: 30000,
    transferencias: 0,
    bold: 0,
    tarjetaDebito: 0,
    tarjetaCredito: 0,
    otros: 0,
    totalBancos: 30000,
    ventaBruta: 170000,
    egresos: 10000,
    ventaNetaEfectivo: 160000,
    realContado: 160000,
    diferencia: 0,
    ...overrides,
  };
}

const router = {
  back() {},
  forward() {},
  refresh() {},
  push() {},
  replace() {},
  prefetch() {},
} as unknown as AppRouterInstance;

function renderCashbox(
  rows: DailyCashboxRow[],
  lists: { movements?: PaymentMovementDetail[]; expenses?: ExpenseDetail[] } = {},
): string {
  return render(
    createElement(
      AppRouterContext.Provider,
      { value: router },
      createElement(FinanceClient, {
        rows,
        today: "2026-12-07",
        range: { from: "2026-12-05", to: "2026-12-07" },
        movements: lists.movements ?? [],
        expenses: lists.expenses ?? [],
        cashCounts: [],
        movementFilters: { method: "", search: "" },
      }),
    ),
  );
}

describe("Caja screen colors", () => {
  it("paints each group with the exact color of the original Caja sheet", () => {
    const markup = renderCashbox([row({})]).toUpperCase();
    for (const color of Object.values(CASHBOX_COLORS)) {
      assert.ok(markup.includes(`BACKGROUND-COLOR:${color}`), `missing ${color}`);
    }
  });

  it("names the cash difference in words, not only by color", () => {
    const text = textContent(
      renderCashbox([
        row({ date: "2026-12-05", realContado: 150000, diferencia: -10000 }),
        row({ date: "2026-12-06", realContado: 165000, diferencia: 5000 }),
        row({ date: "2026-12-07", realContado: null, diferencia: null }),
        row({ date: "2026-12-04" }),
      ]),
    );
    assert.match(text, /Falta \$10\.000/);
    assert.match(text, /Sobra \$5\.000/);
    assert.match(text, /Cuadrada/);
    assert.match(text, /Pendiente/);
  });

  it("lists payments and expenses with plain totals", () => {
    const text = textContent(
      renderCashbox([row({})], {
        movements: [
          {
            id: "m1",
            dateKey: "2026-12-07",
            patientName: "Rosa Gómez",
            method: "EFECTIVO",
            incomeType: "PRIMERA_VEZ",
            amount: 80000,
            bank: null,
            note: null,
          },
        ],
        expenses: [{ id: "e1", dateKey: "2026-12-07", amount: 12000, concept: "Taxi", note: null }],
      }),
    );
    assert.match(text, /1 pago · Total \$80\.000/);
    assert.match(text, /Rosa Gómez/);
    assert.match(text, /Total egresos \$12\.000/);
  });

  it("filters payments with tap buttons instead of a dropdown", () => {
    const markup = renderCashbox([row({})]);
    assert.ok(!markup.includes("<select"), "no native select");
    for (const label of ["Todos", "Efectivo", "Transferencia", "BOLD", "Tarjeta débito", "Tarjeta crédito", "Otro"]) {
      assert.match(markup, new RegExp(`aria-pressed="(true|false)"[^>]*>${label}<`), `missing ${label}`);
    }
    assert.match(markup, /aria-pressed="true"[^>]*>Todos</);
  });

  it("explains where payments come from, open when the range is empty", () => {
    const empty = renderCashbox([]);
    assert.match(empty, /<details open=""/);
    const text = textContent(empty);
    assert.match(text, /¿Cómo funciona la caja\?/);
    assert.match(text, /\+ Abono/);
    assert.match(text, /Cerrar el día/);
    assert.match(text, /Real contado − Venta neta = Diferencia/);
    assert.doesNotMatch(text, /Sin pagos para mostrar/);
    assert.ok(empty.includes('href="/patients"'));

    assert.doesNotMatch(renderCashbox([row({})]), /<details open=""/);
  });

  it("puts Cerrar el día as the main action and offers it when today is still pending", () => {
    const text = textContent(
      renderCashbox([row({ date: "2026-12-07", realContado: null, diferencia: null })]),
    );
    assert.match(text, /Cerrar el día/);
    // Pending today card also surfaces the same guided close CTA.
    assert.equal((text.match(/Cerrar el día/g) ?? []).length >= 2, true);
  });

  it("says plainly when there is nothing to list", () => {
    const text = textContent(renderCashbox([row({})]));
    assert.match(text, /Sin pagos para mostrar\./);
    assert.match(text, /Sin egresos en estas fechas\./);
  });
});
