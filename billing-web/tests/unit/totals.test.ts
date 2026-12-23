// Run: node --test tests/unit   (Node 22.18+/24 strips TypeScript types natively; no test framework needed)
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeBillTotals, roundMoney } from "../../lib/billing/totals.ts";

test("no tax, no discount: net equals subtotal", () => {
  const t = computeBillTotals({ lines: [{ lineNet: 100, gstRate: null, gstInclusive: false }, { lineNet: 50.5, gstRate: null, gstInclusive: false }] });
  assert.equal(t.subtotal, 150.5);
  assert.equal(t.exclusiveTax, 0);
  assert.equal(t.netAmount, 150.5); // money is kept to the paisa
});

test("exclusive GST is charged on the discounted value (H1/M3)", () => {
  // ₹1000 at 5% GST with a 10% bill discount: taxable 900 → GST 45 → net 945.
  const t = computeBillTotals({ lines: [{ lineNet: 1000, gstRate: 5, gstInclusive: false }], billDiscountPercent: 10 });
  assert.equal(t.billDiscount, 100);
  assert.equal(t.exclusiveTax, 45);
  assert.equal(t.netAmount, 945);
});

test("inclusive GST is display-only and never added to the total", () => {
  const t = computeBillTotals({ lines: [{ lineNet: 105, gstRate: 5, gstInclusive: true }] });
  assert.equal(t.exclusiveTax, 0);
  assert.equal(t.inclusiveTax, 5);
  assert.equal(t.netAmount, 105);
});

test("mixed cart: only exclusive lines add tax", () => {
  const t = computeBillTotals({
    lines: [
      { lineNet: 200, gstRate: 18, gstInclusive: false },
      { lineNet: 118, gstRate: 18, gstInclusive: true },
      { lineNet: 50, gstRate: null, gstInclusive: false },
    ],
  });
  assert.equal(t.subtotal, 368);
  assert.equal(t.exclusiveTax, 36);
  assert.equal(t.inclusiveTax, 18);
  assert.equal(t.netAmount, 404);
});

test("coupon applies only to eligible lines, before the bill discount", () => {
  const t = computeBillTotals({
    lines: [
      { lineNet: 100, gstRate: null, gstInclusive: false, couponEligible: true },
      { lineNet: 100, gstRate: null, gstInclusive: false, couponEligible: false },
    ],
    couponPercent: 20,
    billDiscountPercent: 10,
  });
  assert.equal(t.couponDiscount, 20);
  // bill discount on what is left after the coupon: (80 + 100) * 10% = 18
  assert.equal(t.billDiscount, 18);
  assert.equal(t.netAmount, 162);
});

test("loyalty is taken off after tax and the net never goes below zero", () => {
  const t = computeBillTotals({ lines: [{ lineNet: 100, gstRate: 5, gstInclusive: false }], loyaltyDiscount: 500 });
  assert.equal(t.exclusiveTax, 5);
  assert.equal(t.netAmount, 0);
});

test("percentages outside 0..100 are clamped, never negative or over 100", () => {
  const over = computeBillTotals({ lines: [{ lineNet: 100, gstRate: null, gstInclusive: false }], billDiscountPercent: 250 });
  assert.equal(over.billDiscount, 100);
  assert.equal(over.netAmount, 0);
  const negative = computeBillTotals({ lines: [{ lineNet: 100, gstRate: null, gstInclusive: false }], billDiscountPercent: -50 });
  assert.equal(negative.billDiscount, 0);
  assert.equal(negative.netAmount, 100);
});

test("per-line tax is returned in line order", () => {
  const t = computeBillTotals({
    lines: [
      { lineNet: 100, gstRate: 12, gstInclusive: false },
      { lineNet: 100, gstRate: null, gstInclusive: false },
    ],
  });
  assert.deepEqual(t.lineExclusiveTax, [12, 0]);
});

test("roundMoney rounds to paise", () => {
  assert.equal(roundMoney(10.005), 10.01);
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
});
