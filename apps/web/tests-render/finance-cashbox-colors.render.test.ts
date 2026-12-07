import assert from "node:assert/strict";
import { createElement } from "react";
import { describe, it } from "node:test";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";

import { FinanceClient } from "../app/finance/finance-client";
import { CASHBOX_COLORS, type DailyCashboxRow } from "../lib/cashbox";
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

function renderCashbox(rows: DailyCashboxRow[]): string {
  return render(
    createElement(
      AppRouterContext.Provider,
      { value: router },
      createElement(FinanceClient, {
        rows,
        today: "2026-12-07",
        range: { from: "2026-12-05", to: "2026-12-07" },
        movements: [],
        expenses: [],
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
});
