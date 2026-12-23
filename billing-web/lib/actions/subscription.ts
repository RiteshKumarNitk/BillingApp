"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import razorpayClient, { isSimulationMode, assertRazorpayConfigured } from "@/lib/razorpay";
import { revalidatePath } from "next/cache";
import { sendEmail, EmailTemplates } from "@/lib/mail";
import { clearSessionStateCache } from "@/lib/auth/nextauth";
import { log } from "@/lib/logger";
import { runAction, UserError } from "@/lib/actionResult";
import {
  addDays,
  addPlanInterval,
  cancelRazorpaySubscriptionsQuietly,
  hasUsedTrialOrPaid,
  newInvoiceNumber,
  periodAfterManualPayment,
  supersedeOtherSubscriptions,
} from "@/lib/billing/subscriptionLifecycle";

// Ensure the caller is authenticated AND the tenant's owner/administrator (or a superadmin).
// Billing/subscription actions mutate the tenant's plan and payment state — ordinary staff with
// a valid session must not be able to cancel the subscription or start checkout sessions.
async function requireAuth() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    throw new UserError("Unauthorized: Authentication required");
  }
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERADMIN") {
    throw new UserError("Forbidden: Only the store owner can manage billing");
  }
  return session;
}

// Ensure the caller is a Super Admin
async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPERADMIN") {
    throw new UserError("Unauthorized: Superadmin access required");
  }
  return session;
}

