import { test } from "node:test";
import assert from "node:assert/strict";
import { createMatcher, routeIdFromFile } from "../src/framework/routes.ts";

test("route ids come from the folder structure", () => {
  assert.equal(routeIdFromFile("../app/page.tsx"), "/");
  assert.equal(routeIdFromFile("src/app/admin/products/[id]/edit/page.tsx"), "/admin/products/[id]/edit");
  assert.equal(routeIdFromFile("../app/shop/page.server.ts"), "/shop");
});

const match = createMatcher(["/", "/products/[slug]", "/admin/products/[id]", "/admin/products/new", "/admin/products/[id]/edit"]);

test("fixed paths win over parameters", () => {
  assert.equal(match("/admin/products/new")?.id, "/admin/products/new");
  assert.deepEqual(match("/admin/products/42/edit"), { id: "/admin/products/[id]/edit", params: { id: "42" } });
});
test("parameters are decoded and never span folders", () => {
  assert.deepEqual(match("/products/a%20b")?.params, { slug: "a b" });
  assert.equal(match("/products/a/b"), null);
  assert.equal(match("/productsX/a"), null);
});
test("malformed encoding is a miss, not a crash", () => {
  assert.equal(match("/products/%E0%A4%A"), null);
});
