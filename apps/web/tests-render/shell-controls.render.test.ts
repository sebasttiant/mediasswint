import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";

import { UserMenu } from "../app/_components/app-shell/user-menu";
import { SidebarRailToggle } from "../app/_components/app-shell/sidebar-rail-toggle";
import { render, textContent } from "./support/render";

/**
 * Logout now lives in one place: the user menu in the top bar. The menu stays closed until
 * the avatar is pressed, so "Cerrar sesión" is not part of the first paint.
 */

describe("UserMenu", () => {
  it("renders a closed avatar trigger that names the user and hides the logout action", () => {
    const markup = render(
      createElement(UserMenu, { displayName: "Ana", initial: "A", onLogout: () => {} }),
    );

    assert.match(markup, /aria-haspopup="menu"/);
    assert.match(markup, /aria-expanded="false"/);
    assert.match(markup, /aria-label="Menú de Ana"/);
    assert.doesNotMatch(textContent(markup), /Cerrar sesión/);
  });
});

describe("SidebarRailToggle", () => {
  it("offers to collapse the expanded sidebar", () => {
    const markup = render(createElement(SidebarRailToggle, { collapsed: false, onToggle: () => {} }));

    assert.match(markup, /aria-label="Contraer menú de navegación"/);
    assert.match(markup, /aria-expanded="true"/);
  });

  it("offers to expand the collapsed rail", () => {
    const markup = render(createElement(SidebarRailToggle, { collapsed: true, onToggle: () => {} }));

    assert.match(markup, /aria-label="Expandir menú de navegación"/);
    assert.match(markup, /aria-expanded="false"/);
  });
});
