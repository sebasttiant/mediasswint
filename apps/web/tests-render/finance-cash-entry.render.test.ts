import assert from "node:assert/strict";
import { createElement } from "react";
import { describe, it } from "node:test";

import {
  CloseDayChecklist,
  SavedNotice,
  closeDaySummary,
  expectedCashForClose,
  expectedCashForDay,
} from "../app/finance/finance-client";
import { buildDailyCashbox, type DailyCashboxRow } from "../lib/cashbox";
import { render, textContent } from "./support/render";

const range = { from: "2026-12-05", to: "2026-12-07" };

function rowFor(date: string, ventaNetaEfectivo: number): DailyCashboxRow {
  return { date, ventaNetaEfectivo } as DailyCashboxRow;
}

describe("expectedCashForDay", () => {
  it("uses the same Venta neta efectivo the reconciliation shows for that day", () => {
    const rows = [rowFor("2026-12-06", 160000), rowFor("2026-12-07", 95000)];
    assert.equal(expectedCashForDay(rows, range, "2026-12-06"), 160000);
    assert.equal(expectedCashForDay(rows, range, "2026-12-07"), 95000);
  });

  it("expects zero cash on a day of the range without movements", () => {
    assert.equal(expectedCashForDay([], range, "2026-12-05"), 0);
  });

  it("does not guess outside the loaded range", () => {
    assert.equal(expectedCashForDay([], range, "2026-11-30"), null);
  });

  it("matches buildDailyCashbox so the preview difference equals the saved one", () => {
    const rows = buildDailyCashbox(
      [
        { dateKey: "2026-12-06", amount: 100000, method: "EFECTIVO", incomeType: "PRIMERA_VEZ" },
        { dateKey: "2026-12-06", amount: 40000, method: "BOLD", incomeType: "R" },
      ],
      [{ dateKey: "2026-12-06", amount: 10000 }],
      [{ dateKey: "2026-12-06", amount: 85000 }],
    );
    const day = rows.find((r) => r.date === "2026-12-06");
    assert.ok(day);
    const expected = expectedCashForDay(rows, range, "2026-12-06");
    assert.equal(expected, 90000);
    assert.equal(85000 - (expected ?? 0), day.diferencia);
  });
});

describe("SavedNotice", () => {
  it("confirms what was saved in plain words", () => {
    const text = textContent(
      render(createElement(SavedNotice, { message: "Egreso guardado: Taxi $12.000 (07/12/2026)", onDismiss() {} })),
    );
    assert.match(text, /Egreso guardado: Taxi \$12\.000/);
  });

  it("renders nothing when there is no message", () => {
    assert.equal(render(createElement(SavedNotice, { message: null, onDismiss() {} })), "");
  });
});

describe("guided close day", () => {
  it("expects venta neta for the close day even without a range check", () => {
    const rows = [rowFor("2026-12-06", 90000)];
    assert.equal(expectedCashForClose(rows, "2026-12-06"), 90000);
    assert.equal(expectedCashForClose(rows, "2026-12-07"), 0);
    assert.deepEqual(closeDaySummary(rows, "2026-12-06"), {
      totalAbonos: 0,
      totalReclamados: 0,
      egresos: 0,
      ventaNetaEfectivo: 90000,
    });
  });

  it("offers Registrar egreso from the checklist so close can resume after an expense", () => {
    const text = textContent(
      render(
        createElement(CloseDayChecklist, {
          today: "2026-12-07",
          summary: {
            totalAbonos: 0,
            totalReclamados: 0,
            egresos: 0,
            ventaNetaEfectivo: 0,
          },
          paymentCount: 0,
          expenseCount: 0,
          expected: 0,
          countedAmount: "",
          onCountedAmountChange() {},
          note: "",
          onNoteChange() {},
          previous: undefined,
          preview: null,
          error: null,
          onAddExpense() {},
        }),
      ),
    );
    assert.match(text, /Registrar egreso/);
    assert.match(text, /Sin egresos hoy/);
  });

  it("walks through pagos, egresos and the cash count in one checklist", () => {
    const text = textContent(
      render(
        createElement(CloseDayChecklist, {
          today: "2026-12-07",
          summary: {
            totalAbonos: 100000,
            totalReclamados: 20000,
            egresos: 10000,
            ventaNetaEfectivo: 90000,
          },
          paymentCount: 2,
          expenseCount: 1,
          expected: 90000,
          countedAmount: "85.000",
          onCountedAmountChange() {},
          note: "",
          onNoteChange() {},
          previous: undefined,
          preview: -5000,
          error: null,
          onAddExpense() {},
        }),
      ),
    );
    assert.match(text, /Pagos del día/);
    assert.match(text, /2 pagos/);
    assert.match(text, /Egresos del día/);
    assert.match(text, /1 egreso/);
    assert.match(text, /Contá el efectivo/);
    assert.match(text, /Debería haber/);
    assert.match(text, /\$90\.000/);
    assert.match(text, /Falta/);
    assert.match(text, /Ir a Pacientes/);
    assert.match(text, /Registrar egreso/);
  });
});
