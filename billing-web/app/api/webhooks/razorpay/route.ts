import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isSimulationMode, verifyRazorpayWebhook } from "@/lib/razorpay";
import { clearSessionStateCache } from "@/lib/auth/nextauth";
import { log } from "@/lib/logger";
import { errorMessage } from "@/lib/utils/errorMessage";
import {
  cancelRazorpaySubscriptionsQuietly,
  newInvoiceNumber,
  supersedeOtherSubscriptions,
} from "@/lib/billing/subscriptionLifecycle";

// Builds the invoice-dedupe filter. Returns null when neither a payment id nor an order id exists
// (nothing to dedupe against) so callers never hit Prisma's "OR needs at least one argument"
// validation error with an empty array.
function buildInvoiceDedupeFilter(
  subscriptionId: string,
  paymentId: string | null,
  orderId: string | null
): { subscriptionId: string; OR: { razorpayPaymentId?: string; razorpayOrderId?: string }[] } | null {
  const conditions = [
    ...(paymentId ? [{ razorpayPaymentId: paymentId }] : []),
    ...(orderId ? [{ razorpayOrderId: orderId }] : []),
  ];
  return conditions.length > 0 ? { subscriptionId, OR: conditions } : null;
}

// The fields of Razorpay's webhook payload this handler reads (everything else is ignored).
interface RazorpaySubscriptionEntity {
  id?: string;
  notes?: Record<string, string | undefined>;
  current_start?: number;
  current_end?: number;
  start_at?: number;
  amount?: number; // not sent by Razorpay; kept for the sandbox simulator's older payloads
  currency?: string;
  order_id?: string;
}
interface RazorpayPaymentEntity {
  id?: string;
  amount?: number;
  currency?: string;
  order_id?: string;
}
interface RazorpayWebhookBody {
  event?: unknown;
  payload?: {
    subscription?: { entity?: RazorpaySubscriptionEntity };
    payment?: { entity?: RazorpayPaymentEntity };
  };
}

