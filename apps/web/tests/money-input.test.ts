import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatPesosInput, parsePesosInput } from "../lib/money-input";

describe("parsePesosInput", () => {
  it("reads Colombian thousands separators as thousands, never as decimals", () => {
    assert.equal(parsePesosInput("50.000"), 50000);
    assert.equal(parsePesosInput("1.250.000"), 1250000);
    assert.equal(parsePesosInput("$ 80.000"), 80000);
    assert.equal(parsePesosInput("50000"), 50000);
  });

  it("ignores commas and spaces instead of turning them into decimals", () => {
    assert.equal(parsePesosInput("50,000"), 50000);
    assert.equal(parsePesosInput(" 12 000 "), 12000);
  });

  it("returns null when there is no amount", () => {
    assert.equal(parsePesosInput(""), null);
    assert.equal(parsePesosInput("$"), null);
    assert.equal(parsePesosInput("abc"), null);
  });

  it("keeps zero as a real value", () => {
    assert.equal(parsePesosInput("0"), 0);
  });
});

describe("formatPesosInput", () => {
  it("shows the amount with thousands dots as it is typed", () => {
    assert.equal(formatPesosInput("50000"), "50.000");
    assert.equal(formatPesosInput("1250000"), "1.250.000");
    assert.equal(formatPesosInput("50.0001"), "500.001");
  });

  it("drops leading zeros and non-digits", () => {
    assert.equal(formatPesosInput("007"), "7");
    assert.equal(formatPesosInput("abc"), "");
    assert.equal(formatPesosInput("0"), "0");
  });
});
