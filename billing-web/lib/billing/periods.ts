// Pure subscription date rules (no database, no Razorpay) so they can be unit-tested directly.
// Re-exported from subscriptionLifecycle.ts, which is what the app imports.

const DAY_MS = 24 * 60 * 60 * 1000;

export function addPlanInterval(start: Date, interval: string): Date {
  const end = new Date(start);
  if (interval === "YEARLY") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

export function addDays(start: Date, days: number): Date {
  return new Date(start.getTime() + days * DAY_MS);
}

// Statuses a settled payment may bring back to ACTIVE (the same set a newly activated
// subscription supersedes in subscriptionLifecycle.ts).
const REVIVABLE = ["ACTIVE", "TRIAL", "PAST_DUE", "UNPAID", "PENDING"];

// H12: what a subscription becomes when a superadmin records a payment received outside Razorpay
// (bank transfer, cash). Marking an invoice paid used to flip only UNPAID/PAST_DUE/PENDING to
// ACTIVE and never moved endDate, so a tenant whose trial or period had already ended stayed
// locked out after paying. Returns null for a subscription the payment must not revive
// (CANCELLED / EXPIRED: the tenant chose to leave, or it was replaced).
export function periodAfterManualPayment(
  sub: { status: string; startDate: Date; endDate: Date },
  interval: string,
  now: Date
): { status: "ACTIVE"; startDate: Date; endDate: Date } | null {
  if (!REVIVABLE.includes(sub.status)) return null;
  // Lapsed (trial or paid period over): the payment buys one period starting today.
  if (sub.endDate.getTime() < now.getTime()) {
    return { status: "ACTIVE", startDate: now, endDate: addPlanInterval(now, interval) };
  }
  // Paid while the trial is still running: the paid period follows the trial.
  if (sub.status === "TRIAL") {
    return { status: "ACTIVE", startDate: sub.startDate, endDate: addPlanInterval(sub.endDate, interval) };
  }
  // Current period not over (ACTIVE / PAST_DUE / UNPAID / PENDING): access resumes, dates stay.
  return { status: "ACTIVE", startDate: sub.startDate, endDate: sub.endDate };
}
