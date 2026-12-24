import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { getCustomerIdFromAuthHeader } from '@/lib/auth/customer-mobile';
import { requireMobileStaff, type StaffMobileUser } from '@/lib/auth/mobile';

// Who may do what in Discover:
//   - anyone (guests too) can browse the feed, cafe profiles and reviews
//   - a signed-in customer (customer app token) can like, save, review and report
//   - the cafe owner (staff app token, role ADMIN) manages their own cafe's posts
// The tenant always comes from the owner's token, never from the request.

// Same rule as the cafe list in the app (app/api/mobile/customer/cafes): only active cafes with a
// website are shown, so every post links to a cafe the app can open.
export const listedCafeWhere = {
  status: 'ACTIVE',
  businessType: 'CAFE',
  websiteSettings: { isNot: null },
} as const;

type Failure = { ok: false; response: ReturnType<typeof corsResponse> };

// Feed and profile reads: a bad or expired token just means "browse as a guest" (no 401, which
// would make the app try to refresh the token and sign the customer out).
export async function optionalCustomerId(request: Request): Promise<string | null> {
  try {
    return await getCustomerIdFromAuthHeader(request);
  } catch {
    return null;
  }
}

export async function requireCustomer(request: Request): Promise<{ ok: true; customerId: string } | Failure> {
  const customerId = await optionalCustomerId(request);
  if (!customerId) return { ok: false, response: corsResponse({ error: 'Please sign in to continue.' }, { status: 401 }) };
  return { ok: true, customerId };
}

export interface DiscoverOwner {
  user: StaffMobileUser;
  tenant: { id: string; name: string; logoUrl: string | null; websiteSlug: string | null };
  // false when the cafe isn't shown in the app (inactive, or no website yet): posts are saved but
  // nobody sees them until it is.
  listed: boolean;
}

export async function requireDiscoverOwner(request: Request): Promise<{ ok: true; owner: DiscoverOwner } | Failure> {
  const auth = await requireMobileStaff(request);
  if (!auth.ok) return auth;
  const { user } = auth;
  // Same rule as Website Studio (lib/actions/websiteStudio.ts): the owner account only.
  if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
    return { ok: false, response: corsResponse({ error: 'Only the cafe owner can manage Discover posts.' }, { status: 403 }) };
  }
  const tenant = await prisma.tenant.findUnique({
    where: { id: user.tenantId },
    select: { id: true, name: true, logoUrl: true, websiteSlug: true, status: true, businessType: true, websiteSettings: { select: { id: true } } },
  });
  if (!tenant || tenant.businessType !== 'CAFE') {
    return { ok: false, response: corsResponse({ error: 'Discover is available for cafes only.' }, { status: 403 }) };
  }
  return {
    ok: true,
    owner: {
      user,
      tenant: { id: tenant.id, name: tenant.name, logoUrl: tenant.logoUrl, websiteSlug: tenant.websiteSlug },
      listed: tenant.status === 'ACTIVE' && !!tenant.websiteSettings,
    },
  };
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

// A post customers can see: published, from a cafe that's shown in the app.
export const visiblePostWhere = { status: 'PUBLISHED', tenant: listedCafeWhere } as const;
