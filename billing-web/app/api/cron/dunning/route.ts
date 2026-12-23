import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendEmail, EmailTemplates } from '@/lib/mail';
import { isAuthorizedCronRequest } from '@/lib/cronAuth';
import { clearSessionStateCache } from '@/lib/auth/nextauth';
import { log } from '@/lib/logger';
import { errorMessage } from '@/lib/utils/errorMessage';

// Dunning for manually-settled invoices (superadmin-created plans, bank transfer). Razorpay runs
// its own retries for card/UPI subscriptions and tells us through the webhook.
//
// C3: this used to chase every PENDING invoice on its first run, including the invoice a new
// tenant gets at signup for a trial that hadn't ended, and moved trial subscriptions to PAST_DUE
// and then UNPAID (locking the tenant out mid-trial). It now only acts on invoices past their due
// date, never changes a TRIAL subscription, and stops after the final attempt instead of
// re-suspending (and re-logging) the same invoice every day.
const MAX_ATTEMPTS = 3;
const RETRY_INTERVAL_DAYS = 3;
// Invoices written before dueDate was set count as due a week after they were created.
const LEGACY_GRACE_DAYS = 7;
// Older than this needs a person, not an automatic suspension.
const MAX_OVERDUE_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  try {
    if (!isAuthorizedCronRequest(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - MAX_OVERDUE_DAYS * DAY_MS);
    const legacyDueBefore = new Date(now.getTime() - LEGACY_GRACE_DAYS * DAY_MS);

    const overdueInvoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['PENDING', 'FAILED'] },
        netAmount: { gt: 0 },
        failedPaymentAttempts: { lt: MAX_ATTEMPTS },
        AND: [
          {
            OR: [
              { dueDate: { lte: now, gte: windowStart } },
              { dueDate: null, createdAt: { lte: legacyDueBefore, gte: windowStart } },
            ],
          },
          { OR: [{ nextRetryDate: null }, { nextRetryDate: { lte: now } }] },
        ],
      },
      include: {
        tenant: { select: { id: true, name: true, email: true } },
        subscription: { select: { id: true, status: true } },
      },
      take: 500,
    });

    let processedCount = 0;
    let suspendedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const invoice of overdueInvoices) {
      try {
        // A trial is never suspended by dunning; its invoice is due when the trial ends, and the
        // trial simply expiring already removes access.
        if (invoice.subscription?.status === 'TRIAL') {
          skippedCount++;
          continue;
        }

        const attempts = invoice.failedPaymentAttempts + 1;
        const isFinal = attempts >= MAX_ATTEMPTS;

        await prisma.$transaction(async (tx) => {
          // Compare-and-set on the attempt count, so two overlapping cron runs can't both count
          // the same attempt.
          const claimed = await tx.invoice.updateMany({
            where: { id: invoice.id, failedPaymentAttempts: invoice.failedPaymentAttempts, status: { in: ['PENDING', 'FAILED'] } },
            data: {
              status: 'FAILED',
              failedPaymentAttempts: attempts,
              nextRetryDate: isFinal ? null : new Date(now.getTime() + RETRY_INTERVAL_DAYS * DAY_MS),
            },
          });
          if (claimed.count === 0) return;

          if (invoice.subscriptionId) {
            if (isFinal) {
              // UNPAID only from a status that was giving access; markInvoiceAsPaid reactivates it.
              const suspended = await tx.tenantSubscription.updateMany({
                where: { id: invoice.subscriptionId, status: { in: ['ACTIVE', 'PAST_DUE'] } },
                data: { status: 'UNPAID' },
              });
              if (suspended.count > 0) {
                await tx.auditLog.create({
                  data: {
                    tenantId: invoice.tenantId,
                    action: 'SUBSCRIPTION_SUSPENDED',
                    details: `Subscription suspended after ${MAX_ATTEMPTS} reminders for unpaid invoice #${invoice.invoiceNumber}.`,
                  },
                });
              }
            } else {
              await tx.tenantSubscription.updateMany({
                where: { id: invoice.subscriptionId, status: 'ACTIVE' },
                data: { status: 'PAST_DUE' },
              });
            }
          }
        });

        if (isFinal) {
          suspendedCount++;
        } else {
          processedCount++;
          if (invoice.tenant.email) {
            await sendEmail({
              to: invoice.tenant.email,
              subject: `Action Required: Payment Overdue (Reminder ${attempts}/${MAX_ATTEMPTS})`,
              html: EmailTemplates.PaymentFailed(invoice.tenant.name, invoice.invoiceNumber, attempts),
            });
          }
        }
      } catch (error) {
        // One bad invoice must not stop the rest of the run.
        failedCount++;
        log.error('cron.dunning.invoice_failed', { invoiceId: invoice.id, error: errorMessage(error) });
      }
    }

    if (processedCount > 0 || suspendedCount > 0) clearSessionStateCache();

    log.info('cron.dunning.completed', { processed: processedCount, suspended: suspendedCount, skipped: skippedCount, failed: failedCount });
    return NextResponse.json({
      success: failedCount === 0,
      processed: processedCount,
      suspended: suspendedCount,
      skipped: skippedCount,
      failed: failedCount,
    });
  } catch (error) {
    log.error('cron.dunning.failed', { error: errorMessage(error) });
    return NextResponse.json({ success: false, error: 'Dunning run failed' }, { status: 500 });
  }
}
