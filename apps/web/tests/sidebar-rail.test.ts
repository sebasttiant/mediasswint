import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  SIDEBAR_RAIL_STORAGE_KEY,
  parseRailPreference,
  serializeRailPreference,
} from "../app/_components/app-shell/sidebar-rail";

describe("sidebar rail preference", () => {
  it("reads only the explicit collapsed value as collapsed", () => {
    assert.equal(parseRailPreference("collapsed"), true);
  });

  it("treats a missing, unknown or corrupt stored value as expanded", () => {
    assert.equal(parseRailPreference(null), false);
    assert.equal(parseRailPreference(""), false);
    assert.equal(parseRailPreference("true"), false);
    assert.equal(parseRailPreference("{\"collapsed\":true}"), false);
  });

  it("round-trips through the storage format", () => {
    assert.equal(parseRailPreference(serializeRailPreference(true)), true);
    assert.equal(parseRailPreference(serializeRailPreference(false)), false);
  });

  it("uses a stable storage key", () => {
    assert.equal(SIDEBAR_RAIL_STORAGE_KEY, "mediasswint-sidebar");
  });
});
