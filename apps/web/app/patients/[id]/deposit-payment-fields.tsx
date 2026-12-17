"use client";

import {
  PAYMENT_BANKS,
  PAYMENT_METHODS,
  type PaymentBank,
  type PaymentIncomeType,
  type PaymentMethod,
} from "@/lib/cashbox";

export const DEPOSIT_INCOME_OPTIONS: ReadonlyArray<{
  value: PaymentIncomeType;
  label: string;
  hint: string;
}> = [
  { value: "PRIMERA_VEZ", label: "1 Vez", hint: "Abono inicial (columna $Abono del Excel)" },
  { value: "R", label: "R", hint: "Abono de seguimiento (columna $Abono)" },
  { value: "MEFE", label: "MEFE", hint: "Abono MEFE (columna $Abono)" },
  { value: "RECLAMADO_PRIMERA_VEZ", label: "Reclamado 1 Vez", hint: "Pago al retirar (columna $Reclamo)" },
  { value: "RECLAMADO_R", label: "Reclamado R", hint: "Pago al retirar (columna $Reclamo)" },
];

const CHIP_IDLE =
  "inline-flex min-h-12 items-center rounded-full border border-amber-300 bg-white px-4 text-base font-semibold text-amber-950 transition hover:bg-amber-50";
const CHIP_ACTIVE =
  "inline-flex min-h-12 items-center rounded-full border border-brand bg-brand px-4 text-base font-semibold text-white shadow-sm";

function ChoiceChips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-sm font-bold text-amber-900">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => {
          const pressed = option.value === value;
          return (
            <button
              key={option.value || "empty"}
              type="button"
              aria-pressed={pressed}
              onClick={() => onChange(option.value)}
              className={pressed ? CHIP_ACTIVE : CHIP_IDLE}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type DepositPaymentFieldsProps = {
  method: PaymentMethod;
  bank: PaymentBank | "";
  incomeType: PaymentIncomeType;
  onMethodChange: (method: PaymentMethod) => void;
  onBankChange: (bank: PaymentBank | "") => void;
  onIncomeTypeChange: (incomeType: PaymentIncomeType) => void;
};

/** Método / banco / tipo as tap chips — no native selects for elderly operators. */
export function DepositPaymentFields({
  method,
  bank,
  incomeType,
  onMethodChange,
  onBankChange,
  onIncomeTypeChange,
}: DepositPaymentFieldsProps) {
  const incomeHint = DEPOSIT_INCOME_OPTIONS.find((option) => option.value === incomeType)?.hint;

  return (
    <div className="flex w-full flex-col gap-4">
      <ChoiceChips
        label="Método de pago"
        value={method}
        options={PAYMENT_METHODS.map((option) => ({ value: option.value, label: option.label }))}
        onChange={onMethodChange}
      />

      {method === "TRANSFERENCIA" ? (
        <ChoiceChips
          label="Banco / origen"
          value={bank || ""}
          options={[
            { value: "" as PaymentBank | "", label: "Sin especificar" },
            ...PAYMENT_BANKS.map((option) => ({ value: option.value, label: option.label })),
          ]}
          onChange={onBankChange}
        />
      ) : null}

      <ChoiceChips
        label="Tipo de ingreso"
        value={incomeType}
        options={DEPOSIT_INCOME_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
        onChange={onIncomeTypeChange}
      />
      {incomeHint ? <p className="text-sm font-medium text-amber-900/80">{incomeHint}</p> : null}
    </div>
  );
}