// Create a subscription checkout session (Razorpay)
//
// Also the only way to move to a paid plan (C2): the tenant's current subscription keeps working
// until Razorpay confirms the new one (subscription.activated / .charged), and the webhook then
// ends the old one here and at Razorpay. A zero-amount result (free plan, or a 100%-off coupon)
// activates immediately without Razorpay.
async function createCheckoutSessionImpl(planId: string, couponCode?: string) {
  // S3: refuse to run the billing flow in simulation mode when deployed to production.
  assertRazorpayConfigured();
  const session = await requireAuth();
  const tenantId = session.user.tenantId;

  // 1. Fetch Plan — a retired plan can no longer be bought (L7).
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId }
  });
  if (!plan || !plan.isActive) throw new UserError("This plan is no longer available");

  // 2. Validate Coupon if provided — a supplied-but-invalid code is a hard error, never a silent
  // "no discount" (M2).
  let discountAmount = 0;
  let coupon = null;
  if (couponCode && couponCode.trim() !== "") {
    coupon = await prisma.coupon.findUnique({
      where: { code: couponCode.trim().toUpperCase() }
    });
    if (!coupon || !coupon.isActive) {
      throw new UserError("Invalid or inactive coupon code");
    }
    if (coupon.expiryDate && coupon.expiryDate < new Date()) {
      throw new UserError("Coupon has expired");
    }
    if (coupon.maxRedemptions && coupon.redemptions >= coupon.maxRedemptions) {
      throw new UserError("Coupon redemption limit reached");
    }
    if (coupon.discountType === "PERCENTAGE") {
      discountAmount = (plan.amount * coupon.discountValue) / 100;
    } else {
      discountAmount = coupon.discountValue;
    }
  }

  discountAmount = Math.min(plan.amount, Math.round(discountAmount * 100) / 100);
  const finalAmount = Math.max(0, Math.round((plan.amount - discountAmount) * 100) / 100);

  // H7: Razorpay charges the plan price; a partial discount would only have been written on our
  // invoice while the card was charged in full. Until Razorpay Offers are set up for coupons, a
  // coupon can only be used when it covers the whole price.
  if (coupon && finalAmount > 0) {
    throw new UserError("This coupon can't be used with online payment yet. Contact support and we'll apply it to your account.");
  }

  const trialEligible = plan.trialDays > 0 && !(await hasUsedTrialOrPaid(tenantId));
  const now = new Date();

  // 3a. Nothing to charge: a free plan, a free-trial plan, or a fully covered coupon.
  if (finalAmount === 0) {
    const isTrialPlan = plan.amount === 0 && plan.trialDays > 0;
    if (isTrialPlan && !trialEligible) {
      throw new UserError("Your free trial has already been used. Please choose a paid plan.");
    }
    const endDate = isTrialPlan ? addDays(now, plan.trialDays) : addPlanInterval(now, plan.interval);

    const { subscription, razorpayIdsToCancel } = await prisma.$transaction(async (tx) => {
      // Coupon redemption counted atomically against the cap (count === 1), so two tenants can't
      // both take the last redemption.
      if (coupon) {
        const redeemed = await tx.coupon.updateMany({
          where: { id: coupon.id, ...(coupon.maxRedemptions ? { redemptions: { lt: coupon.maxRedemptions } } : {}) },
          data: { redemptions: { increment: 1 } },
        });
        if (redeemed.count !== 1) {
          throw new UserError("Coupon redemption limit reached");
        }
      }

      const created = await tx.tenantSubscription.create({
        data: {
          tenantId,
          planId,
          status: isTrialPlan ? "TRIAL" : "ACTIVE",
          startDate: now,
          endDate,
          ...(isTrialPlan ? { trialStartDate: now, trialEndDate: endDate } : {}),
        },
      });

      if (coupon) {
        await tx.invoice.create({
          data: {
            tenantId,
            subscriptionId: created.id,
            invoiceNumber: newInvoiceNumber(),
            amount: plan.amount,
            discountAmount,
            netAmount: 0,
            currency: plan.currency || "INR",
            status: "PAID",
            paidAt: now,
            dueDate: now,
            couponId: coupon.id,
          },
        });
      }

      const toCancel = await supersedeOtherSubscriptions(tx, tenantId, created.id);
      await tx.tenant.update({ where: { id: tenantId }, data: { subscriptionPlan: plan.name } });
      await tx.auditLog.create({
        data: {
          tenantId,
          action: isTrialPlan ? "TRIAL_STARTED" : "PLAN_ACTIVATED",
          details: isTrialPlan
            ? `Started free trial for ${plan.name} plan (${plan.trialDays} days).`
            : `Switched to the ${plan.name} plan${coupon ? ` with coupon ${coupon.code}` : ""}.`,
        },
      });
      return { subscription: created, razorpayIdsToCancel: toCancel };
    });

    await cancelRazorpaySubscriptionsQuietly(tenantId, razorpayIdsToCancel);
    clearSessionStateCache();
    revalidatePath("/settings/billing");

    return {
      subscriptionId: subscription.id,
      checkoutUrl: `/settings/billing/checkout?success=true`,
      razorpaySubscriptionId: null,
      isTrial: isTrialPlan,
      isSimulation: isSimulationMode
    };
  }

  // 3b. Paid: create the Razorpay subscription; the customer pays on Razorpay's hosted page.
  let rzpSubscriptionId: string | null = null;
  let shortUrl = `/settings/billing/checkout?success=true`;
  try {
    let rzpPlanId = plan.razorpayPlanId;
    if (!rzpPlanId) {
      const rzpPlan = await razorpayClient.plans.create({
        period: plan.interval === "YEARLY" ? "yearly" : "monthly",
        interval: 1,
        item: {
          name: plan.name,
          amount: Math.round(plan.amount * 100), // in paise
          currency: plan.currency,
          description: plan.description || ""
        }
      });
      rzpPlanId = rzpPlan.id;
      await prisma.subscriptionPlan.update({
        where: { id: plan.id },
        data: { razorpayPlanId: rzpPlanId }
      });
    }

    // First-time subscribers get the plan's trial: Razorpay authorises the mandate now and starts
    // charging at start_at. The webhook's subscription.authenticated marks the trial locally.
    const trialEndTimestamp = trialEligible
      ? Math.floor(addDays(now, plan.trialDays).getTime() / 1000)
      : undefined;

    const rzpSub = await razorpayClient.subscriptions.create({
      plan_id: rzpPlanId!,
      total_count: plan.interval === "YEARLY" ? 12 : 36,
      quantity: 1,
      customer_notify: 1,
      start_at: trialEndTimestamp,
      notes: { tenantId }
    });

    rzpSubscriptionId = rzpSub.id;
    shortUrl = rzpSub.short_url || shortUrl;
  } catch (error: any) {
    log.error("billing.razorpay_subscription_create_failed", {
      tenantId,
      planId,
      error: error?.error?.description || error?.message || String(error),
    });
    throw new UserError("Couldn't start the payment with Razorpay. Please try again in a minute.");
  }

  // Local record stays UNPAID (no access) until Razorpay confirms it; the current plan, if any,
  // is untouched until then.
  const subscription = await prisma.tenantSubscription.create({
    data: {
      tenantId,
      planId,
      status: "UNPAID",
      razorpaySubscriptionId: rzpSubscriptionId,
      startDate: now,
      endDate: addPlanInterval(now, plan.interval),
    }
  });

  revalidatePath("/settings/billing");

  return {
    subscriptionId: subscription.id,
    checkoutUrl: shortUrl,
    razorpaySubscriptionId: rzpSubscriptionId,
    isTrial: false,
    isSimulation: isSimulationMode
  };
}

