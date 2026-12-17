import { test } from "node:test";
import assert from "node:assert/strict";
import { codEnabledFromSettings } from "../src/routes/checkout.js";

test("COD stays on by default (setting never saved)", () => {
  assert.equal(codEnabledFromSettings({}), true);
  assert.equal(codEnabledFromSettings({ cod_enabled: "" }), true);
});

test("COD is on when saved as true", () => {
  assert.equal(codEnabledFromSettings({ cod_enabled: "true" }), true);
});

test("COD is off only when the admin saved false (case/space tolerant)", () => {
  assert.equal(codEnabledFromSettings({ cod_enabled: "false" }), false);
  assert.equal(codEnabledFromSettings({ cod_enabled: " FALSE " }), false);
});
