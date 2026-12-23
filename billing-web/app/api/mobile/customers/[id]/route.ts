import prisma from '@/lib/prisma';
import { requireMobileStaff, staffHasPermission } from '@/lib/auth/mobile';
import { isValidPhone, normalizePhone } from '@/lib/utils/phone';
import { corsResponse } from '@/lib/cors';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireMobileStaff(request);
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const existing = await prisma.customer.findFirst({
      where: { id, tenantId: user.tenantId },
    });
    if (!existing) {
      return corsResponse({ error: 'Customer not found' }, { status: 404 });
    }

    const data = await request.json();

    let phone: string | null | undefined = undefined;
    if (data.phone !== undefined) {
      if (data.phone === null || (typeof data.phone === 'string' && !data.phone.trim())) {
        phone = null;
      } else if (typeof data.phone === 'string' && isValidPhone(data.phone)) {
        phone = normalizePhone(data.phone);
      } else {
        return corsResponse({ error: 'Enter a valid 10-digit mobile number' }, { status: 400 });
      }
    }

    // Balance corrections are owner-level (see the POST handler).
    const wantsBalanceChange = data.loyaltyPoints !== undefined || data.totalSpent !== undefined;
    if (wantsBalanceChange && !staffHasPermission(user, 'MANAGE_USERS')) {
      return corsResponse({ error: 'Forbidden: changing loyalty points or total spend requires MANAGE_USERS' }, { status: 403 });
    }
    const loyaltyPoints = data.loyaltyPoints !== undefined ? parseInt(data.loyaltyPoints, 10) : undefined;
    const totalSpent = data.totalSpent !== undefined ? parseFloat(data.totalSpent) : undefined;
    if ((loyaltyPoints !== undefined && (!Number.isFinite(loyaltyPoints) || loyaltyPoints < 0)) ||
        (totalSpent !== undefined && (!Number.isFinite(totalSpent) || totalSpent < 0))) {
      return corsResponse({ error: 'Loyalty points and total spend must be numbers ≥ 0' }, { status: 400 });
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        name: data.name?.trim(),
        phone,
        email: data.email,
        address: data.address,
        loyaltyPoints,
        totalSpent,
        lastPurchaseDate: data.lastPurchaseDate ? new Date(data.lastPurchaseDate) : undefined,
      },
    });

    return corsResponse({ customer });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return corsResponse({ error: 'A customer with this phone number already exists' }, { status: 409 });
    }
    console.error('Mobile customers PUT error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireMobileStaff(request, 'MANAGE_USERS');
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const existing = await prisma.customer.findFirst({
      where: { id, tenantId: user.tenantId },
    });
    if (!existing) {
      return corsResponse({ error: 'Customer not found' }, { status: 404 });
    }

    await prisma.customer.delete({ where: { id } });
    return corsResponse({ success: true });
  } catch (error: any) {
    if (error?.code === 'P2003') {
      return corsResponse({ error: "This customer has sales or orders and can't be deleted" }, { status: 409 });
    }
    console.error('Mobile customers DELETE error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
