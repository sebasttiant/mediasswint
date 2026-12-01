/**
 * Clinical measurement ranges — single source of truth for all garment templates.
 *
 * Gerencia Q6 (`MEJORAS/REUNION-GERENCIA-preguntas.md`):
 * - perímetro cefálico ≤ 65 cm
 * - largo (segmento corto) ≤ 30 cm
 * - cuello ≤ 70 cm
 *
 * Old 0.1–200/300 windows were digitization traps. Mins are conservative floors
 * so real adult measures pass while zeros and absurd typos fail.
 */

export type MeasurementRange = Readonly<{ min: number; max: number }>;

/** Head circumference / forehead / crown–chin contour. */
export const CEPHALIC_CIRCUMFERENCE_CM: MeasurementRange = { min: 30, max: 65 };

/** Short axial lengths on the head (e.g. face length). */
export const FACE_LENGTH_CM: MeasurementRange = { min: 5, max: 30 };

/** Neck circumference. */
export const NECK_CIRCUMFERENCE_CM: MeasurementRange = { min: 20, max: 70 };

/** Limb / torso circumferences (compression + MP/Bermuda stations). */
export const BODY_CIRCUMFERENCE_CM: MeasurementRange = { min: 5, max: 150 };

/** Adjacent inter-station distances and other short segments (≤ 30 cm). */
export const SEGMENT_LENGTH_CM: MeasurementRange = { min: 0.5, max: 30 };

/** Longer limb axial lengths (e.g. gluteal fold → floor). */
export const LIMB_LENGTH_CM: MeasurementRange = { min: 5, max: 120 };

export const HEIGHT_CM: MeasurementRange = { min: 50, max: 250 };

export const WEIGHT_KG: MeasurementRange = { min: 1, max: 250 };

export const SHOE_SIZE: MeasurementRange = { min: 1, max: 60 };
