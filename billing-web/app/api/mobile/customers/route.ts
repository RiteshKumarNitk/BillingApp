import prisma from '@/lib/prisma';
import { requireMobileStaff, staffHasPermission } from '@/lib/auth/mobile';
import { isValidPhone, normalizePhone } from '@/lib/utils/phone';
import { corsResponse } from '@/lib/cors';

export async function GET(request: Request) {
  try {
    const auth = await requireMobileStaff(request);
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const skip = (page - 1) * limit;

    let where: any = { tenantId: user.tenantId };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ];
    }

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { createdDate: 'desc' },
        skip,
        take: limit,
      }),
      prisma.customer.count({ where }),
    ]);

    return corsResponse({
      customers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error('Mobile customers GET error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireMobileStaff(request);
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const data = await request.json();
    if (!data.name) {
      return corsResponse({ error: 'Customer name is required' }, { status: 400 });
    }

    // Same phone rule as POS checkout, so the app and the counter don't create two CRM rows for
    // one person ("+91 98765 43210" vs "9876543210").
    let phone: string | null = null;
    if (typeof data.phone === 'string' && data.phone.trim()) {
      if (!isValidPhone(data.phone)) {
        return corsResponse({ error: 'Enter a valid 10-digit mobile number' }, { status: 400 });
      }
      phone = normalizePhone(data.phone);
    }

    // Opening balances (loyalty points / lifetime spend) are owner-level: letting any cashier set
    // them would let them grant points and redeem them at the counter.
    const canSetBalances = staffHasPermission(user, 'MANAGE_USERS');

    const customer = await prisma.customer.create({
      data: {
        name: data.name.trim(),
        phone,
        email: data.email || null,
        address: data.address || null,
        loyaltyPoints: canSetBalances ? Math.max(0, parseInt(data.loyaltyPoints) || 0) : 0,
        totalSpent: canSetBalances ? Math.max(0, parseFloat(data.totalSpent) || 0) : 0,
        lastPurchaseDate: data.lastPurchaseDate ? new Date(data.lastPurchaseDate) : null,
        tenant: { connect: { id: user.tenantId } },
      },
    });

    return corsResponse({ customer }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return corsResponse({ error: 'A customer with this phone number already exists' }, { status: 409 });
    }
    console.error('Mobile customers POST error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
