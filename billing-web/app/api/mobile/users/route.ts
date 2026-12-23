import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { requireMobileStaff } from '@/lib/auth/mobile';
import { corsResponse } from '@/lib/cors';
import { checkFeatureLimit } from '@/lib/subscription';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(request: Request) {
  try {
    const auth = await requireMobileStaff(request, 'MANAGE_USERS');
    if (!auth.ok) return auth.response;
    const { user } = auth;

    const users = await prisma.user.findMany({
      where: { tenantId: user.tenantId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        tenantRoleId: true,
        tenantRole: { select: { name: true, permissions: true } },
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return corsResponse({ users });
  } catch (error: any) {
    console.error('Mobile users GET error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

// C1: previously any staff token could call this, and the new account was created with the
// tenant-OWNER global role ('ADMIN') and whatever tenantRoleId the caller sent — a Cashier could
// mint themselves an owner login. Now mirrors the web createTenantUser action exactly:
// MANAGE_USERS required, staff are created as 'USER', the role must belong to this tenant, and
// the plan's seat limit applies.
export async function POST(request: Request) {
  try {
    const auth = await requireMobileStaff(request, 'MANAGE_USERS');
    if (!auth.ok) return auth.response;
    const authUser = auth.user;

    const data = await request.json();
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const password = typeof data.password === 'string' ? data.password : '';
    if (!name || !email || !password || !data.tenantRoleId) {
      return corsResponse({ error: 'Name, email, password and role are required' }, { status: 400 });
    }
    if (!EMAIL_REGEX.test(email)) {
      return corsResponse({ error: 'Enter a valid email address' }, { status: 400 });
    }
    if (password.length < 6) {
      return corsResponse({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const role = await prisma.role.findFirst({ where: { id: String(data.tenantRoleId), tenantId: authUser.tenantId } });
    if (!role) {
      return corsResponse({ error: 'Invalid role selected' }, { status: 400 });
    }

    const limit = await checkFeatureLimit(authUser.tenantId, 'users');
    if (!limit.allowed) {
      return corsResponse({ error: limit.reason }, { status: 403 });
    }

    const existing = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existing) {
      return corsResponse({ error: 'Email already in use' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone: typeof data.phone === 'string' && data.phone.trim() ? data.phone.trim() : null,
        role: 'USER',
        tenant: { connect: { id: authUser.tenantId } },
        tenantRole: { connect: { id: role.id } },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        tenantRoleId: true,
        createdAt: true,
      },
    });

    return corsResponse({ user: newUser }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return corsResponse({ error: 'Email already in use' }, { status: 409 });
    }
    console.error('Mobile users POST error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
