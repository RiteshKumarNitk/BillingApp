// Run: node --test tests/unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { isLowStock, lowStockLevel, stockOnHand } from "../../lib/products/availability.ts";

const base = { productType: "SIMPLE", inventoryMode: "INVENTORY_MANAGED", stock: 3, minStockThreshold: 10 };

test("a stock-managed item at or below its threshold is low", () => {
  assert.equal(isLowStock(base), true);
  assert.equal(isLowStock({ ...base, stock: 10 }), true);
  assert.equal(isLowStock({ ...base, stock: 11 }), false);
});

test("a threshold of 0 means alert only when sold out", () => {
  assert.equal(isLowStock({ ...base, stock: 1, minStockThreshold: 0 }), false);
  assert.equal(isLowStock({ ...base, stock: 0, minStockThreshold: 0 }), true);
});

test("always-available and auto-refill items never get a reorder alert", () => {
  assert.equal(isLowStock({ ...base, stock: 0, inventoryMode: "ALWAYS_AVAILABLE" }), false);
  assert.equal(isLowStock({ ...base, stock: 0, inventoryMode: "AUTO_REFILL" }), false);
});

test("services and combos carry no stock", () => {
  assert.equal(lowStockLevel({ ...base, stock: 0, productType: "SERVICE" }), null);
  assert.equal(lowStockLevel({ ...base, stock: 0, productType: "COMBO" }), null);
});

test("a variant product is judged by its lowest variant, not its own stock column", () => {
  const variant = { ...base, productType: "VARIANT", stock: 0 };
  assert.equal(isLowStock({ ...variant, variants: [{ stock: 40 }, { stock: 25 }] }), false);
  assert.equal(isLowStock({ ...variant, variants: [{ stock: 40 }, { stock: 4 }] }), true);
  assert.equal(lowStockLevel({ ...variant, variants: [{ stock: 40 }, { stock: 4 }] }), 4);
  assert.equal(isLowStock({ ...variant, variants: [] }), false);
  assert.equal(stockOnHand({ ...variant, variants: [{ stock: 40 }, { stock: 4 }] }), 44);
});
