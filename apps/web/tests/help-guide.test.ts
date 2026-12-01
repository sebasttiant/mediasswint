import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HELP_GUIDE_SECTIONS, getHelpGuideToc } from "../lib/help-guide";

describe("help guide content", () => {
  it("covers the five core clinical modules with stable anchors and routes", () => {
    assert.deepEqual(
      HELP_GUIDE_SECTIONS.map((section) => section.id),
      ["dashboard", "patients", "measurements", "operations", "finance"],
    );
    for (const section of HELP_GUIDE_SECTIONS) {
      assert.ok(section.title.trim().length > 0);
      assert.ok(section.summary.trim().length > 0);
      assert.ok(section.steps.length >= 2);
      assert.ok(section.route.startsWith("/"));
      assert.ok(section.sketch.length >= 3);
    }
  });

  it("builds a TOC that mirrors section ids for in-page navigation", () => {
    const toc = getHelpGuideToc();
    assert.deepEqual(
      toc.map((entry) => entry.href),
      HELP_GUIDE_SECTIONS.map((section) => `#${section.id}`),
    );
  });
});
