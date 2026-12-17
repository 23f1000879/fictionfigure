import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { resolveJwtSecret } from "../src/config/jwtSecret.js";

const STRONG = "x".repeat(20) + "9f8e7d6c5b4a3f2e1d0c";

test("production refuses to start without JWT_SECRET", () => {
  assert.throws(() => resolveJwtSecret({ NODE_ENV: "production" }), /not set/);
});

test("production refuses the old public default secret", () => {
  assert.throws(() => resolveJwtSecret({ NODE_ENV: "production", JWT_SECRET: "fictionfigure_jwt_secret_key_2026" }), /public default/);
});

test("production refuses a short secret", () => {
  assert.throws(() => resolveJwtSecret({ NODE_ENV: "production", JWT_SECRET: "short-secret" }), /at least 32/);
});

test("a strong configured secret is used as-is", () => {
  assert.equal(resolveJwtSecret({ NODE_ENV: "production", JWT_SECRET: `  ${STRONG}  ` }), STRONG);
});

test("development without a secret gets a random one, never the old default", () => {
  const a = resolveJwtSecret({});
  const b = resolveJwtSecret({});
  assert.notEqual(a, "fictionfigure_jwt_secret_key_2026");
  assert.notEqual(a, b);
  assert.ok(a.length >= 64);
});

test("a token forged with the old public key is rejected", () => {
  const forged = jwt.sign({ userId: "any", role: "ADMIN" }, "fictionfigure_jwt_secret_key_2026");
  assert.throws(() => jwt.verify(forged, resolveJwtSecret({ JWT_SECRET: STRONG })));
});
