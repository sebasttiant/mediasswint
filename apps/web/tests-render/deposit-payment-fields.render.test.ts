import assert from "node:assert/strict";
import { createElement } from "react";
import { describe, it } from "node:test";

import { DepositPaymentFields } from "../app/patients/[id]/deposit-payment-fields";
import { render, textContent } from "./support/render";

describe("DepositPaymentFields", () => {
  it("uses tap chips instead of native selects for method and income type", () => {
    const markup = render(
      createElement(DepositPaymentFields, {
        method: "EFECTIVO",
        bank: "",
        incomeType: "PRIMERA_VEZ",
        onMethodChange() {},
        onBankChange() {},
        onIncomeTypeChange() {},
      }),
    );
    assert.ok(!markup.includes("<select"), "no native select");
    assert.match(markup, /aria-pressed="true"[^>]*>Efectivo</);
    assert.match(markup, /aria-pressed="true"[^>]*>1 Vez</);
    assert.match(textContent(markup), /Abono inicial \(columna \$Abono del Excel\)/);
  });

  it("shows bank chips only for transferencia", () => {
    const withoutBank = render(
      createElement(DepositPaymentFields, {
        method: "EFECTIVO",
        bank: "",
        incomeType: "R",
        onMethodChange() {},
        onBankChange() {},
        onIncomeTypeChange() {},
      }),
    );
    assert.doesNotMatch(textContent(withoutBank), /Banco \/ origen/);

    const withBank = render(
      createElement(DepositPaymentFields, {
        method: "TRANSFERENCIA",
        bank: "BANCOLOMBIA",
        incomeType: "RECLAMADO_PRIMERA_VEZ",
        onMethodChange() {},
        onBankChange() {},
        onIncomeTypeChange() {},
      }),
    );
    assert.match(textContent(withBank), /Banco \/ origen/);
    assert.match(withBank, /aria-pressed="true"[^>]*>Bancolombia</);
    assert.match(textContent(withBank), /Pago al retirar \(columna \$Reclamo\)/);
  });
});
