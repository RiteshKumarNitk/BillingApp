import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isAuthorizedCronRequest } from '@/lib/cronAuth';
import { log } from '@/lib/logger';

// Resets every AUTO_REFILL product's stock back to its configured autoRefillQuantity once per
// day — meant to run once daily, before opening (see the runbook §4 for a schedule). No per-tenant
// timezone awareness yet: "start of day" only needs to be approximately right for a daily reset.
//
// One UPDATE for all products (Checkpoint 4): the previous version issued one query per product,
// all at once, which for a large catalogue queued thousands of statements on a 5-connection pool
// and could leave some products refilled and others not. A single statement is atomic and cheap.
// Negative refill quantities are skipped (the stock CHECK constraint would reject them anyway).
export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const refilled = await prisma.$executeRaw`
      UPDATE "Product"
      SET "stock" = "autoRefillQuantity", "updatedAt" = now()
      WHERE "inventoryMode" = 'AUTO_REFILL'
        AND "autoRefillQuantity" IS NOT NULL
        AND "autoRefillQuantity" >= 0`;

    log.info('cron.auto_refill.completed', { refilled });
    return NextResponse.json({ success: true, refilled });
  } catch (error) {
    // Details go to the log only; the caller (a scheduler) gets a generic failure.
    log.error('cron.auto_refill.failed', { error });
    return NextResponse.json({ success: false, error: 'Auto-refill failed' }, { status: 500 });
  }
}
