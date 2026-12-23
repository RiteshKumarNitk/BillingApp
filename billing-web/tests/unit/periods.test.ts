import { test } from "node:test";
import assert from "node:assert/strict";
import { addPlanInterval, periodAfterManualPayment } from "../../lib/billing/periods.ts";

const NOW = new Date("2026-12-23T10:00:00.000Z");
const day = (iso: string) => new Date(`${iso}T10:00:00.000Z`);

test("H12: an expired trial that is paid becomes ACTIVE for one period from today", () => {
  const r = periodAfterManualPayment({ status: "TRIAL", startDate: day("2026-07-21"), endDate: day("2026-10-19") }, "MONTHLY", NOW);
  assert.deepEqual(r, { status: "ACTIVE", startDate: NOW, endDate: addPlanInterval(NOW, "MONTHLY") });
  assert.ok(r!.endDate > NOW);
});

test("H12: an ACTIVE subscription whose period ended gets a new period from today", () => {
  const r = periodAfterManualPayment({ status: "ACTIVE", startDate: day("2026-07-21"), endDate: day("2026-08-21") }, "YEARLY", NOW);
  assert.equal(r!.status, "ACTIVE");
  assert.equal(r!.startDate.getTime(), NOW.getTime());
  assert.equal(r!.endDate.getUTCFullYear(), 2027);
});

test("a running trial that is paid early keeps the trial and adds the paid period after it", () => {
  const trialEnd = day("2027-03-19");
  const r = periodAfterManualPayment({ status: "TRIAL", startDate: day("2026-12-19"), endDate: trialEnd }, "MONTHLY", NOW);
  assert.equal(r!.status, "ACTIVE");
  assert.equal(r!.endDate.getTime(), addPlanInterval(trialEnd, "MONTHLY").getTime());
});

test("PAST_DUE / UNPAID within their period resume without moving dates", () => {
  for (const status of ["PAST_DUE", "UNPAID", "PENDING", "ACTIVE"]) {
    const sub = { status, startDate: day("2026-12-01"), endDate: day("2027-01-01") };
    assert.deepEqual(periodAfterManualPayment(sub, "MONTHLY", NOW), { status: "ACTIVE", startDate: sub.startDate, endDate: sub.endDate });
  }
});

test("CANCELLED and EXPIRED subscriptions are never revived by a payment", () => {
  for (const status of ["CANCELLED", "EXPIRED"]) {
    assert.equal(periodAfterManualPayment({ status, startDate: day("2026-07-01"), endDate: day("2026-08-01") }, "MONTHLY", NOW), null);
  }
});

test("addPlanInterval: monthly adds a calendar month, yearly a year", () => {
  assert.equal(addPlanInterval(day("2026-12-23"), "MONTHLY").toISOString(), "2027-01-23T10:00:00.000Z");
  assert.equal(addPlanInterval(day("2026-12-23"), "YEARLY").toISOString(), "2027-12-23T10:00:00.000Z");
});
