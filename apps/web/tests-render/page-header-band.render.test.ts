import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";

import { PageHeader } from "../app/_components/ui/page-header";
import { renderAdminView } from "../app/admin/admin-view";
import { renderPatientsView } from "../app/patients/patient-search-params";
import { render, textContent } from "./support/render";

/**
 * The band variant is the Torre-style hero used across AppShell modules.
 * Dashboard keeps its own welcome block and stays on the plain header.
 */

describe("PageHeader variants", () => {
  it("renders the plain header by default", () => {
    const markup = render(createElement(PageHeader, { title: "Pacientes", subtitle: "Alta" }));

    assert.match(markup, /data-variant="plain"/);
    assert.doesNotMatch(markup, /bg-gradient-to-br/);
    assert.match(textContent(markup), /Pacientes/);
  });

  it("renders the band variant with title, kicker, subtitle and actions", () => {
    const markup = render(
      createElement(PageHeader, {
        variant: "band",
        title: "Caja diaria",
        subtitle: "Caja del día",
        kicker: "MEDIASSWINT · Caja y Finanzas",
        actions: createElement("button", { type: "button" }, "Exportar"),
      }),
    );

    assert.match(markup, /data-variant="band"/);
    assert.match(markup, /bg-gradient-to-br/);
    assert.match(markup, /<h1[^>]*>Caja diaria<\/h1>/);
    assert.match(textContent(markup), /MEDIASSWINT · Caja y Finanzas/);
    assert.match(textContent(markup), /Caja del día/);
    assert.match(textContent(markup), /Exportar/);
  });
});

describe("Pacientes uses the band header", () => {
  it("passes headerVariant band to AppShell", () => {
    const element = renderPatientsView({
      user: { role: "ADMIN", fullName: "Ana" } as never,
      initialQuery: "",
      PatientsClientComponent: () => null,
      actions: null,
    });

    assert.equal((element.props as { headerVariant?: string }).headerVariant, "band");
  });
});

describe("Admin uses the band header", () => {
  it("passes headerVariant band to AppShell", () => {
    const element = renderAdminView({ user: { fullName: "Ana" }, role: "ADMIN" });
    assert.equal((element.props as { headerVariant?: string }).headerVariant, "band");
  });
});
