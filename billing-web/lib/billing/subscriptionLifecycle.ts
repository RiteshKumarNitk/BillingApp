import prisma from "@/lib/prisma";
import type { Prisma } from "../../generated/prisma";
import razorpayClient from "@/lib/razorpay";
import { log } from "@/lib/logger";
import crypto from "crypto";

// Shared subscription rules used by checkout, plan changes, the Razorpay webhook and tenant
// approval. Kept out of the "use server" action files so none of these become network-callable.

type Db = Prisma.TransactionClient | typeof prisma;

// Marketing promises "90-day free trial, no credit card" on every plan. A plan's own trialDays
// wins when set; this is the fallback for approved self-serve signups (H6).
export const SIGNUP_TRIAL_DAYS = (() => {
  const n = Number(process.env.SIGNUP_TRIAL_DAYS);
  return Number.isInteger(n) && n > 0 ? n : 90;
})();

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

// Statuses that still give (or may later give) the tenant access, i.e. everything a newly
// activated subscription replaces.
const SUPERSEDABLE = ["ACTIVE", "TRIAL", "PAST_DUE", "UNPAID", "PENDING"];

// A trial is for first-time subscribers only: a tenant that already had a trial or paid an
// invoice gets none on later checkouts (also stops a fresh trial each time someone re-subscribes,
// and the old plan being billed while the new one sits in a trial).
export async function hasUsedTrialOrPaid(tenantId: string, db: Db = prisma): Promise<boolean> {
  const [trials, paid] = await Promise.all([
    db.tenantSubscription.count({ where: { tenantId, trialStartDate: { not: null } } }),
    db.invoice.count({ where: { tenantId, status: "PAID", netAmount: { gt: 0 } } }),
  ]);
  return trials > 0 || paid > 0;
}

// C2: when a new subscription takes over (activated, charged, or a free/zero-amount plan chosen),
// every other live subscription of the tenant is ended locally. Returns their Razorpay ids so the
// caller can stop billing them at Razorpay after its transaction commits.
export async function supersedeOtherSubscriptions(
  db: Db,
  tenantId: string,
  keepSubscriptionId: string
): Promise<string[]> {
  const others = await db.tenantSubscription.findMany({
    where: { tenantId, id: { not: keepSubscriptionId }, status: { in: SUPERSEDABLE } },
    select: { id: true, razorpaySubscriptionId: true },
  });
  if (others.length === 0) return [];
  const now = new Date();
  await db.tenantSubscription.updateMany({
    where: { id: { in: others.map((o) => o.id) }, status: { in: SUPERSEDABLE } },
    data: { status: "CANCELLED", canceledAt: now, endedAt: now, cancelAtPeriodEnd: false },
  });
  await db.auditLog.create({
    data: {
      tenantId,
      action: "SUBSCRIPTION_SUPERSEDED",
      details: `${others.length} earlier subscription(s) ended because subscription ${keepSubscriptionId} took over.`,
    },
  });
  return others.map((o) => o.razorpaySubscriptionId).filter((id): id is string => !!id);
}

// Best-effort: a failure here means Razorpay may still bill the old subscription, which needs a
// person to cancel it in the Razorpay dashboard, so it is logged as an error (alertable), never
// thrown — the new plan is already active and must stay so.
export async function cancelRazorpaySubscriptionsQuietly(tenantId: string, razorpayIds: string[]) {
  for (const id of razorpayIds) {
    try {
      await razorpayClient.subscriptions.cancel(id, false);
    } catch (error: any) {
      log.error("billing.razorpay_cancel_failed", {
        tenantId,
        razorpaySubscriptionId: id,
        error: error?.error?.description || error?.message || String(error),
      });
    }
  }
}

// The plan an approved self-serve signup starts on: "Starter" when it exists (the name the signup
// form records), else the cheapest active paid plan, else the cheapest active plan.
async function findEntryPlan(db: Db) {
  const starter = await db.subscriptionPlan.findFirst({
    where: { isActive: true, name: { equals: "Starter", mode: "insensitive" } },
  });
  if (starter) return starter;
  const paid = await db.subscriptionPlan.findFirst({
    where: { isActive: true, amount: { gt: 0 } },
    orderBy: { amount: "asc" },
  });
  if (paid) return paid;
  return db.subscriptionPlan.findFirst({ where: { isActive: true }, orderBy: { amount: "asc" } });
}

// H6: self-serve signups are created PENDING with no subscription, and approval only flipped the
// tenant to ACTIVE, so the owner's first login failed with "trial has ended". On approval, a
// tenant that has never had any subscription gets the entry plan: a trial for a paid plan, or the
// free plan itself. Returns what was created, or null when nothing was needed / no plan exists.
export async function ensureStarterSubscription(db: Db, tenantId: string) {
  const existing = await db.tenantSubscription.count({ where: { tenantId } });
  if (existing > 0) return null;

  const plan = await findEntryPlan(db);
  if (!plan) {
    log.error("billing.no_entry_plan", { tenantId });
    return null;
  }

  const now = new Date();
  const isFree = plan.amount <= 0;
  const trialDays = plan.trialDays > 0 ? plan.trialDays : SIGNUP_TRIAL_DAYS;
  const endDate = isFree ? addPlanInterval(now, plan.interval) : addDays(now, trialDays);

  const subscription = await db.tenantSubscription.create({
    data: {
      tenantId,
      planId: plan.id,
      status: isFree ? "ACTIVE" : "TRIAL",
      startDate: now,
      endDate,
      ...(isFree ? {} : { trialStartDate: now, trialEndDate: endDate }),
    },
  });
  await db.tenant.update({ where: { id: tenantId }, data: { subscriptionPlan: plan.name } });
  await db.auditLog.create({
    data: {
      tenantId,
      action: isFree ? "FREE_PLAN_STARTED" : "TRIAL_STARTED",
      details: isFree
        ? `Approved signup started on the ${plan.name} plan.`
        : `Approved signup started a ${trialDays}-day trial of the ${plan.name} plan.`,
    },
  });
  return { subscriptionId: subscription.id, planName: plan.name, status: subscription.status };
}

// Invoice numbers were `INV-<random>-<ms>` with Math.random — unique only by luck (the column is
// @unique, so a collision failed the payment's invoice write). Date prefix + 10 random hex chars.
export function newInvoiceNumber(now: Date = new Date()): string {
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  return `INV-${ymd}-${rand}`;
}
