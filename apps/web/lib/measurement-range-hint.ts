/**
 * Soft range feedback for capture UX.
 * Out-of-range values stay editable and do not block the next field;
 * server validation still rejects them on save/complete.
 */

export type MeasurementRangeHint =
  | { kind: "empty" }
  | { kind: "invalid" }
  | { kind: "in_range" }
  | { kind: "out_of_range"; min: number; max: number; unit: string };

export function measurementRangeHint(
  raw: string | undefined,
  min: number,
  max: number,
  unit = "cm",
): MeasurementRangeHint {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { kind: "empty" };

  const value = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(value)) return { kind: "invalid" };
  if (value < min || value > max) return { kind: "out_of_range", min, max, unit };
  return { kind: "in_range" };
}

/** Clinician-facing soft warning — never blocks typing or Enter. */
export function softOutOfRangeMessage(min: number, max: number, unit = "cm"): string {
  return `Fuera del rango sugerido (${min}–${max} ${unit}). Podés seguir midiendo; al guardar hay que corregirlo.`;
}