// Cancel a subscription (immediate vs end-of-cycle)
async function cancelSubscriptionImpl(subscriptionId: string, cancelAtPeriodEnd: boolean) {
  // S3: refuse to run the billing flow in simulation mode when deployed to production.
  assertRazorpayConfigured();
  const session = await requireAuth();
  const tenantId = session.user.tenantId;

  const sub = await prisma.tenantSubscription.findUnique({
    where: { id: subscriptionId, tenantId }
  });

  if (!sub) throw new UserError("Subscription not found");

  if (sub.razorpaySubscriptionId) {
    try {
      await razorpayClient.subscriptions.cancel(sub.razorpaySubscriptionId, cancelAtPeriodEnd);
    } catch (e: any) {
      console.error("Razorpay subscription cancellation failed:", e);
      throw new UserError(`Failed to cancel in billing gateway: ${e.message || e}`);
    }
  }

  if (cancelAtPeriodEnd) {
    await prisma.tenantSubscription.update({
      where: { id: subscriptionId },
      data: {
        cancelAtPeriodEnd: true,
        canceledAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        action: "SUBSCRIPTION_CANCEL_SCHEDULED",
        details: `Cancelled subscription scheduled at the end of the billing cycle.`
      }
    });
  } else {
    // Immediate cancellation
    await prisma.tenantSubscription.update({
      where: { id: subscriptionId },
      data: {
        status: "CANCELLED",
        cancelAtPeriodEnd: false,
        canceledAt: new Date(),
        endedAt: new Date()
      }
    });

    // Reset tenant plan back to the entry tier
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionPlan: "Starter"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        action: "SUBSCRIPTION_CANCELLED_IMMEDIATE",
        details: `Subscription cancelled immediately.`
      }
    });
  }

  revalidatePath("/settings/billing");
  return true;
}

// Apply a Coupon Code to check validity and discount value
async function applyCouponImpl(code: string, planId: string) {
  await requireAuth();

  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId }
  });
  if (!plan) throw new UserError("Plan not found");

  const coupon = await prisma.coupon.findUnique({
    where: { code: code.trim().toUpperCase() }
  });

  if (!coupon || !coupon.isActive) {
    throw new UserError("Invalid or inactive coupon code");
  }

  if (coupon.expiryDate && coupon.expiryDate < new Date()) {
    throw new UserError("Coupon has expired");
  }

  if (coupon.maxRedemptions && coupon.redemptions >= coupon.maxRedemptions) {
    throw new UserError("Coupon redemption limit reached");
  }

  let discountAmount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discountAmount = (plan.amount * coupon.discountValue) / 100;
  } else {
    discountAmount = coupon.discountValue;
  }

  const finalAmount = Math.max(0, plan.amount - discountAmount);

  return {
    valid: true,
    discountAmount,
    finalAmount,
    couponId: coupon.id,
    code: coupon.code
  };
}

