import jwt, { JwtPayload } from 'jsonwebtoken';
import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { loadSessionState } from '@/lib/auth/nextauth';
import type { Permission } from '@/lib/permissions.client';

const rawSecret = process.env.JWT_SECRET;
if (!rawSecret) {
  throw new Error('JWT_SECRET environment variable is required for mobile authentication. Set it in your .env file.');
}
const JWT_SECRET: string = rawSecret;

export function signMobileToken(payload: any) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });
}

export function verifyMobileToken(token: string) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export interface StaffMobileUser {
  id: string;
  email?: string;
  name?: string;
  // Authoritative values from the live DB row, not the token's claims — a role change or tenant
  // change takes effect on the next request, and a deleted user or a bumped tokenVersion
  // (password change / forced logout) revokes access immediately instead of riding out the
  // token's 30-day life.
  role: string;
  tenantId: string;
  tenantRole: string | null;
  tokenVersion: number;
  // The tenant role's permissions, read with the user row (never from the token).
  permissions: string[];
}

// Verifies the bearer token's signature AND that the issuing staff user still exists with an
// unrevoked tokenVersion / sessionsValidAfter, AND (H4) that the tenant is still ACTIVE with a
// valid subscription — the same rules the web session applies on every request, from the same
// 30 s cache (lib/auth/nextauth.ts loadSessionState). Previously tenant status and subscription
// were only checked at login, so a suspended or lapsed tenant kept full API access for 30 days.
export async function getMobileUserFromAuthHeader(request: Request): Promise<StaffMobileUser | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyMobileToken(token);
  // Staff and customer tokens share JWT_SECRET, so explicitly refuse a customer token here.
  if (!decoded || typeof decoded === 'string' || !decoded.id || decoded.role === 'CUSTOMER' || typeof decoded.tokenVersion !== 'number') {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.id as string },
    select: {
      id: true, role: true, tenantId: true, tenantRoleId: true, tokenVersion: true, sessionsValidAfter: true,
      tenantRole: { select: { permissions: true } },
    },
  });
  if (!user) return null;
  if (decoded.tokenVersion !== user.tokenVersion) return null;
  // Revocation (password reset / forced logout): mobile tokens are never re-signed, so `iat` is
  // exactly when the user authenticated.
  if (user.sessionsValidAfter && (decoded.iat ?? 0) * 1000 < user.sessionsValidAfter.getTime()) return null;

  const state = await loadSessionState(user.id, user.tenantId);
  if (!state.valid) return null;

  return {
    id: user.id,
    email: (decoded as JwtPayload).email as string | undefined,
    name: (decoded as JwtPayload).name as string | undefined,
    role: user.role,
    tenantId: user.tenantId,
    tenantRole: user.tenantRoleId,
    tokenVersion: user.tokenVersion,
    permissions: user.tenantRole?.permissions ?? [],
  };
}

export function staffHasPermission(user: Pick<StaffMobileUser, 'role' | 'permissions'>, permission: Permission): boolean {
  return user.role === 'SUPERADMIN' || user.permissions.includes(permission);
}

export type MobileStaffAuth =
  | { ok: true; user: StaffMobileUser }
  | { ok: false; response: ReturnType<typeof corsResponse> };

// One call per staff-app route handler: authenticates, and (optionally) requires a tenant-role
// permission. C1/H3: several routes under app/api/mobile/* had no permission check at all, so
// any staff token — a Cashier's — could create owner accounts, re-price products or change the
// shop's UPI id. Every staff-app route now goes through this.
export async function requireMobileStaff(request: Request, permission?: Permission): Promise<MobileStaffAuth> {
  const user = await getMobileUserFromAuthHeader(request);
  if (!user || !user.tenantId) {
    return { ok: false, response: corsResponse({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (permission && !staffHasPermission(user, permission)) {
    return { ok: false, response: corsResponse({ error: `Forbidden: requires ${permission} permission` }, { status: 403 }) };
  }
  return { ok: true, user };
}
