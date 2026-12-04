import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AuditLogRow } from "../lib/audit-log";
import {
  ADMIN_OVERVIEW_ACTIVITY_LIMIT,
  ADMIN_OVERVIEW_USERS_LIMIT,
  buildAdminOverview,
} from "../app/admin/admin-view";

function auditRow(overrides: Partial<AuditLogRow> & { id: string }): AuditLogRow {
  return {
    userId: "user-1",
    user: { id: "user-1", email: "ana@example.com", fullName: "Ana Pérez" },
    action: "CREATE",
    entityType: "Patient",
    entityId: "entity-1",
    diff: {},
    createdAt: new Date("2026-12-04T15:30:00.000Z"),
    ...overrides,
  };
}

describe("buildAdminOverview", () => {
  it("counts users by state and role", () => {
    const overview = buildAdminOverview(
      [
        { role: "ADMIN", isActive: true },
        { role: "STAFF", isActive: true },
        { role: "STAFF", isActive: false },
      ],
      { rows: [], total: 0 },
    );

    assert.equal(overview.totalUsers, 3);
    assert.equal(overview.activeUsers, 2);
    assert.equal(overview.inactiveUsers, 1);
    assert.equal(overview.adminUsers, 1);
    assert.equal(overview.staffUsers, 2);
    assert.equal(overview.usersCapped, false);
  });

  it("flags counts as a lower bound when the user list hit the query ceiling", () => {
    const users = Array.from({ length: ADMIN_OVERVIEW_USERS_LIMIT }, () => ({
      role: "STAFF" as const,
      isActive: true,
    }));

    assert.equal(buildAdminOverview(users, { rows: [], total: 0 }).usersCapped, true);
  });

  it("reports the audit total and maps rows to Spanish labels", () => {
    const overview = buildAdminOverview([], {
      rows: [
        auditRow({ id: "a1", action: "CREATE", entityType: "Patient" }),
        auditRow({ id: "a2", action: "UPDATE", entityType: "MeasurementSession" }),
        auditRow({ id: "a3", action: "DELETE", entityType: "User", user: null, userId: null }),
      ],
      total: 42,
    });

    assert.equal(overview.auditTotal, 42);
    assert.deepEqual(
      overview.recent.map((item) => [item.actor, item.actionLabel, item.actionVariant, item.entityLabel]),
      [
        ["Ana Pérez", "Creación", "success", "Paciente"],
        ["Ana Pérez", "Actualización", "info", "Medición"],
        ["Sistema", "Eliminación", "danger", "Usuario"],
      ],
    );
  });

  it("keeps an unknown entity type as-is instead of hiding it", () => {
    const overview = buildAdminOverview([], {
      rows: [auditRow({ id: "a1", entityType: "Whatever" as AuditLogRow["entityType"] })],
      total: 1,
    });

    assert.equal(overview.recent[0]?.entityLabel, "Whatever");
  });

  it("shows at most the activity limit and an empty list when there are no rows", () => {
    const rows = Array.from({ length: ADMIN_OVERVIEW_ACTIVITY_LIMIT + 3 }, (_, index) =>
      auditRow({ id: `row-${index}` }),
    );

    assert.equal(buildAdminOverview([], { rows, total: rows.length }).recent.length, ADMIN_OVERVIEW_ACTIVITY_LIMIT);
    assert.deepEqual(buildAdminOverview([], { rows: [], total: 0 }).recent, []);
  });
});