export async function validateCouponByPlanName(code: string, planName: string) {
  await requireSuperAdmin();

  const plan = await prisma.subscriptionPlan.findFirst({
    where: { name: planName }
  });
  if (!plan) throw new UserError("Plan not found");

  const coupon = await prisma.coupon.findUnique({
    where: { code: code.trim().toUpperCase() }
  });

  if (!coupon || !coupon.isActive) {
    throw new UserError("Invalid or inactive coupon code");
  }

  if (coupon.expiryDate && coupon.expiryDate < new Date()) {
    throw new UserError("Coupon has expired");
  }

  if (coupon.maxRedemptions && coupon.redemptions >= coupon.maxRedemptions) {
    throw new UserError("Coupon redemption limit reached");
  }

  let discountAmount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discountAmount = (plan.amount * coupon.discountValue) / 100;
  } else {
    discountAmount = coupon.discountValue;
  }

  const finalAmount = Math.max(0, plan.amount - discountAmount);

  return {
    valid: true,
    discountAmount,
    finalAmount,
    originalAmount: plan.amount,
    code: coupon.code
  };
}

// Superadmin records a payment received outside Razorpay. Returns its errors (M12) and, H12,
// restores access: see periodAfterManualPayment for how the subscription's period moves.
export async function markInvoiceAsPaid(invoiceId: string) {
  return runAction("billing.mark_invoice_paid", () => markInvoiceAsPaidImpl(invoiceId));
}

async function markInvoiceAsPaidImpl(invoiceId: string): Promise<{ reactivated: boolean; endDate: Date | null }> {
  await requireSuperAdmin();

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      subscription: { include: { plan: { select: { interval: true } } } },
      tenant: { select: { id: true, name: true, email: true } },
    },
  });

  if (!invoice) throw new UserError("Invoice not found");
  if (invoice.status === 'PAID') throw new UserError("Invoice is already paid");

  const now = new Date();
  const outcome = await prisma.$transaction(async (tx) => {
    // Conditional on the status still being unpaid, so a double click (or two superadmins) can't
    // settle it twice and extend the period twice.
    const settled = await tx.invoice.updateMany({
      where: { id: invoiceId, status: { not: 'PAID' } },
      data: { status: 'PAID', paidAt: now, nextRetryDate: null },
    });
    if (settled.count === 0) throw new UserError("Invoice is already paid");

    const sub = invoice.subscription;
    const next = sub ? periodAfterManualPayment(sub, sub.plan.interval, now) : null;
    if (!sub || !next) return { reactivated: false, endDate: null };

    // A payment for an older subscription must not take over from a newer one that is live.
    const otherLive = await tx.tenantSubscription.count({
      where: {
        tenantId: invoice.tenantId,
        id: { not: sub.id },
        status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] },
        createdAt: { gt: sub.createdAt },
        endDate: { gte: now },
      },
    });
    if (otherLive > 0) return { reactivated: false, endDate: null };

    await tx.tenantSubscription.update({
      where: { id: sub.id },
      data: { status: next.status, startDate: next.startDate, endDate: next.endDate },
    });
    await tx.auditLog.create({
      data: {
        tenantId: invoice.tenantId,
        action: 'INVOICE_MARKED_PAID',
        details: `Invoice ${invoice.invoiceNumber} marked paid by a superadmin; subscription ${sub.id} ${sub.status} → ACTIVE until ${next.endDate.toISOString().slice(0, 10)}.`,
      },
    });
    return { reactivated: true, endDate: next.endDate };
  });

  if (outcome.reactivated) clearSessionStateCache();

  // sendEmail logs and swallows its own failures; the payment is recorded either way.
  if (invoice.tenant.email) {
    await sendEmail({
      to: invoice.tenant.email,
      subject: `Payment Received - Invoice #${invoice.invoiceNumber}`,
      html: EmailTemplates.InvoicePaid(invoice.tenant.name, invoice.invoiceNumber, invoice.netAmount)
    });
  }

  revalidatePath('/tenants');
  revalidatePath(`/tenants/${invoice.tenantId}`);
  return outcome;
}

