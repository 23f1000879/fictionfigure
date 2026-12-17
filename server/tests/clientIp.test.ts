import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp } from "../src/utils/security.js";

test("Cloudflare's CF-Connecting-IP wins over a spoofable X-Forwarded-For", () => {
  const req = { headers: { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4, 203.0.113.7" } };
  assert.equal(clientIp(req), "203.0.113.7");
});

test("falls back to the first X-Forwarded-For entry when Cloudflare header is absent", () => {
  assert.equal(clientIp({ headers: { "x-forwarded-for": "198.51.100.2, 10.0.0.1" } }), "198.51.100.2");
});

test("falls back to req.ip, then 'unknown'", () => {
  assert.equal(clientIp({ headers: {}, ip: "192.0.2.9" }), "192.0.2.9");
  assert.equal(clientIp({ headers: {} }), "unknown");
});
