import { test } from "node:test";
import assert from "node:assert/strict";
import { safeEqual } from "../../lib/utils/safeCompare.ts";

test("equal strings match", () => {
  assert.equal(safeEqual("cron-secret-value", "cron-secret-value"), true);
});

test("different strings and different lengths do not match (and do not throw)", () => {
  assert.equal(safeEqual("cron-secret-value", "cron-secret-valuE"), false);
  assert.equal(safeEqual("short", "a-much-longer-secret"), false);
});

test("missing or empty values never match, even each other", () => {
  assert.equal(safeEqual(null, null), false);
  assert.equal(safeEqual(undefined, "x"), false);
  assert.equal(safeEqual("", ""), false);
});
