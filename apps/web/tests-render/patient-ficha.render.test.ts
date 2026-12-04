import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";

import { PatientHistoryList } from "../app/patients/[id]/patient-history-list";
import { PatientSummaryStrip } from "../app/patients/[id]/patient-summary-strip";
import type { PatientSummary } from "../app/patients/[id]/patient-detail-summary";
import type { PatientTimelineItem } from "../app/patients/[id]/patient-detail-helpers";
import { render, textContent } from "./support/render";

const SUMMARY: PatientSummary = {
  identityLine: "CC 1128 · 36 años · Sura EPS",
  measurementCount: 3,
  draftCount: 2,
  activeOperationCount: 2,
  pendingBalance: 110,
};

function strip(summary: PatientSummary = SUMMARY) {
  return render(
    createElement(PatientSummaryStrip, {
      summary,
      pendingBalanceLabel: "$110",
      newMeasurementHref: "/patients/p1/measurements/new",
      onNewOperation: () => {},
    }),
  );
}

function event(id: string, occurredAt: string, extra: Partial<PatientTimelineItem> = {}): PatientTimelineItem {
  return {
    id,
    type: "MEASUREMENT_CREATED",
    occurredAt,
    title: `Evento ${id}`,
    description: null,
    measurementId: null,
    ...extra,
  };
}

describe("PatientSummaryStrip", () => {
  it("shows the identity line and the key figures", () => {
    const text = textContent(strip());

    assert.match(text, /CC 1128 · 36 años · Sura EPS/);
    assert.match(text, /Mediciones\s+3/);
    assert.match(text, /2 en borrador/);
    assert.match(text, /Operaciones activas\s+2/);
    assert.match(text, /Saldo pendiente\s+\$110/);
  });

  it("offers the two main actions", () => {
    const markup = strip();

    assert.match(markup, /href="\/patients\/p1\/measurements\/new"/);
    assert.match(textContent(markup), /Nueva medición/);
    assert.match(textContent(markup), /Nueva operación/);
  });

  it("does not mention drafts when there are none and hides an empty identity line", () => {
    const markup = strip({ ...SUMMARY, identityLine: "", draftCount: 0 });

    assert.doesNotMatch(textContent(markup), /en borrador/);
    assert.doesNotMatch(markup, /data-testid="patient-identity"/);
  });
});

describe("PatientHistoryList", () => {
  it("groups events by day and shows the time of each one", () => {
    const markup = render(
      createElement(PatientHistoryList, {
        patientId: "p1",
        timeline: [event("1", "2026-12-04T15:00:00Z"), event("2", "2026-12-03T15:00:00Z")],
      }),
    );
    const text = textContent(markup);

    assert.match(text, /vie, 4 de dic/);
    assert.match(text, /jue, 3 de dic/);
    assert.match(text, /10:00/);
    assert.match(text, /Evento 1/);
  });

  it("shows only the first events and says how many are hidden", () => {
    const timeline = Array.from({ length: 10 }, (_, index) =>
      event(String(index + 1), `2026-12-${String(20 - index).padStart(2, "0")}T15:00:00Z`),
    );
    const text = textContent(render(createElement(PatientHistoryList, { patientId: "p1", timeline })));

    assert.match(text, /Evento 8/);
    assert.doesNotMatch(text, /Evento 9/);
    assert.match(text, /Ver 2 más/);
  });

  it("does not offer to expand a short history", () => {
    const text = textContent(
      render(createElement(PatientHistoryList, { patientId: "p1", timeline: [event("1", "2026-12-04T15:00:00Z")] })),
    );

    assert.doesNotMatch(text, /Ver \d+ más/);
  });

  it("links an event to its measurement detail", () => {
    const markup = render(
      createElement(PatientHistoryList, {
        patientId: "p1",
        timeline: [event("1", "2026-12-04T15:00:00Z", { measurementId: "m9" })],
      }),
    );

    assert.match(markup, /href="\/patients\/p1\/measurements\/m9"/);
  });

  it("explains an empty history", () => {
    const text = textContent(render(createElement(PatientHistoryList, { patientId: "p1", timeline: [] })));

    assert.match(text, /Todavía no hay eventos clínicos para mostrar\./);
  });
});
