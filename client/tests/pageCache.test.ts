import { test } from "node:test";
import assert from "node:assert/strict";
import { createPageCache } from "../src/server/pageCache.ts";

const page = (html: string, extra = {}) => ({ status: 200, html, data: "", ...extra });
const settle = () => new Promise((resolve) => setImmediate(resolve));

function setup(options = {}) {
  let time = 0;
  return { get: createPageCache({ ttlMs: 100, retryMs: 10, now: () => time, ...options }), advance: (ms: number) => { time += ms; } };
}

test("visitors arriving together share one build", async () => {
  const { get } = setup();
  let builds = 0;
  const render = async () => page(`v${++builds}`);
  await Promise.all([get("/", render), get("/", render), get("/", render)]);
  assert.equal(builds, 1);
});
test("an old page is served at once, then replaced", async () => {
  const { get, advance } = setup();
  await get("/", async () => page("old"));
  advance(101);
  assert.equal((await get("/", async () => page("new"))).html, "old");
  await settle();
  assert.equal((await get("/", async () => page("newer"))).html, "new");
});
test("the last good page survives an API outage and recovers after it", async () => {
  const { get, advance } = setup();
  await get("/", async () => page("good"));
  for (let i = 0; i < 3; i++) {
    advance(101);
    assert.equal((await get("/", async () => { throw new Error("API down"); })).html, "good");
    await settle();
  }
  advance(11);
  await get("/", async () => page("fresh"));
  await settle();
  assert.equal((await get("/", async () => page("x"))).html, "fresh");
});
test("incomplete pages are shown but never replace a good one", async () => {
  const { get, advance } = setup();
  assert.equal((await get("/a", async () => page("empty", { uncacheable: true }))).html, "empty");
  assert.equal((await get("/a", async () => page("full"))).html, "full");
  advance(101);
  await get("/a", async () => page("empty", { uncacheable: true }));
  await settle();
  assert.equal((await get("/a", async () => page("x"))).html, "full");
});
test("a first build that fails is reported and retried", async () => {
  const { get } = setup();
  await assert.rejects(get("/", async () => { throw new Error("API down"); }), /API down/);
  assert.equal((await get("/", async () => page("ok"))).html, "ok");
});
test("memory stays bounded, dropping the least recently used page", async () => {
  const { get } = setup({ maxBytes: 5000 });
  const big = "x".repeat(1000);
  await get("/1", async () => page(big));
  await get("/2", async () => page(big));
  await get("/1", async () => page("unused"));
  await get("/3", async () => page(big));
  assert.equal((await get("/1", async () => page("rebuilt"))).html, big);
  assert.equal((await get("/2", async () => page("rebuilt"))).html, "rebuilt");
});
