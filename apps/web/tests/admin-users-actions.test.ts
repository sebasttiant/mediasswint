import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { SafeUser } from "../lib/users";
import {
  authorizeAndApplyProfile,
  authorizeAndSetActive,
  authorizeAndUpdateFullName,
  authorizeAndUpdatePassword,
  authorizeAndUpdateRole,
} from "../app/admin/users/user-actions-core";
import { TOGGLEABLE_MODULES, ALL_PERMISSIONS } from "../lib/access/policy";

function safeUserFixture(overrides: Partial<SafeUser> = {}): SafeUser {
  return {
    id: "user-1",
    email: "ada@example.com",
    fullName: "Ada Lovelace",
    role: "STAFF",
    isActive: true,
    createdAt: new Date("2026-01-01T10:00:00.000Z"),
    updatedAt: new Date("2026-01-01T10:00:00.000Z"),
    ...overrides,
  };
}

function formDataFrom(fields: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return formData;
}

const ADMIN = { id: "admin-1", role: "ADMIN" as const };
const STAFF = { id: "staff-1", role: "STAFF" as const };

describe("authorizeAndUpdateRole security boundary", () => {
  it("does not call updateRole for STAFF actors", async () => {
    let called = false;
    const state = await authorizeAndUpdateRole(formDataFrom({ userId: "u-2", role: "ADMIN" }), {
      readUser: async () => STAFF,
      updateRoleFn: async () => {
        called = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.equal(called, false);
    assert.equal(state.status, "error");
  });

  it("does not call updateRole for anonymous actors", async () => {
    let called = false;
    const state = await authorizeAndUpdateRole(formDataFrom({ userId: "u-2", role: "ADMIN" }), {
      readUser: async () => null,
      updateRoleFn: async () => {
        called = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.equal(called, false);
    assert.equal(state.status, "error");
  });

  it("updates role for ADMIN actors, passing the actor id", async () => {
    const calls: Array<[string, string, string]> = [];
    const state = await authorizeAndUpdateRole(formDataFrom({ userId: "u-2", role: "ADMIN" }), {
      readUser: async () => ADMIN,
      updateRoleFn: async (id, role, actorId) => {
        calls.push([id, role, actorId]);
        return { ok: true as const, value: safeUserFixture({ id, role }) };
      },
    });
    assert.deepEqual(calls, [["u-2", "ADMIN", "admin-1"]]);
    assert.equal(state.status, "success");
  });

  it("maps a CONFLICT result to a self-lockout message", async () => {
    const state = await authorizeAndUpdateRole(formDataFrom({ userId: "admin-1", role: "STAFF" }), {
      readUser: async () => ADMIN,
      updateRoleFn: async () => ({ ok: false as const, error: "CONFLICT" }),
    });
    assert.equal(state.status, "error");
    assert.match(state.message ?? "", /administrador/i);
  });

  it("rejects an invalid role without calling updateRole", async () => {
    let called = false;
    const state = await authorizeAndUpdateRole(formDataFrom({ userId: "u-2", role: "OWNER" }), {
      readUser: async () => ADMIN,
      updateRoleFn: async () => {
        called = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.equal(called, false);
    assert.equal(state.status, "error");
  });
});

describe("authorizeAndSetActive security boundary", () => {
  it("does not call setActive for STAFF actors", async () => {
    let called = false;
    const state = await authorizeAndSetActive(formDataFrom({ userId: "u-2", isActive: "false" }), {
      readUser: async () => STAFF,
      setActiveFn: async () => {
        called = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.equal(called, false);
    assert.equal(state.status, "error");
  });

  it("toggles active state for ADMIN actors, passing the actor id", async () => {
    const calls: Array<[string, boolean, string]> = [];
    const state = await authorizeAndSetActive(formDataFrom({ userId: "u-2", isActive: "false" }), {
      readUser: async () => ADMIN,
      setActiveFn: async (id, isActive, actorId) => {
        calls.push([id, isActive, actorId]);
        return { ok: true as const, value: safeUserFixture({ id, isActive }) };
      },
    });
    assert.deepEqual(calls, [["u-2", false, "admin-1"]]);
    assert.equal(state.status, "success");
  });

  it("maps a CONFLICT result (self-lockout) to a protective message", async () => {
    const state = await authorizeAndSetActive(
      formDataFrom({ userId: "admin-1", isActive: "false" }),
      {
        readUser: async () => ADMIN,
        setActiveFn: async () => ({ ok: false as const, error: "CONFLICT" }),
      },
    );
    assert.equal(state.status, "error");
    assert.match(state.message ?? "", /administrador/i);
  });
});

describe("authorizeAndUpdateFullName security boundary", () => {
  it("does not call updateFullName for STAFF actors", async () => {
    let called = false;
    const state = await authorizeAndUpdateFullName(formDataFrom({ userId: "u-2", fullName: "Ada" }), {
      readUser: async () => STAFF,
      updateFullNameFn: async () => {
        called = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });

    assert.equal(called, false);
    assert.equal(state.status, "error");
  });

  it("updates fullName for ADMIN actors, including self", async () => {
    const calls: Array<[string, string, string]> = [];
    const state = await authorizeAndUpdateFullName(
      formDataFrom({ userId: "admin-1", fullName: "Admin Renamed" }),
      {
        readUser: async () => ADMIN,
        updateFullNameFn: async (id, input, actorId) => {
          calls.push([id, input.fullName, actorId]);
          return { ok: true as const, value: safeUserFixture({ id, fullName: input.fullName }) };
        },
      },
    );

    assert.deepEqual(calls, [["admin-1", "Admin Renamed", "admin-1"]]);
    assert.equal(state.status, "success");
  });

  it("rejects blank fullName without calling updateFullName", async () => {
    let called = false;
    const state = await authorizeAndUpdateFullName(formDataFrom({ userId: "u-2", fullName: "   " }), {
      readUser: async () => ADMIN,
      updateFullNameFn: async () => {
        called = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });

    assert.equal(called, false);
    assert.equal(state.status, "error");
  });
});

describe("authorizeAndUpdatePassword security boundary", () => {
  it("does not call updatePassword for anonymous actors", async () => {
    let called = false;
    const state = await authorizeAndUpdatePassword(
      formDataFrom({ userId: "u-2", password: "secure123", passwordConfirm: "secure123" }),
      {
        readUser: async () => null,
        updatePasswordFn: async () => {
          called = true;
          return { ok: true as const, value: safeUserFixture() };
        },
      },
    );

    assert.equal(called, false);
    assert.equal(state.status, "error");
  });

  it("changes password for ADMIN actors, including self, without returning secrets", async () => {
    const calls: Array<[string, string, string]> = [];
    const state = await authorizeAndUpdatePassword(
      formDataFrom({ userId: "admin-1", password: "secure123", passwordConfirm: "secure123" }),
      {
        readUser: async () => ADMIN,
        updatePasswordFn: async (id, input, actorId) => {
          calls.push([id, input.password, actorId]);
          return { ok: true as const, value: safeUserFixture({ id }) };
        },
      },
    );

    assert.deepEqual(calls, [["admin-1", "secure123", "admin-1"]]);
    assert.equal(state.status, "success");
    assert.equal(JSON.stringify(state).includes("secure123"), false);
  });

  it("rejects short password without calling updatePassword", async () => {
    let called = false;
    const state = await authorizeAndUpdatePassword(
      formDataFrom({ userId: "u-2", password: "short", passwordConfirm: "short" }),
      {
        readUser: async () => ADMIN,
        updatePasswordFn: async () => {
          called = true;
          return { ok: true as const, value: safeUserFixture() };
        },
      },
    );

    assert.equal(called, false);
    assert.equal(state.status, "error");
  });

  it("rejects mismatched password confirmation without calling updatePassword", async () => {
    let called = false;
    const state = await authorizeAndUpdatePassword(
      formDataFrom({ userId: "u-2", password: "secure123", passwordConfirm: "other123" }),
      {
        readUser: async () => ADMIN,
        updatePasswordFn: async () => {
          called = true;
          return { ok: true as const, value: safeUserFixture() };
        },
      },
    );

    assert.equal(called, false);
    assert.equal(state.status, "error");
    assert.match(state.message ?? "", /coinciden/i);
  });
});

describe("authorizeAndApplyProfile", () => {
  it("blocks STAFF actors", async () => {
    let roleCalled = false;
    let accessCalled = false;
    const state = await authorizeAndApplyProfile(formDataFrom({ userId: "u-2", profile: "edicion" }), {
      readUser: async () => STAFF,
      updateRoleFn: async () => {
        roleCalled = true;
        return { ok: true as const, value: safeUserFixture() };
      },
      updateAccessFn: async () => {
        accessCalled = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.equal(roleCalled, false);
    assert.equal(accessCalled, false);
    assert.equal(state.status, "error");
  });

  it("applies Admin with role only", async () => {
    const roles: string[] = [];
    let accessCalled = false;
    const state = await authorizeAndApplyProfile(formDataFrom({ userId: "u-2", profile: "admin" }), {
      readUser: async () => ADMIN,
      updateRoleFn: async (id, role) => {
        roles.push(role);
        return { ok: true as const, value: safeUserFixture({ id, role }) };
      },
      updateAccessFn: async () => {
        accessCalled = true;
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.deepEqual(roles, ["ADMIN"]);
    assert.equal(accessCalled, false);
    assert.equal(state.status, "success");
  });

  it("applies Consulta as STAFF with modules and empty permissions", async () => {
    const roles: string[] = [];
    const access = { modules: [] as string[], permissions: [] as string[] };
    const state = await authorizeAndApplyProfile(formDataFrom({ userId: "u-2", profile: "consulta" }), {
      readUser: async () => ADMIN,
      updateRoleFn: async (_id, role) => {
        roles.push(role);
        return { ok: true as const, value: safeUserFixture({ role }) };
      },
      updateAccessFn: async (_id, input) => {
        access.modules = [...(input.modules ?? [])];
        access.permissions = [...(input.permissions ?? [])];
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.deepEqual(roles, ["STAFF"]);
    assert.deepEqual(access.modules, [...TOGGLEABLE_MODULES]);
    assert.deepEqual(access.permissions, []);
    assert.equal(state.status, "success");
  });

  it("applies Edición with every write permission", async () => {
    const access = { modules: [] as string[], permissions: [] as string[] };
    const state = await authorizeAndApplyProfile(formDataFrom({ userId: "u-2", profile: "edicion" }), {
      readUser: async () => ADMIN,
      updateRoleFn: async (_id, role) => ({
        ok: true as const,
        value: safeUserFixture({ role }),
      }),
      updateAccessFn: async (_id, input) => {
        access.modules = [...(input.modules ?? [])];
        access.permissions = [...(input.permissions ?? [])];
        return { ok: true as const, value: safeUserFixture() };
      },
    });
    assert.deepEqual(access.modules, [...TOGGLEABLE_MODULES]);
    assert.deepEqual(access.permissions, [...ALL_PERMISSIONS]);
    assert.equal(state.status, "success");
  });
});
