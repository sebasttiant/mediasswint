import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withAccess } from "../lib/with-auth";
import { hasCustomAccess, resolveEffectiveAccess } from "../lib/access/policy";
import { parseUpdateUserPatchInput } from "../lib/users-input";
import { authorizeAndUpdateAccess } from "../app/admin/users/user-actions-core";
import type { AuthUser } from "../lib/auth";

function formOf(entries: Array<[string, string]>): FormData {
  const form = new FormData();
  for (const [key, value] of entries) form.append(key, value);
  return form;
}

const admin = { id: "admin-1", role: "ADMIN" as const };
const staffPatientsOnly = { id: "staff-1", role: "STAFF" as const };

describe("parseUpdateUserPatchInput access lists", () => {
  it("accepts both lists together, with null meaning inherit", () => {
    const result = parseUpdateUserPatchInput({ accessModules: null, accessPermissions: null });

    assert.deepEqual(result, { ok: true, value: { access: { modules: null, permissions: null } } });
  });

  it("rejects one list without the other", () => {
    const result = parseUpdateUserPatchInput({ accessModules: ["patients"] });

    assert.equal(result.ok, false);
  });

  it("rejects unknown module and permission ids", () => {
    const result = parseUpdateUserPatchInput({
      accessModules: ["admin"],
      accessPermissions: ["users.delete"],
    });

    assert.equal(result.ok, false);
  });
});

describe("authorizeAndUpdateAccess", () => {
  it("refuses non-administrators before touching anything", async () => {
    let called = false;
    const state = await authorizeAndUpdateAccess(formOf([["userId", "u1"], ["mode", "inherit"]]), {
      readUser: async () => staffPatientsOnly,
      updateAccessFn: async () => {
        called = true;
        return { ok: true, value: {} as never };
      },
    });

    assert.equal(state.status, "error");
    assert.equal(called, false);
  });

  it("stores null lists when the mode is inherit", async () => {
    let received: unknown = "unset";
    const state = await authorizeAndUpdateAccess(formOf([["userId", "u1"], ["mode", "inherit"]]), {
      readUser: async () => admin,
      updateAccessFn: async (_id, input) => {
        received = input;
        return { ok: false, error: "NOT_FOUND" };
      },
    });

    assert.deepEqual(received, { modules: null, permissions: null });
    assert.equal(state.status, "error");
  });

  it("stores exactly the checked modules and permissions in custom mode", async () => {
    let received: unknown = "unset";
    const state = await authorizeAndUpdateAccess(
      formOf([
        ["userId", "u1"],
        ["mode", "custom"],
        ["module", "finance"],
        ["permission", "finance.export"],
      ]),
      {
        readUser: async () => admin,
        updateAccessFn: async (_id, input) => {
          received = input;
          return { ok: false, error: "NOT_FOUND" };
        },
      },
    );

    assert.deepEqual(received, { modules: ["finance"], permissions: ["finance.export"] });
    assert.equal(state.status, "error");
  });

  it("rejects a checked id that is not in the catalog", async () => {
    let called = false;
    const state = await authorizeAndUpdateAccess(
      formOf([
        ["userId", "u1"],
        ["mode", "custom"],
        ["module", "admin"],
      ]),
      {
        readUser: async () => admin,
        updateAccessFn: async () => {
          called = true;
          return { ok: false, error: "NOT_FOUND" };
        },
      },
    );

    assert.equal(state.status, "error");
    assert.equal(called, false);
  });

  it("reports an administrator target as not editable", async () => {
    const state = await authorizeAndUpdateAccess(formOf([["userId", "a2"], ["mode", "inherit"]]), {
      readUser: async () => admin,
      updateAccessFn: async () => ({ ok: false, error: "NOT_EDITABLE" }),
    });

    assert.equal(state.status, "error");
    assert.match(state.message ?? "", /acceso completo/);
  });
});

describe("withAccess route gate", () => {
  const handler = async () => new Response("ok", { status: 200 });

  function requestAs(user: AuthUser | null, method: string, access?: ReturnType<typeof resolveEffectiveAccess>) {
    const gated = withAccess(
      { module: "finance", write: "finance.write" },
      handler,
      { requireUser: async () => (user ? { ...user, access } : null) },
    );
    return gated(new Request("http://localhost/api/finance/expenses", { method }), {} as never);
  }

  const staffUser = {
    id: "s1",
    email: "s@x.com",
    passwordHash: "",
    isActive: true,
    fullName: null,
    role: "STAFF" as const,
  };

  it("returns 401 when there is no user", async () => {
    const response = await requestAs(null, "GET");

    assert.equal(response.status, 401);
  });

  it("returns 403 for a module the user does not have", async () => {
    const access = resolveEffectiveAccess("STAFF", ["patients"], null);
    const response = await requestAs(staffUser, "GET", access);

    assert.equal(response.status, 403);
  });

  it("returns 403 for a write without the write permission", async () => {
    const access = resolveEffectiveAccess("STAFF", ["finance"], ["finance.export"]);
    const response = await requestAs(staffUser, "POST", access);

    assert.equal(response.status, 403);
  });

  it("runs the handler when module and write permission are granted", async () => {
    const access = resolveEffectiveAccess("STAFF", ["finance"], ["finance.write"]);
    const response = await requestAs(staffUser, "POST", access);

    assert.equal(response.status, 200);
  });
});

describe("hasCustomAccess", () => {
  it("is false when both lists inherit the profile defaults", () => {
    assert.equal(hasCustomAccess({ role: "STAFF", accessModules: null, accessPermissions: null }), false);
    assert.equal(hasCustomAccess({ role: "STAFF" }), false);
  });

  it("is true as soon as either list is stored", () => {
    assert.equal(hasCustomAccess({ role: "STAFF", accessModules: ["patients"], accessPermissions: null }), true);
    assert.equal(hasCustomAccess({ role: "STAFF", accessModules: null, accessPermissions: [] }), true);
  });

  it("never marks an administrator as customised", () => {
    assert.equal(hasCustomAccess({ role: "ADMIN", accessModules: ["patients"], accessPermissions: null }), false);
  });
});
