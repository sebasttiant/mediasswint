import { computeAge } from "@/lib/patient-age";

import {
  PATIENT_SEX_OPTIONS,
  type OperationSummary,
  type PatientDetail,
  type PatientMeasurementSummary,
  type PatientTimelineItem,
} from "./patient-detail-helpers";
import { buildCommercialSummary } from "./patient-detail-view";

const DRAFT_STATUS = "DRAFT";

export type PatientSummary = {
  /** "CC 1128 · 36 años · Sura EPS": only the parts the patient has, empty when none. */
  identityLine: string;
  measurementCount: number;
  draftCount: number;
  /** Operations that are not cancelled. */
  activeOperationCount: number;
  pendingBalance: number;
};

function formatAge(birthDate: PatientDetail["birthDate"], now: Date): string | null {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const age = computeAge(parsed, now);
  return age === 1 ? "1 año" : `${age} años`;
}

function formatDocument(patient: Pick<PatientDetail, "documentType" | "documentNumber">): string | null {
  const number = patient.documentNumber?.trim();
  if (!number) return null;
  const type = patient.documentType?.trim();
  return type ? `${type} ${number}` : number;
}

/** Key figures for the strip at the top of the patient page. Pure so it can be tested. */
export function buildPatientSummary(args: {
  patient: PatientDetail;
  measurements: readonly PatientMeasurementSummary[];
  operations: OperationSummary[];
  now?: Date;
}): PatientSummary {
  const now = args.now ?? new Date();
  const identity = [
    formatDocument(args.patient),
    formatAge(args.patient.birthDate, now),
    args.patient.healthInsurance?.trim() || null,
  ].filter((part): part is string => Boolean(part));
  const commercial = buildCommercialSummary(args.operations);

  return {
    identityLine: identity.join(" · "),
    measurementCount: args.measurements.length,
    draftCount: args.measurements.filter((measurement) => measurement.status === DRAFT_STATUS).length,
    activeOperationCount: commercial.totalCount,
    pendingBalance: commercial.totalBalance,
  };
}

export type PatientFact = { label: string; value: string };

function formatBirthDate(birthDate: PatientDetail["birthDate"], now: Date): string | null {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const [year, month, day] = parsed.toISOString().slice(0, 10).split("-");
  const age = formatAge(birthDate, now);
  return age ? `${day}/${month}/${year} · ${age}` : `${day}/${month}/${year}`;
}

/** Read-only view of the patient record: only the fields that have a value, in reading order. */
export function buildPatientFacts(patient: PatientDetail, now: Date = new Date()): PatientFact[] {
  const sexLabel = patient.sex
    ? (PATIENT_SEX_OPTIONS.find((option) => option.value === patient.sex)?.label ?? patient.sex)
    : null;
  const candidates: Array<[string, string | null | undefined]> = [
    ["Sexo", sexLabel],
    ["Documento", formatDocument(patient)],
    ["Nacimiento", formatBirthDate(patient.birthDate, now)],
    ["Entidad de salud", patient.healthInsurance],
    ["Teléfono", patient.phone],
    ["Correo", patient.email],
    ["Dirección", patient.address],
    ["Notas", patient.notes],
  ];

  return candidates.flatMap(([label, value]) => {
    const trimmed = value?.trim();
    return trimmed ? [{ label, value: trimmed }] : [];
  });
}

export type TimelineDayGroup = {
  dayLabel: string;
  events: PatientTimelineItem[];
};

/** Groups consecutive events that fall on the same day; the input order is kept. */
export function groupTimelineByDay(
  items: readonly PatientTimelineItem[],
  formatDay: (occurredAt: string) => string,
): TimelineDayGroup[] {
  const groups: TimelineDayGroup[] = [];
  for (const item of items) {
    const dayLabel = formatDay(item.occurredAt);
    const last = groups[groups.length - 1];
    if (last && last.dayLabel === dayLabel) {
      last.events.push(item);
    } else {
      groups.push({ dayLabel, events: [item] });
    }
  }
  return groups;
}

/** Keeps the first `limit` events across groups so the history never grows without bound. */
export function limitTimelineGroups(
  groups: readonly TimelineDayGroup[],
  limit: number,
): { groups: TimelineDayGroup[]; hiddenCount: number } {
  let remaining = Math.max(limit, 0);
  let total = 0;
  const visible: TimelineDayGroup[] = [];

  for (const group of groups) {
    total += group.events.length;
    if (remaining <= 0) continue;
    const events = group.events.slice(0, remaining);
    remaining -= events.length;
    visible.push({ dayLabel: group.dayLabel, events });
  }

  const shown = visible.reduce((sum, group) => sum + group.events.length, 0);
  return { groups: visible, hiddenCount: total - shown };
}

/** One line per event: the title plus its detail, with no repeated wording. */
export function describeTimelineEvent(event: Pick<PatientTimelineItem, "title" | "description">): string {
  return event.description ? `${event.title} · ${event.description}` : event.title;
}
