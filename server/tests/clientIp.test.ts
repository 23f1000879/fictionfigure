import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp } from "../src/utils/security.js";

const render = { RENDER: "true" };

test("on Render, Cloudflare's CF-Connecting-IP wins over X-Forwarded-For", () => {
  const req = { headers: { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4, 10.0.0.1" } };
  assert.equal(clientIp(req, render), "203.0.113.7");
});
test("elsewhere a made-up CF-Connecting-IP is ignored", () => {
  const req = { headers: { "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "203.0.113.7" } };
  assert.equal(clientIp(req, {}), "203.0.113.7");
});
test("made-up X-Forwarded-For entries before the proxy's own are ignored", () => {
  assert.equal(clientIp({ headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8, 203.0.113.7" } }, {}), "203.0.113.7");
});
test("falls back to the connection address, then 'unknown'", () => {
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: "192.0.2.9" } }, {}), "192.0.2.9");
  assert.equal(clientIp({ headers: {} }, {}), "unknown");
});
