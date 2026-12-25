import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import prisma from '@/lib/prisma';
import { hasPermission } from '@/lib/permissions';
import { invalidatePublicCache } from "@/lib/publicCache";
import { BILL_FOOTER_MAX, checkGstin, isValidUpiId } from '@/lib/onboarding/rules';

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tenantId = session.user.tenantId;

    // Optional: Only allow users with MANAGE_USERS or a specific setting permission to update tenant settings.
    // We'll use MANAGE_USERS for now, which is typically assigned to Owners.
    const isAuthorized = await hasPermission('MANAGE_USERS');
    if (!isAuthorized && session.user.role !== 'SUPERADMIN') {
      return NextResponse.json({ error: 'Forbidden - insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();
    const {
      name, contactPerson, email, phone, address, gstin, website, currency, timezone,
      landmark, city, state, country, postalCode, latitude, longitude,
    } = body;

    // Onboarding: CafeOS is for cafes only, so the business type is no longer edited here (it
    // stays as it is). A changed GSTIN is checked because it is printed on every bill.
    const current = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { gstin: true } });
    const nextGstin = typeof gstin === 'string' ? gstin.trim().toUpperCase() : gstin;
    if (nextGstin && nextGstin !== (current?.gstin ?? '').toUpperCase()) {
      const check = checkGstin(nextGstin);
      if (check.status === 'invalid') {
        return NextResponse.json({ error: `GSTIN: ${check.message}` }, { status: 400 });
      }
    }

    // Bill details on the Shop row (also editable from the mobile app's shop screen).
    const shopData: { upiId?: string | null; footerText?: string | null } = {};
    if ('upiId' in body) {
      const upi = typeof body.upiId === 'string' ? body.upiId.trim() : '';
      if (upi && !isValidUpiId(upi)) {
        return NextResponse.json({ error: 'UPI ID should look like yourcafe@okaxis.' }, { status: 400 });
      }
      shopData.upiId = upi || null;
    }
    if ('footerText' in body) {
      const footer = typeof body.footerText === 'string' ? body.footerText.trim() : '';
      if (footer.length > BILL_FOOTER_MAX) {
        return NextResponse.json({ error: `Keep the bill footer under ${BILL_FOOTER_MAX} characters.` }, { status: 400 });
      }
      shopData.footerText = footer || null;
    }

    // Coerce to a finite number or null — reject garbage rather than 500ing the whole save, and
    // never silently drop a real 0 (equator/prime-meridian) coordinate via `|| null`.
    const toFiniteOrNull = (value: unknown): number | null => {
      if (value === '' || value === null || value === undefined) return null;
      const n = Number(value);
      return Number.isFinite(n) ? n : null;
    };

    const updateData: any = {
      name,
      contactPerson,
      email,
      phone,
      address,
      landmark: landmark || null,
      city: city || null,
      state: state || null,
      country: country || null,
      postalCode: postalCode || null,
      latitude: toFiniteOrNull(latitude),
      longitude: toFiniteOrNull(longitude),
      gstin: nextGstin,
      website: website || null,
      currency: currency || 'INR',
      timezone: timezone || 'Asia/Kolkata',
    };

    const updatedTenant = await prisma.tenant.update({ where: { id: tenantId }, data: updateData });
    if (Object.keys(shopData).length > 0) {
      await prisma.shop.updateMany({ where: { tenantId }, data: shopData });
    }

    // Public storefront/app menu caches (lib/publicCache.ts) must not serve the pre-edit version.
    invalidatePublicCache();
    return NextResponse.json({ message: 'Settings updated successfully', tenant: updatedTenant });
  } catch (error: any) {
    console.error('Settings update error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
