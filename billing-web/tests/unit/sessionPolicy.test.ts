import { test } from "node:test";
import assert from "node:assert/strict";
import { isStaffSessionIdle, STAFF_SESSION_IDLE_MS } from "../../lib/auth/sessionPolicy.ts";

const NOW = Date.parse("2026-12-24T12:00:00.000Z");
const iatAgo = (ms: number) => Math.floor((NOW - ms) / 1000);

test("staff session refreshed within a day stays valid", () => {
  assert.equal(isStaffSessionIdle({ role: "ADMIN", iat: iatAgo(60 * 60 * 1000) }, NOW), false);
  assert.equal(isStaffSessionIdle({ role: "USER", iat: iatAgo(STAFF_SESSION_IDLE_MS - 60_000) }, NOW), false);
});

test("staff session not refreshed for more than a day has ended", () => {
  assert.equal(isStaffSessionIdle({ role: "ADMIN", iat: iatAgo(STAFF_SESSION_IDLE_MS + 60_000) }, NOW), true);
  assert.equal(isStaffSessionIdle({ role: "SUPERADMIN", iat: iatAgo(3 * STAFF_SESSION_IDLE_MS) }, NOW), true);
});

test("customer sessions are left to their own 30-day limit", () => {
  assert.equal(isStaffSessionIdle({ role: "CUSTOMER", iat: iatAgo(10 * STAFF_SESSION_IDLE_MS) }, NOW), false);
});

test("missing token or issue time is not treated as idle", () => {
  assert.equal(isStaffSessionIdle(null, NOW), false);
  assert.equal(isStaffSessionIdle({ role: "ADMIN" }, NOW), false);
});
