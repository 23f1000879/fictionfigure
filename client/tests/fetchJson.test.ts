import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { fetchJsonOrThrow } from "../src/lib/fetchJson.ts";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const opts = { revalidate: 60, retryDelaysMs: [1, 1] };

function respond(...replies: (Response | Error)[]) {
  let calls = 0;
  globalThis.fetch = (async () => {
    const reply = replies[Math.min(calls++, replies.length - 1)];
    if (reply instanceof Error) throw reply;
    return reply.clone();
  }) as typeof fetch;
  return () => calls;
}

test("returns data straight away when the API is up", async () => {
  const calls = respond(Response.json({ ok: 1 }));
  assert.deepEqual(await fetchJsonOrThrow("https://api.test/x", opts), { ok: 1 });
  assert.equal(calls(), 1);
});
test("recovers from a short outage", async () => {
  const calls = respond(new Error("connection refused"), new Response("", { status: 502 }), Response.json({ ok: 1 }));
  assert.deepEqual(await fetchJsonOrThrow("https://api.test/x", opts), { ok: 1 });
  assert.equal(calls(), 3);
});
test("throws when the API stays down, instead of returning empty data", async () => {
  respond(new Response("", { status: 503 }));
  await assert.rejects(fetchJsonOrThrow("https://api.test/x", opts), /503/);
});
