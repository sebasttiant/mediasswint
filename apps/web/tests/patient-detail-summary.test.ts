import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildPatientFacts,
  buildPatientSummary,
  describeTimelineEvent,
  groupTimelineByDay,
  limitTimelineGroups,
} from "../app/patients/[id]/patient-detail-summary";
import type {
  OperationSummary,
  PatientDetail,
  PatientMeasurementSummary,
  PatientTimelineItem,
} from "../app/patients/[id]/patient-detail-helpers";

const NOW = new Date("2026-12-04T15:00:00Z");

function patient(overrides: Partial<PatientDetail> = {}): PatientDetail {
  return {
    id: "p1",
    fullName: "Ana Pérez",
    sex: "FEMALE",
    documentType: "CC",
    documentNumber: "1128",
    birthDate: "1990-07-03",
    address: null,
    healthInsurance: "Sura EPS",
    phone: null,
    email: null,
    notes: null,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

function measurement(id: string, status: string): PatientMeasurementSummary {
  return { id, status, measuredAt: "2026-12-04T10:00:00Z", garmentType: "MP", compressionClass: null, diagnosis: null };
}

function operation(status: string, totalAmount: string | null, depositPaid: string): OperationSummary {
  return {
    id: `${status}-${totalAmount}`,
    status,
    totalAmount,
    depositPaid,
    garmentType: null,
    notes: null,
    orderNumber: null,
    orderedAt: null,
    productCode: null,
    productType: null,
    quantity: null,
    invoiceNumber: null,
    invoiceDate: null,
    discount: null,
    exitDate: null,
    branch: null,
    createdAt: "2026-12-04T00:00:00Z",
    updatedAt: "2026-12-04T00:00:00Z",
  };
}

function event(id: string, occurredAt: string, title = "Medición creada", description: string | null = null): PatientTimelineItem {
  return { id, type: "MEASUREMENT_CREATED", occurredAt, title, description, measurementId: null };
}

describe("buildPatientSummary identity line", () => {
  it("joins document, age and health insurer", () => {
    const summary = buildPatientSummary({ patient: patient(), measurements: [], operations: [], now: NOW });

    assert.equal(summary.identityLine, "CC 1128 · 36 años · Sura EPS");
  });

  it("omits the parts the patient does not have", () => {
    const summary = buildPatientSummary({
      patient: patient({ documentType: null, documentNumber: null, birthDate: null, healthInsurance: null }),
      measurements: [],
      operations: [],
      now: NOW,
    });

    assert.equal(summary.identityLine, "");
  });

  it("keeps a document number that has no type", () => {
    const summary = buildPatientSummary({
      patient: patient({ documentType: null, birthDate: null, healthInsurance: null }),
      measurements: [],
      operations: [],
      now: NOW,
    });

    assert.equal(summary.identityLine, "1128");
  });
});

describe("buildPatientSummary figures", () => {
  it("counts measurements and drafts", () => {
    const summary = buildPatientSummary({
      patient: patient(),
      measurements: [measurement("a", "DRAFT"), measurement("b", "COMPLETED"), measurement("c", "DRAFT")],
      operations: [],
      now: NOW,
    });

    assert.equal(summary.measurementCount, 3);
    assert.equal(summary.draftCount, 2);
  });

  it("counts only active operations and sums the pending balance", () => {
    const summary = buildPatientSummary({
      patient: patient(),
      measurements: [],
      operations: [
        operation("CONFIRMADO", "100", "40"),
        operation("PRESUPUESTO", "50", "0"),
        operation("CANCELADO", "999", "0"),
      ],
      now: NOW,
    });

    assert.equal(summary.activeOperationCount, 2);
    assert.equal(summary.pendingBalance, 110);
  });
});

describe("timeline grouping", () => {
  const formatDay = (iso: string) => iso.slice(0, 10);

  it("groups consecutive events of the same day and keeps their order", () => {
    const groups = groupTimelineByDay(
      [
        event("1", "2026-12-04T15:00:00Z"),
        event("2", "2026-12-04T14:00:00Z"),
        event("3", "2026-12-02T09:00:00Z"),
      ],
      formatDay,
    );

    assert.deepEqual(
      groups.map((group) => [group.dayLabel, group.events.map((e) => e.id)]),
      [
        ["2026-12-04", ["1", "2"]],
        ["2026-12-02", ["3"]],
      ],
    );
  });

  it("returns no groups for an empty timeline", () => {
    assert.deepEqual(groupTimelineByDay([], formatDay), []);
  });

  it("limits the visible events across groups and reports how many are hidden", () => {
    const groups = groupTimelineByDay(
      [
        event("1", "2026-12-04T15:00:00Z"),
        event("2", "2026-12-04T14:00:00Z"),
        event("3", "2026-12-02T09:00:00Z"),
        event("4", "2026-12-01T09:00:00Z"),
      ],
      formatDay,
    );

    const limited = limitTimelineGroups(groups, 3);

    assert.equal(limited.hiddenCount, 1);
    assert.deepEqual(
      limited.groups.map((group) => group.events.map((e) => e.id)),
      [["1", "2"], ["3"]],
    );
  });

  it("shows everything when the limit is not reached", () => {
    const groups = groupTimelineByDay([event("1", "2026-12-04T15:00:00Z")], formatDay);

    const limited = limitTimelineGroups(groups, 8);

    assert.equal(limited.hiddenCount, 0);
    assert.equal(limited.groups.length, 1);
  });
});

describe("describeTimelineEvent", () => {
  it("joins the title and the description on one line", () => {
    assert.equal(describeTimelineEvent(event("1", "2026-12-04T15:00:00Z", "Medición creada", "MP")), "Medición creada · MP");
  });

  it("uses only the title when there is no description", () => {
    assert.equal(describeTimelineEvent(event("1", "2026-12-04T15:00:00Z", "Paciente creado")), "Paciente creado");
  });
});

describe("buildPatientFacts", () => {
  it("lists the present fields in reading order with readable values", () => {
    const facts = buildPatientFacts(
      patient({ phone: "3001234567", email: "ana@example.test", address: "Calle 1", notes: "Alérgica" }),
      NOW,
    );

    assert.deepEqual(facts, [
      { label: "Sexo", value: "Femenino" },
      { label: "Documento", value: "CC 1128" },
      { label: "Nacimiento", value: "03/07/1990 · 36 años" },
      { label: "Entidad de salud", value: "Sura EPS" },
      { label: "Teléfono", value: "3001234567" },
      { label: "Correo", value: "ana@example.test" },
      { label: "Dirección", value: "Calle 1" },
      { label: "Notas", value: "Alérgica" },
    ]);
  });

  it("skips empty and blank fields", () => {
    const facts = buildPatientFacts(
      patient({ sex: null, documentType: null, documentNumber: null, birthDate: null, healthInsurance: "  ", notes: "" }),
      NOW,
    );

    assert.deepEqual(facts, []);
  });

  it("falls back to the raw value for an unknown sex code", () => {
    const facts = buildPatientFacts(patient({ sex: "X", documentNumber: null, birthDate: null, healthInsurance: null }), NOW);

    assert.deepEqual(facts, [{ label: "Sexo", value: "X" }]);
  });
});
