"use client";

import type { InputHTMLAttributes } from "react";

import { formatPesosInput } from "@/lib/money-input";

type PesoInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "inputMode"> & {
  value: string;
  onChange: (formatted: string) => void;
};

/** Whole-peso amount field: digits only, shown with thousands dots while typing. */
export function PesoInput({ value, onChange, ...rest }: PesoInputProps) {
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={(event) => onChange(formatPesosInput(event.target.value))}
    />
  );
}
