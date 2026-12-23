import prisma from '@/lib/prisma';
import { getMobileUserFromAuthHeader } from '@/lib/auth/mobile';
import { corsResponse } from '@/lib/cors';
import { createTransaction, TransactionError } from '@/lib/services/transactions';

export async function GET(request: Request) {
  try {
    const user = await getMobileUserFromAuthHeader(request);
    if (!user || !user.tenantId) {
      return corsResponse({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const skip = (page - 1) * limit;

    // HELD bills are drafts, not completed sales — exclude them from the sales history mobile sees.
    const where = { tenantId: user.tenantId, status: { not: 'HELD' } };

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          items: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.transaction.count({ where }),
    ]);

    return corsResponse({
      transactions,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error: any) {
    console.error('Mobile transactions GET error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const mobileUser = await getMobileUserFromAuthHeader(request);
    if (!mobileUser || !mobileUser.tenantId) {
      return corsResponse({ error: 'Unauthorized' }, { status: 401 });
    }

    // Permissions come from the user lookup getMobileUserFromAuthHeader already did.
    const permissions = mobileUser.permissions;

    const body = await request.json();

    const transaction = await createTransaction({
      tenantId: mobileUser.tenantId as string,
      userId: mobileUser.id as string,
      role: mobileUser.role as string,
      permissions,
      items: body.items,
      discount: body.discount,
      taxAmount: body.taxAmount,
      paymentMethod: body.paymentMethod,
      amountReceived: body.amountReceived,
      changeAmount: body.changeAmount,
      customerId: body.customerId,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      notes: body.notes,
      // Retries of one checkout attempt must not create a second sale (same contract as the web POS).
      idempotencyKey: request.headers.get('idempotency-key') || body.idempotencyKey || null,
    });

    return corsResponse({ transaction }, { status: 201 });
  } catch (error: any) {
    if (error instanceof TransactionError) {
      return corsResponse({ error: error.message }, { status: error.status });
    }
    console.error('Mobile transactions POST error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
