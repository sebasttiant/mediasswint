import assert from "node:assert/strict";
import { createElement } from "react";
import { describe, it } from "node:test";

import { AdminDashboard } from "../app/admin/admin-dashboard";
import { ADMIN_DESTINATIONS, buildAdminOverview, type AdminOverview } from "../app/admin/admin-view";
import { render, textContent } from "./support/render";

function overview(): AdminOverview {
  return buildAdminOverview(
    [
      { role: "ADMIN", isActive: true },
      { role: "STAFF", isActive: true },
      { role: "STAFF", isActive: false },
    ],
    {
      rows: [
        {
          id: "a1",
          userId: "u1",
          user: { id: "u1", email: "ana@example.com", fullName: "Ana Pérez" },
          action: "UPDATE",
          entityType: "Patient",
          entityId: "p1",
          diff: {},
          createdAt: new Date("2026-12-04T15:30:00.000Z"),
        },
      ],
      total: 7,
    },
  );
}

function renderDashboard(overviewProp?: AdminOverview | null): string {
  return render(createElement(AdminDashboard, { destinations: ADMIN_DESTINATIONS, overview: overviewProp }));
}

describe("AdminDashboard", () => {
  it("shows the four destinations without a summary when none was requested", () => {
    const text = textContent(renderDashboard());

    for (const destination of ADMIN_DESTINATIONS) assert.ok(text.includes(destination.label));
    assert.ok(!text.includes("Usuarios registrados"));
    assert.ok(!text.includes("Actividad reciente"));
    assert.ok(!text.includes("No se pudo cargar el resumen"));
  });

  it("shows the stats and the recent activity when the overview loaded", () => {
    const markup = renderDashboard(overview());
    const text = textContent(markup);

    assert.ok(text.includes("Usuarios registrados"));
    assert.ok(text.includes("Cuentas activas"));
    assert.ok(text.includes("Administradores"));
    assert.ok(text.includes("Eventos de auditoría"));
    assert.ok(text.includes("Actividad reciente"));
    assert.ok(text.includes("Ana Pérez"));
    assert.ok(text.includes("Actualización"));
    assert.ok(text.includes("Paciente"));
    assert.ok(markup.includes('href="/admin/audit-log"'));
  });

  it("says so, and keeps every destination, when the overview could not be loaded", () => {
    const markup = renderDashboard(null);
    const text = textContent(markup);

    assert.ok(text.includes("No se pudo cargar el resumen"));
    assert.ok(markup.includes('role="status"'));
    for (const destination of ADMIN_DESTINATIONS) assert.ok(text.includes(destination.label));
    assert.ok(!text.includes("Actividad reciente"));
  });

  it("explains an empty audit history instead of leaving a blank card", () => {
    const empty = buildAdminOverview([{ role: "ADMIN", isActive: true }], { rows: [], total: 0 });

    assert.ok(textContent(renderDashboard(empty)).includes("Todavía no hay actividad registrada."));
  });
});
