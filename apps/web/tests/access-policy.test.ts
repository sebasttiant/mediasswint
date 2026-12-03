import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ACCESS_MODULES,
  ACCESS_PERMISSIONS,
  authorizeAccess,
  parseAccessOverride,
  resolveEffectiveAccess,
  type EffectiveAccess,
} from "../lib/access/policy";

const ALL_TOGGLEABLE_MODULES = [ACCESS_MODULES.PATIENTS, ACCESS_MODULES.OPERATIONS, ACCESS_MODULES.FINANCE];
const ALL_PERMISSIONS = Object.values(ACCESS_PERMISSIONS);

describe("resolveEffectiveAccess", () => {
  it("gives the administrator every module and permission, ignoring any stored override", () => {
    const access = resolveEffectiveAccess("ADMIN", ["patients"], ["finance.export"]);

    assert.deepEqual([...access.modules].sort(), ["admin", "dashboard", "finance", "help", "operations", "patients"]);
    assert.deepEqual([...access.permissions].sort(), [...ALL_PERMISSIONS].sort());
  });

  it("keeps the current behaviour for staff without an override: every toggleable module and permission", () => {
    const access = resolveEffectiveAccess("STAFF", null, null);

    assert.deepEqual([...access.modules].sort(), ["dashboard", "help", ...ALL_TOGGLEABLE_MODULES].sort());
    assert.deepEqual([...access.permissions].sort(), [...ALL_PERMISSIONS].sort());
    assert.equal(access.modules.includes("admin"), false, "staff never receives administration");
  });

  it("applies an explicit staff module list and drops permissions of modules that are off", () => {
    const access = resolveEffectiveAccess("STAFF", ["patients"], null);

    assert.deepEqual([...access.modules].sort(), ["dashboard", "help", "patients"]);
    assert.deepEqual(
      [...access.permissions].sort(),
      [ACCESS_PERMISSIONS.PATIENTS_WRITE, ACCESS_PERMISSIONS.MEASUREMENTS_WRITE].sort(),
    );
  });

  it("applies an explicit permission list only inside the granted modules", () => {
    const access = resolveEffectiveAccess("STAFF", null, [ACCESS_PERMISSIONS.FINANCE_EXPORT, ACCESS_PERMISSIONS.PATIENTS_WRITE]);

    assert.deepEqual([...access.permissions].sort(), [ACCESS_PERMISSIONS.FINANCE_EXPORT, ACCESS_PERMISSIONS.PATIENTS_WRITE].sort());
    assert.equal(access.modules.includes("finance"), true);
  });

  it("never lets a staff override grant administration", () => {
    const access = resolveEffectiveAccess("STAFF", ["admin", "patients"], null);

    assert.equal(access.modules.includes("admin"), false);
  });

  it("treats a stored value that is not a list as no access, never as full access", () => {
    const access = resolveEffectiveAccess("STAFF", "everything", null);

    assert.deepEqual([...access.modules].sort(), ["dashboard", "help"]);
    assert.deepEqual([...access.permissions], []);
  });
});

describe("parseAccessOverride", () => {
  it("accepts null as inherit", () => {
    assert.deepEqual(parseAccessOverride(null, ALL_TOGGLEABLE_MODULES), { ok: true, value: null });
  });

  it("keeps only known ids and removes duplicates", () => {
    const result = parseAccessOverride(["patients", "patients", "unknown"], ALL_TOGGLEABLE_MODULES);

    assert.deepEqual(result, { ok: true, value: ["patients"] });
  });

  it("rejects non-list input with a field error", () => {
    const result = parseAccessOverride("patients", ALL_TOGGLEABLE_MODULES);

    assert.equal(result.ok, false);
  });
});

describe("authorizeAccess", () => {
  const staffPatientsOnly: EffectiveAccess = resolveEffectiveAccess("STAFF", ["patients"], null);

  it("allows reads of a granted module", () => {
    const decision = authorizeAccess(staffPatientsOnly, { module: "patients" }, "GET");

    assert.deepEqual(decision, { allowed: true });
  });

  it("denies reads of a module that is not granted", () => {
    const decision = authorizeAccess(staffPatientsOnly, { module: "finance" }, "GET");

    assert.equal(decision.allowed, false);
  });

  it("always allows the always-on modules", () => {
    assert.equal(authorizeAccess(staffPatientsOnly, { module: "help" }, "GET").allowed, true);
    assert.equal(authorizeAccess(staffPatientsOnly, { module: "dashboard" }, "GET").allowed, true);
  });

  it("requires the write permission for mutating methods only", () => {
    const readOnly = resolveEffectiveAccess("STAFF", ["finance"], [ACCESS_PERMISSIONS.FINANCE_EXPORT]);

    assert.equal(authorizeAccess(readOnly, { module: "finance", write: ACCESS_PERMISSIONS.FINANCE_WRITE }, "GET").allowed, true);
    assert.equal(authorizeAccess(readOnly, { module: "finance", write: ACCESS_PERMISSIONS.FINANCE_WRITE }, "POST").allowed, false);
    assert.equal(authorizeAccess(readOnly, { module: "finance", write: ACCESS_PERMISSIONS.FINANCE_WRITE }, "PATCH").allowed, false);
  });

  it("allows a mutation when the module and its write permission are granted", () => {
    const decision = authorizeAccess(staffPatientsOnly, { module: "patients", write: ACCESS_PERMISSIONS.PATIENTS_WRITE }, "POST");

    assert.equal(decision.allowed, true);
  });

  it("denies administration to staff even with every toggleable module", () => {
    const staff = resolveEffectiveAccess("STAFF", null, null);

    assert.equal(authorizeAccess(staff, { module: "admin" }, "GET").allowed, false);
  });

  it("requires the always permission even for reads", () => {
    const withoutExport = resolveEffectiveAccess("STAFF", null, [ACCESS_PERMISSIONS.FINANCE_WRITE]);
    const withExport = resolveEffectiveAccess("STAFF", null, [ACCESS_PERMISSIONS.FINANCE_EXPORT]);
    const requirement = { module: "finance" as const, always: ACCESS_PERMISSIONS.FINANCE_EXPORT };

    assert.equal(authorizeAccess(withoutExport, requirement, "GET").allowed, false);
    assert.equal(authorizeAccess(withExport, requirement, "GET").allowed, true);
  });
});