// Super Admin actions for managing plans
export async function createSubscriptionPlan(data: any) {
  await requireSuperAdmin();

  if (!data.name || data.amount === undefined || !data.interval) {
    throw new UserError("Missing required fields (name, amount, interval)");
  }

  const plan = await prisma.subscriptionPlan.create({
    data: {
      name: data.name,
      description: data.description || null,
      amount: parseFloat(data.amount),
      interval: data.interval, // "MONTHLY" or "YEARLY"
      trialDays: parseInt(data.trialDays) || 0,
      maxProducts: parseInt(data.maxProducts) || -1,
      maxUsers: parseInt(data.maxUsers) || -1,
      maxTransactions: parseInt(data.maxTransactions) || -1,
      maxTables: parseInt(data.maxTables) || -1,
      allowedThemes: Array.isArray(data.allowedThemes) ? data.allowedThemes : [],
      isActive: data.isActive !== false
    }
  });

  revalidatePath("/admin/plans");
  return plan;
}

export async function updateSubscriptionPlan(id: string, data: any) {
  await requireSuperAdmin();

  const plan = await prisma.subscriptionPlan.update({
    where: { id },
    data: {
      name: data.name,
      description: data.description || null,
      amount: parseFloat(data.amount),
      interval: data.interval,
      trialDays: parseInt(data.trialDays) || 0,
      maxProducts: parseInt(data.maxProducts) || -1,
      maxUsers: parseInt(data.maxUsers) || -1,
      maxTransactions: parseInt(data.maxTransactions) || -1,
      maxTables: parseInt(data.maxTables) || -1,
      allowedThemes: Array.isArray(data.allowedThemes) ? data.allowedThemes : [],
      isActive: data.isActive !== false
    }
  });

  revalidatePath("/admin/plans");
  return plan;
}

export async function deleteSubscriptionPlan(id: string) {
  await requireSuperAdmin();
  
  // Verify if it's safe to delete (e.g. no active subscriptions)
  const activeSubs = await prisma.tenantSubscription.count({
    where: { planId: id, status: { in: ["ACTIVE", "TRIAL"] } }
  });

  if (activeSubs > 0) {
    throw new UserError("Cannot delete plan. There are active subscriptions using this plan.");
  }

  await prisma.subscriptionPlan.delete({
    where: { id }
  });

  revalidatePath("/admin/plans");
  return true;
}

// Super Admin actions for managing coupons
export async function createCoupon(data: any) {
  await requireSuperAdmin();

  if (!data.code || !data.discountType || data.discountValue === undefined) {
    throw new UserError("Missing required fields (code, discountType, discountValue)");
  }

  const coupon = await prisma.coupon.create({
    data: {
      code: data.code.trim().toUpperCase(),
      discountType: data.discountType, // "PERCENTAGE" or "FIXED"
      discountValue: parseFloat(data.discountValue),
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      maxRedemptions: data.maxRedemptions ? parseInt(data.maxRedemptions) : null,
      isActive: data.isActive !== false
    }
  });

  revalidatePath("/admin/coupons");
  return coupon;
}

export async function toggleCouponStatus(id: string) {
  await requireSuperAdmin();

  const coupon = await prisma.coupon.findUnique({ where: { id } });
  if (!coupon) throw new UserError("Coupon not found");

  const updated = await prisma.coupon.update({
    where: { id },
    data: { isActive: !coupon.isActive }
  });

  revalidatePath("/admin/coupons");
  return updated;
}

// M12: tenant-facing billing actions return their errors ("coupon expired", "plan no longer
// available", "this coupon can't be used with online payment yet") instead of throwing them,
// because production Next.js masks a thrown error's message.
export async function createCheckoutSession(planId: string, couponCode?: string) {
  return runAction("billing.checkout", () => createCheckoutSessionImpl(planId, couponCode));
}

export async function cancelSubscription(subscriptionId: string, cancelAtPeriodEnd: boolean) {
  return runAction("billing.cancel", () => cancelSubscriptionImpl(subscriptionId, cancelAtPeriodEnd));
}

export async function applyCoupon(code: string, planId: string) {
  return runAction("billing.apply_coupon", () => applyCouponImpl(code, planId));
}
