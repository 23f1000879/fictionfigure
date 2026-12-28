import assert from "node:assert/strict";
import { test } from "node:test";
import { giftBudgets, pickAcrossCategories, pickMysteryBox, pickShelf, shortName } from "../src/server/homePicks.ts";

const item = (name: string, category: string, extra = {}) => ({ name, category: { name: category }, images: [{ url: "a" }], variants: [{ inventoryCount: 5 }], ...extra });

test("takes turns between categories and stops when products run out", () => {
  const list = [item("a1", "A"), item("a2", "A"), item("a3", "A"), item("b1", "B")];
  assert.deepEqual(pickAcrossCategories(list, 3).map((p) => p.name), ["a1", "b1", "a2"]);
  assert.equal(pickAcrossCategories(list, 10).length, 4);
  assert.deepEqual(pickAcrossCategories([], 4), []);
});

test("shelf leaves out sold out, photo-less and non-figure products", () => {
  const list = [
    item("figure", "Marvel"), item("gone", "Marvel", { variants: [{ inventoryCount: 0 }] }), item("no photo", "Marvel", { images: [] }),
    item("box", "trendy mystery items"), item("book", "Manga and novels"), item("wall", "Tapestries"),
  ];
  assert.deepEqual(pickShelf(list).map((p) => p.name), ["figure"]);
});

test("shelf prefers figures with more photos", () => {
  const three = item("three", "Marvel", { images: [{ url: "a" }, { url: "b" }, { url: "c" }] });
  assert.deepEqual(pickShelf([item("one", "Marvel"), three]).map((p) => p.name), ["three", "one"]);
});

test("shelf follows the admin's choice and order, skipping sold out ones", () => {
  const list = [item("a", "Marvel", { id: "1" }), item("b", "Tapestries", { id: "2" }), item("c", "Marvel", { id: "3", variants: [{ inventoryCount: 0 }] })];
  assert.deepEqual(pickShelf(list, ["2", "3", "1", "deleted"]).map((p) => p.name), ["b", "a"]);
  assert.deepEqual(pickShelf(list, ["3"]).map((p) => p.name), ["a"], "falls back to automatic");
});

test("mystery box is hidden when sold out", () => {
  assert.equal(pickMysteryBox([item("The Hidden Drop", "x", { variants: [{ inventoryCount: 0 }] })]), null);
  assert.equal(pickMysteryBox([item("The Hidden Drop", "x")])?.name, "The Hidden Drop");
});

test("gift bands show different affordable products and true counts", () => {
  const list = [[99, "a"], [199, "b"], [450, "c"], [2000, "d"]].map(([price, id]) => item(String(id), "Marvel", { price, id }));
  assert.deepEqual(giftBudgets(list, [], true).map((b) => [b.price, b.count, b.product.id]), [[199, 2, "b"], [499, 3, "c"], [999, 3, "a"]]);
  assert.equal(giftBudgets(list, [], false)[0].count, null);
  assert.deepEqual(giftBudgets([], [], true), []);
});

test("shortens search-style names but keeps honest qualifiers", () => {
  assert.equal(shortName("Custom Nezuko PVC Figurine for Anime Fans & Desk Decor | Demon Slayer"), "Custom Nezuko PVC Figurine");
  assert.equal(shortName("Gian Musical Tuba Figurine (Doraemon Series)"), "Gian Musical Tuba Figurine");
  assert.equal(shortName("Groot"), "Groot");
});