const ACCESS_EVENTS = new Set(["subscription.authenticated", "subscription.activated", "subscription.charged"]);

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";

    // S3 guard: this endpoint is intentionally reachable without a session (the signature is the
    // auth), but simulation mode silently accepts ANY payload as valid. In a production deploy
    // with missing/dummy Razorpay keys that would let anyone forge payment events — refuse to
    // run the webhook at all instead.
    if (isSimulationMode && process.env.NODE_ENV === "production") {
      log.error("razorpay_webhook.simulation_in_production");
      return NextResponse.json({ error: "Payment provider not configured" }, { status: 503 });
    }

    const isValid = verifyRazorpayWebhook(rawBody, signature, webhookSecret);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    let payload: RazorpayWebhookBody;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const event: unknown = payload?.event;
    if (typeof event !== "string") {
      return NextResponse.json({ error: "Missing event" }, { status: 400 });
    }

    log.info("razorpay_webhook.received", { event });

    if (!event.startsWith("subscription.")) {
      return NextResponse.json({ received: true });
    }

    const subscriptionObj = payload?.payload?.subscription?.entity;
    const paymentObj = payload?.payload?.payment?.entity ?? null;
    if (!subscriptionObj?.id) {
      return NextResponse.json({ message: "No subscription in payload, ignored" }, { status: 200 });
    }
    const rzpSubId = subscriptionObj.id;
    const notes = subscriptionObj.notes || {};

    const dbSub = await prisma.tenantSubscription.findFirst({
      where: { razorpaySubscriptionId: rzpSubId },
      include: { plan: true }
    });

    if (!dbSub) {
      log.warn("razorpay_webhook.unknown_subscription", { event, razorpaySubscriptionId: rzpSubId });
      return NextResponse.json({ message: "Subscription not found in DB, ignored" }, { status: 200 });
    }

    // The local record is the source of truth for which tenant this belongs to; the notes are only
    // a cross-check (a mismatch means something is badly wrong — never act on it).
    const tenantId = dbSub.tenantId;
    if (notes.tenantId && notes.tenantId !== tenantId) {
      log.error("razorpay_webhook.tenant_mismatch", { event, razorpaySubscriptionId: rzpSubId });
      return NextResponse.json({ message: "Tenant mismatch, ignored" }, { status: 200 });
    }

    // A subscription we already ended (replaced by a newer plan, or cancelled) must never be
    // revived by a late or out-of-order event. If Razorpay still charged it, cancel it again and
    // raise an alert: the customer paid for a plan they no longer have and needs a refund.
    if ((dbSub.status === "CANCELLED" || dbSub.status === "EXPIRED") && ACCESS_EVENTS.has(event)) {
      if (event === "subscription.charged") {
        log.error("billing.charge_on_ended_subscription", {
          tenantId,
          razorpaySubscriptionId: rzpSubId,
          paymentId: paymentObj?.id ?? null,
          amount: typeof paymentObj?.amount === "number" ? paymentObj.amount / 100 : null,
        });
      }
      await cancelRazorpaySubscriptionsQuietly(tenantId, [rzpSubId]);
      return NextResponse.json({ message: "Subscription already ended, ignored" }, { status: 200 });
    }

    const now = new Date();
    const currentEnd = typeof subscriptionObj.current_end === "number" ? new Date(subscriptionObj.current_end * 1000) : null;
    const startAt = typeof subscriptionObj.start_at === "number" ? new Date(subscriptionObj.start_at * 1000) : null;

    const update: {
      status?: string;
      endDate?: Date;
      trialStartDate?: Date;
      trialEndDate?: Date;
      canceledAt?: Date;
      endedAt?: Date;
    } = {};
    let takesOver = false;
    let auditAction: string | null = null;
    let auditDetails = "";

    switch (event) {
      case "subscription.authenticated":
        // Mandate authorised. With a future start_at (first-time subscriber trial) Razorpay will not
        // charge until then, so the tenant is on a trial of this plan meanwhile. Without one,
        // subscription.activated / .charged follow right away and grant access.
        if (startAt && startAt.getTime() > now.getTime() + 60_000) {
          update.status = "TRIAL";
          update.trialStartDate = now;
          update.trialEndDate = startAt;
          update.endDate = startAt;
          takesOver = true;
          auditAction = "TRIAL_STARTED";
          auditDetails = `Razorpay subscription ${rzpSubId} authorised; trial of ${dbSub.plan.name} until ${startAt.toISOString().slice(0, 10)}.`;
        }
        break;

      case "subscription.activated":
        update.status = "ACTIVE";
        if (currentEnd) update.endDate = currentEnd;
        takesOver = true;
        auditAction = "SUBSCRIPTION_ACTIVATED";
        auditDetails = `Razorpay subscription ${rzpSubId} activated.`;
        break;

      case "subscription.charged":
        update.status = "ACTIVE";
        if (currentEnd) update.endDate = currentEnd;
        takesOver = true;
        break;

      case "subscription.pending":
        // Grace period: only a subscription that was actually giving access moves to PAST_DUE.
        if (dbSub.status === "ACTIVE" || dbSub.status === "PAST_DUE") {
          update.status = "PAST_DUE";
          auditAction = "SUBSCRIPTION_PAYMENT_FAILED";
          auditDetails = `Renewal payment failed for subscription ${rzpSubId}. Subscription is in grace period.`;
        }
        break;

      case "subscription.halted":
        if (["ACTIVE", "PAST_DUE", "TRIAL"].includes(dbSub.status)) {
          update.status = "UNPAID"; // Razorpay gave up retrying — access blocked
          auditAction = "SUBSCRIPTION_HALTED";
          auditDetails = `Subscription ${rzpSubId} halted after repeated payment failures. Access suspended.`;
        }
        break;

      case "subscription.cancelled":
        update.status = "CANCELLED";
        update.canceledAt = dbSub.canceledAt ?? now;
        update.endedAt = now;
        auditAction = "SUBSCRIPTION_CANCELLED";
        auditDetails = `Subscription ${rzpSubId} cancelled.`;
        break;

      case "subscription.completed":
        update.status = "EXPIRED";
        update.endedAt = now;
        auditAction = "SUBSCRIPTION_COMPLETED";
        auditDetails = `Subscription ${rzpSubId} completed.`;
        break;
    }

    const razorpayIdsToCancel = await prisma.$transaction(async (tx) => {
      if (event === "subscription.charged") {
        // H8: the amount and order id live on the payment entity (the subscription entity has
        // neither — reading them there wrote NaN invoices). Falls back to the plan price.
        const paymentId: string | null = paymentObj?.id || null;
        const orderId: string | null = paymentObj?.order_id || subscriptionObj.order_id || null;
        const paidPaise =
          typeof paymentObj?.amount === "number" ? paymentObj.amount
          : typeof subscriptionObj.amount === "number" ? subscriptionObj.amount
          : Math.round(dbSub.plan.amount * 100);
        const paid = Math.round(paidPaise) / 100;
        const currency = paymentObj?.currency || subscriptionObj.currency || dbSub.plan.currency || "INR";

        // Idempotency (M1): Razorpay retries delivery until it gets a 2xx, and retries can run
        // concurrently. Without a unique index on the payment id, a check-then-insert can still
        // race, so concurrent deliveries of the same payment are serialised on a transaction-scoped
        // advisory lock before the dedupe check.
        const lockKey = `rzp-charge:${paymentId || orderId || `${rzpSubId}:${subscriptionObj.current_start ?? ""}`}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

        const dedupeFilter = buildInvoiceDedupeFilter(dbSub.id, paymentId, orderId);
        const existingInvoice = dedupeFilter ? await tx.invoice.findFirst({ where: dedupeFilter }) : null;

        if (existingInvoice) {
          log.info("razorpay_webhook.duplicate_charge", { razorpaySubscriptionId: rzpSubId, paymentId });
        } else {
          if (notes.couponCode) {
            // Checkouts before H7 stored a coupon in the notes, but Razorpay never applied it.
            // The invoice records what was actually charged.
            log.warn("billing.coupon_not_applied_by_razorpay", { tenantId, razorpaySubscriptionId: rzpSubId });
          }
          await tx.invoice.create({
            data: {
              tenantId,
              subscriptionId: dbSub.id,
              invoiceNumber: newInvoiceNumber(now),
              amount: paid,
              discountAmount: 0,
              netAmount: paid,
              currency,
              status: "PAID",
              billingDate: now,
              dueDate: now,
              paidAt: now,
              razorpayPaymentId: paymentId,
              razorpayOrderId: orderId,
            }
          });
          await tx.auditLog.create({
            data: {
              tenantId,
              action: "SUBSCRIPTION_RENEWAL_PAID",
              details: `Payment of ₹${paid.toFixed(2)} received for subscription ${rzpSubId}.`
            }
          });
        }
      }

      if (Object.keys(update).length > 0) {
        await tx.tenantSubscription.update({ where: { id: dbSub.id }, data: update });
      }

      if (auditAction) {
        await tx.auditLog.create({ data: { tenantId, action: auditAction, details: auditDetails } });
      }

      // C2: the plan that just started replaces whatever the tenant had before.
      let toCancel: string[] = [];
      if (takesOver) {
        toCancel = await supersedeOtherSubscriptions(tx, tenantId, dbSub.id);
        await tx.tenant.update({ where: { id: tenantId }, data: { subscriptionPlan: dbSub.plan.name } });
      }
      return toCancel;
    });

    await cancelRazorpaySubscriptionsQuietly(tenantId, razorpayIdsToCancel);
    // Access depends on subscription status; apply the change to open sessions now rather than
    // after the session-check cache expires.
    clearSessionStateCache();

    return NextResponse.json({ received: true });
  } catch (error) {
    log.error("razorpay_webhook.failed", { error: errorMessage(error) });
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
