// Single source of truth for a bill's money math — imported by the POS service
// (lib/services/transactions.ts) AND by both POS screens, so the total a cashier sees is exactly
// the total the server records. Pure: no imports, no I/O (also unit-tested in tests/).
//
// Order of reductions (unchanged from the existing POS):
//   line net      = qty × unit price − line discount
//   coupon        = Σ eligible line net × coupon %
//   bill discount = (subtotal − coupon) × bill %
//   loyalty       = points × point value (treated as a tender: it does NOT reduce taxable value)
//
// GST (H1/M3): computed per line on the value actually charged for that line — after its share of
// the coupon and bill discount. Under GST a discount shown on the invoice at the time of supply
// reduces the taxable value; the Cafe POS used to tax the pre-discount amount, while online orders
// already taxed the discounted amount. Inclusive rates are already inside the price (shown only);
// exclusive rates are added on top. A null/0 rate means no tax.

export interface BillLineInput {
  lineNet: number;            // qty × unit price − line discount
  gstRate?: number | null;    // percent, e.g. 5
  gstInclusive?: boolean;
  couponEligible?: boolean;   // default true
}

export interface BillTotalsInput {
  lines: BillLineInput[];
  couponPercent?: number;        // 0..100
  billDiscountPercent?: number;  // 0..100
  loyaltyDiscount?: number;      // currency amount
}

export interface BillTotals {
  subtotal: number;          // Σ line net
  couponDiscount: number;
  billDiscount: number;
  loyaltyDiscount: number;
  exclusiveTax: number;      // added to the bill
  inclusiveTax: number;      // already inside prices (display only)
  netAmount: number;
  lineExclusiveTax: number[];
}

// Decimal-correct rounding to paise (Math.round(x * 100) / 100 drifts on values like 1.005).
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  return sign * Number(`${Math.round(Number(`${Math.abs(value).toFixed(10)}e2`))}e-2`);
}

const clampPercent = (p: number | undefined) => (Number.isFinite(p) ? Math.min(100, Math.max(0, p as number)) : 0);

export function computeBillTotals(input: BillTotalsInput): BillTotals {
  const couponPct = clampPercent(input.couponPercent);
  const billPct = clampPercent(input.billDiscountPercent);
  const loyalty = Math.max(0, Number(input.loyaltyDiscount) || 0);

  let subtotal = 0;
  let couponDiscount = 0;
  let billDiscount = 0;
  let exclusiveTax = 0;
  let inclusiveTax = 0;
  const lineExclusiveTax: number[] = [];

  for (const line of input.lines) {
    const lineNet = Number.isFinite(line.lineNet) ? line.lineNet : 0;
    const couponShare = line.couponEligible === false ? 0 : (lineNet * couponPct) / 100;
    const afterCoupon = lineNet - couponShare;
    const billShare = (afterCoupon * billPct) / 100;
    const taxable = afterCoupon - billShare;

    subtotal += lineNet;
    couponDiscount += couponShare;
    billDiscount += billShare;

    const rate = line.gstRate && line.gstRate > 0 ? line.gstRate : 0;
    let lineTax = 0;
    if (rate > 0 && !line.gstInclusive) {
      lineTax = (taxable * rate) / 100;
      exclusiveTax += lineTax;
    } else if (rate > 0) {
      inclusiveTax += taxable - taxable / (1 + rate / 100);
    }
    lineExclusiveTax.push(roundMoney(lineTax));
  }

  const rounded = {
    subtotal: roundMoney(subtotal),
    couponDiscount: roundMoney(couponDiscount),
    billDiscount: roundMoney(billDiscount),
    loyaltyDiscount: roundMoney(loyalty),
    exclusiveTax: roundMoney(exclusiveTax),
    inclusiveTax: roundMoney(inclusiveTax),
  };
  const netAmount = Math.max(
    0,
    roundMoney(rounded.subtotal - rounded.couponDiscount - rounded.billDiscount - rounded.loyaltyDiscount + rounded.exclusiveTax)
  );

  return { ...rounded, netAmount, lineExclusiveTax };
}
