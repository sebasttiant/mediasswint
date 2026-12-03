import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";

import { DashboardWelcome } from "../app/_components/dashboard/dashboard-welcome";
import { render, textContent } from "./support/render";

/**
 * The welcome banner is the first thing a user sees. A quick link to a module the
 * user cannot open would lead to a redirect, so only granted modules get a link.
 * The Manual link is always present because Ayuda is always on.
 */

function welcome(modules: readonly string[]) {
  return textContent(render(createElement(DashboardWelcome, { userName: "Ana", modules })));
}

describe("DashboardWelcome quick links follow granted modules", () => {
  it("shows every quick link when all toggleable modules are granted", () => {
    const text = welcome(["patients", "operations", "finance"]);

    assert.match(text, /Ir a pacientes/);
    assert.match(text, /Operaciones/);
    assert.match(text, /Manual/);
  });

  it("hides the patients and operations links for a user without those modules", () => {
    const text = welcome(["finance"]);

    assert.doesNotMatch(text, /Ir a pacientes/);
    assert.doesNotMatch(text, /Operaciones/);
    assert.match(text, /Manual/);
  });

  it("keeps the always-on help link when no toggleable module is granted", () => {
    const text = welcome([]);

    assert.doesNotMatch(text, /Ir a pacientes/);
    assert.match(text, /Manual/);
  });
});
