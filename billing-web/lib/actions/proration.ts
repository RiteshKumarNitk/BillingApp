"use server";

import { runAction, UserError } from '@/lib/actionResult';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { revalidatePath } from 'next/cache';
import { clearSessionStateCache } from '@/lib/auth/nextauth';
import {
  addPlanInterval,
  cancelRazorpaySubscriptionsQuietly,
  supersedeOtherSubscriptions,
} from '@/lib/billing/subscriptionLifecycle';

function calculateDaysDifference(startDate: Date, endDate: Date) {
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Billing/proration actions are owner-level: any staff session could otherwise switch the
// tenant's plan, generate invoices, or (via an arbitrary tenantId) touch another tenant's
// subscription. Superadmins may act on any tenant; tenant users only on their own.
async function requireOwnerOrSuperAdmin(tenantId?: string) {
  const session = await getServerSession(authOptions);
  if (!session) throw new UserError("Unauthorized");
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERADMIN") {
    throw new UserError("Forbidden: Only the store owner can change the subscription plan");
  }
  if (tenantId !== undefined && session.user.role !== "SUPERADMIN" && tenantId !== session.user.tenantId) {
    throw new UserError("Forbidden: You can only manage your own tenant's subscription");
  }
  return session;
}

export async function calculateProration(tenantId: string, newPlanId: string) {
  await requireOwnerOrSuperAdmin(tenantId);

  const currentSubscription = await prisma.tenantSubscription.findFirst({
    where: { tenantId, status: 'ACTIVE' },
    include: { plan: true },
    orderBy: { createdAt: 'desc' }
  });

  const newPlan = await prisma.subscriptionPlan.findUnique({
    where: { id: newPlanId }
  });

  if (!newPlan) throw new UserError("Target plan not found");

  if (!currentSubscription) {
    // No active subscription, full price
    return {
      proratedAmount: newPlan.amount,
      unusedValue: 0,
      newPlanAmount: newPlan.amount,
      daysRemaining: 0,
      isUpgrade: true
    };
  }

  const today = new Date();
  
  if (today >= currentSubscription.endDate) {
    return {
      proratedAmount: newPlan.amount,
      unusedValue: 0,
      newPlanAmount: newPlan.amount,
      daysRemaining: 0,
      isUpgrade: newPlan.amount > currentSubscription.plan.amount
    };
  }

  // Calculate total days in current cycle
  const totalDays = calculateDaysDifference(currentSubscription.startDate, currentSubscription.endDate);
  
  // Calculate remaining days
  const remainingDays = calculateDaysDifference(today, currentSubscription.endDate);

  // Calculate value per day of current plan
  const valuePerDay = currentSubscription.plan.amount / totalDays;
  
  // Unused value of current plan
  const unusedValue = valuePerDay * remainingDays;

  // New plan value for remaining days (if we want to just charge for the rest of the cycle)
  // Or just start a new cycle and apply credit. Let's start a new cycle and apply credit.
  const newPlanAmount = newPlan.amount;
  
  const proratedAmount = Math.max(0, newPlanAmount - unusedValue);

  return {
    proratedAmount: Number(proratedAmount.toFixed(2)),
    unusedValue: Number(unusedValue.toFixed(2)),
    newPlanAmount: Number(newPlanAmount.toFixed(2)),
    daysRemaining: remainingDays,
    isUpgrade: newPlan.amount > currentSubscription.plan.amount
  };
}

// C2: this used to end the current subscription and create the new one as PENDING with a PENDING
// invoice that nothing could pay — the tenant lost access on the spot, the old Razorpay
// subscription kept billing, and the promised proration credit was never charged or refunded.
// Paid plans now always go through createCheckoutSession (Razorpay confirms the payment, then the
// webhook retires the old plan). This action only handles switching to a free plan.
async function changeSubscriptionPlanImpl(tenantId: string, newPlanId: string) {
  await requireOwnerOrSuperAdmin(tenantId);

  const newPlan = await prisma.subscriptionPlan.findUnique({
    where: { id: newPlanId }
  });
  if (!newPlan || !newPlan.isActive) throw new UserError("This plan is no longer available");
  if (newPlan.amount > 0) {
    throw new UserError("Paid plans are started through checkout so the payment is confirmed first.");
  }

  const now = new Date();
  const razorpayIdsToCancel = await prisma.$transaction(async (tx) => {
    const created = await tx.tenantSubscription.create({
      data: {
        tenantId,
        planId: newPlan.id,
        status: "ACTIVE",
        startDate: now,
        endDate: addPlanInterval(now, newPlan.interval),
      }
    });
    const toCancel = await supersedeOtherSubscriptions(tx, tenantId, created.id);
    await tx.tenant.update({
      where: { id: tenantId },
      data: { subscriptionPlan: newPlan.name }
    });
    await tx.auditLog.create({
      data: { tenantId, action: "PLAN_CHANGED", details: `Switched to the free ${newPlan.name} plan.` }
    });
    return toCancel;
  });

  // The paid plan this replaces must stop billing at Razorpay too.
  await cancelRazorpaySubscriptionsQuietly(tenantId, razorpayIdsToCancel);
  clearSessionStateCache();
  revalidatePath("/settings/billing");
  return true;
}

export async function changeSubscriptionPlan(tenantId: string, newPlanId: string) {
  return runAction("billing.change_plan", () => changeSubscriptionPlanImpl(tenantId, newPlanId));
}
