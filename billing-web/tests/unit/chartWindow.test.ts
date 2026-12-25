import { test } from "node:test";
import assert from "node:assert/strict";
import { startOfLastNDaysInTz } from "../../lib/zonedTime.ts";

// Evening of 24 Dec in Chicago (UTC-6) is already 25 Dec in UTC.
const CHICAGO_EVENING = new Date("2026-12-25T03:00:00.000Z");

test("a 7-day chart starts at local midnight 6 days ago, so it shows exactly 7 days", () => {
  assert.equal(startOfLastNDaysInTz(CHICAGO_EVENING, "America/Chicago", 7).toISOString(), "2026-12-18T06:00:00.000Z");
});

test("the window follows the cafe's own calendar day, not UTC's", () => {
  const ist = new Date("2026-12-24T20:00:00.000Z"); // 01:30 on 25 Dec in India
  assert.equal(startOfLastNDaysInTz(ist, "Asia/Kolkata", 7).toISOString(), "2026-12-18T18:30:00.000Z");
});

test("1 day is today alone; 0 or fractions don't widen or break the window", () => {
  assert.equal(startOfLastNDaysInTz(CHICAGO_EVENING, "America/Chicago", 1).toISOString(), "2026-12-24T06:00:00.000Z");
  assert.equal(startOfLastNDaysInTz(CHICAGO_EVENING, "America/Chicago", 0).toISOString(), "2026-12-24T06:00:00.000Z");
  assert.equal(startOfLastNDaysInTz(CHICAGO_EVENING, "America/Chicago", 30.9).toISOString(), "2026-11-25T06:00:00.000Z");
});
