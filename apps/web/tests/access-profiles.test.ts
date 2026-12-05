import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ACCESS_MODULES,
  ALL_PERMISSIONS,
  resolveEffectiveAccess,
  TOGGLEABLE_MODULES,
} from "@/lib/access/policy";
import {
  ACCESS_PROFILES,
  applyAccessProfile,
  EDICION_PERMISSION_COUNT,
  suggestAccessProfileId,
} from "@/lib/access/profiles";

describe("ACCESS_PROFILES catalog", () => {
  it("exposes Lectura, Edición and Admin in that order", () => {
    assert.deepEqual(
      ACCESS_PROFILES.map((profile) => profile.id),
      ["lectura", "edicion", "admin"],
    );
  });

  it("never grants the admin module through Lectura or Edición", () => {
    for (const id of ["lectura", "edicion"] as const) {
      const applied = applyAccessProfile(id);
      const effective = resolveEffectiveAccess(applied.role, applied.modules, applied.permissions);
      assert.equal(applied.role, "STAFF");
      assert.ok(!effective.modules.includes(ACCESS_MODULES.ADMIN));
    }
  });

  it("Lectura keeps toggleable modules visible and strips every write permission", () => {
    const applied = applyAccessProfile("lectura");
    const effective = resolveEffectiveAccess(applied.role, applied.modules, applied.permissions);
    for (const id of TOGGLEABLE_MODULES) {
      assert.ok(effective.modules.includes(id), `missing module ${id}`);
    }
    assert.equal(effective.permissions.length, 0);
  });

  it("Edición matches current STAFF defaults (all toggleable modules and writes)", () => {
    const applied = applyAccessProfile("edicion");
    const effective = resolveEffectiveAccess(applied.role, applied.modules, applied.permissions);
    assert.equal(applied.modules, null);
    assert.equal(applied.permissions, null);
    assert.equal(effective.permissions.length, EDICION_PERMISSION_COUNT);
    assert.equal(effective.permissions.length, ALL_PERMISSIONS.length);
  });

  it("Admin maps to the irreducible ADMIN role", () => {
    const applied = applyAccessProfile("admin");
    const effective = resolveEffectiveAccess(applied.role, applied.modules, applied.permissions);
    assert.equal(applied.role, "ADMIN");
    assert.ok(effective.modules.includes(ACCESS_MODULES.ADMIN));
    assert.equal(effective.permissions.length, ALL_PERMISSIONS.length);
  });
});

describe("suggestAccessProfileId", () => {
  it("suggests admin / edicion / lectura from stored shape", () => {
    assert.equal(suggestAccessProfileId({ role: "ADMIN", modules: null, permissions: null }), "admin");
    assert.equal(suggestAccessProfileId({ role: "STAFF", modules: null, permissions: null }), "edicion");
    assert.equal(
      suggestAccessProfileId({
        role: "STAFF",
        modules: [...TOGGLEABLE_MODULES],
        permissions: [...ALL_PERMISSIONS],
      }),
      "edicion",
    );
    assert.equal(
      suggestAccessProfileId({
        role: "STAFF",
        modules: [...TOGGLEABLE_MODULES],
        permissions: [],
      }),
      "lectura",
    );
  });

  it("returns null for a custom STAFF mix that is not a named preset", () => {
    assert.equal(
      suggestAccessProfileId({
        role: "STAFF",
        modules: [ACCESS_MODULES.PATIENTS],
        permissions: [],
      }),
      null,
    );
  });
});
