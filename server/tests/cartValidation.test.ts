import { test } from "node:test";
import assert from "node:assert/strict";
import { validateCartItems } from "../src/routes/checkout.js";

test("normal cart passes unchanged", () => {
  assert.deepEqual(validateCartItems([{ variantId: "a", quantity: 1 }, { variantId: "b", quantity: 3 }]), [
    { variantId: "a", quantity: 1 },
    { variantId: "b", quantity: 3 },
  ]);
});

test("numeric strings are accepted as whole numbers", () => {
  assert.deepEqual(validateCartItems([{ variantId: "a", quantity: "2" as any }]), [{ variantId: "a", quantity: 2 }]);
});

test("price tampering quantities are rejected", () => {
  for (const quantity of [0.01, 0.5, -1, 0, 100, NaN, Infinity, "abc", null, undefined]) {
    assert.throws(() => validateCartItems([{ variantId: "a", quantity: quantity as any }]), /quantity/i, String(quantity));
  }
});

test("the same variant twice is rejected (stock-check bypass)", () => {
  assert.throws(() => validateCartItems([{ variantId: "a", quantity: 5 }, { variantId: "a", quantity: 5 }]), /more than once/);
});

test("empty, non-array and missing ids are rejected", () => {
  assert.throws(() => validateCartItems([]), /empty/);
  assert.throws(() => validateCartItems("x" as any), /empty/);
  assert.throws(() => validateCartItems([{ quantity: 1 } as any]), /Invalid cart item/);
});
