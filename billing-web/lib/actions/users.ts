"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions, clearSessionStateCache } from "@/lib/auth/nextauth";
import { requirePermission } from "@/lib/permissions";
import { revalidatePath } from "next/cache";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { checkFeatureLimit } from "@/lib/subscription";
import { issuePasswordLink, unusablePassword } from "@/lib/auth/passwordLink";
import bcrypt from "bcryptjs";

// Lets a client component (e.g. the billing cart) check the current user's role/permissions
// for UI gating — mirrors what's already on the session JWT (token.role/token.permissions) but
// client components can't read the server session directly.
export async function getMyPermissions() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { role: null as string | null, permissions: [] as string[] };
  }
  return {
    role: session.user.role as string,
    permissions: (session.user.permissions as string[]) || [],
  };
}

// What the Team page renders. This list is serialized into the browser, so it must never carry
// the password hash, tokenVersion or session timestamps (H11: `include` returned every column,
// so anyone with MANAGE_USERS received the owner's bcrypt hash).
const TEAM_MEMBER_FIELDS = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  jobTitle: true,
  createdAt: true,
  tenantRole: { select: { id: true, name: true } },
} as const;

const MIN_PASSWORD_LENGTH = 6;

function userWriteError(error: unknown): never {
  if ((error as { code?: string })?.code === "P2002") throw new UserError("A user with this email already exists");
  throw error;
}

export async function getTenantUsers() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  if (session.user.role === 'SUPERADMIN') {
    // Superadmin can see all users in the system
    return await prisma.user.findMany({
      select: { ...TEAM_MEMBER_FIELDS, tenant: { select: { name: true } } },
      orderBy: { createdAt: 'desc' }
    });
  }

  // Regular tenant users only see users in their tenant — and only with MANAGE_USERS (U4: this
  // returns every team member's name/email/phone, so it's gated like the /users page itself).
  await requirePermission('MANAGE_USERS');
  return await prisma.user.findMany({
    where: { tenantId: session.user.tenantId },
    select: TEAM_MEMBER_FIELDS,
    orderBy: { createdAt: 'desc' }
  });
}

type InviteLink = { url: string; expiresAt: string; emailSent: boolean; emailConfigured: boolean };

// passwordMode "link" (the Team page default for cafe staff): the new member chooses their own
// password through a link the owner shares (docs/ONBOARDING.md, "Password links").
async function createTenantUserImpl(data: { name: string, email: string, password: string, tenantRoleId?: string, phone?: string, isSuperAdminUser?: boolean, tenantId?: string, passwordMode?: 'link' | 'manual' }): Promise<{ id: string; name: string | null; email: string; link?: InviteLink | null }> {
  const session = await getServerSession(authOptions);
  
  if (data.isSuperAdminUser) {
    if (session?.user?.role !== 'SUPERADMIN') throw new UserError("Unauthorized");
    
    if (!data.name || !data.email || !data.password) {
      throw new UserError("Missing required fields");
    }

    if (data.password.length < 6) {
      throw new UserError("Password must be at least 6 characters");
    }

    const existingUser = await prisma.user.findUnique({ where: { email: data.email.trim().toLowerCase() } });
    if (existingUser) {
      throw new UserError("A user with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    const createUserData: any = {
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone?.trim() || null,
      password: hashedPassword,
      role: 'SUPERADMIN',
      tenant: { connect: { id: session.user.tenantId } }
    };

    const user = await prisma.user.create({ data: createUserData }).catch(userWriteError);

    revalidatePath('/users');
    return { id: user.id, name: user.name, email: user.email };
  }

  // Superadmin can create users in any tenant
  if (data.tenantId && session?.user?.role === 'SUPERADMIN') {
    if (!data.name || !data.email || !data.password || !data.tenantRoleId) {
      throw new UserError("Missing required fields");
    }

    const existingUser = await prisma.user.findUnique({ where: { email: data.email.trim().toLowerCase() } });
    if (existingUser) {
      throw new UserError("A user with this email already exists");
    }

    // Verify the role belongs to the specified tenant
    const role = await prisma.role.findUnique({
      where: { id: data.tenantRoleId, tenantId: data.tenantId }
    });
    if (!role) throw new UserError("Invalid role selected for this tenant");

    const hashedPassword = await bcrypt.hash(data.password, 10);

    const createUserData: any = {
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone?.trim() || null,
      password: hashedPassword,
      role: 'ADMIN',
      tenant: { connect: { id: data.tenantId } },
      tenantRole: { connect: { id: role.id } }
    };

    const user = await prisma.user.create({ data: createUserData }).catch(userWriteError);

    revalidatePath('/users');
    return { id: user.id, name: user.name, email: user.email };
  }

  // Tenant user creation path
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  await requirePermission('MANAGE_USERS');

  const limitCheck = await checkFeatureLimit(session.user.tenantId, "users");
  if (!limitCheck.allowed) {
    throw new UserError(limitCheck.reason);
  }

  const useLink = data.passwordMode === 'link';
  if (!data.name || !data.email || (!useLink && !data.password) || !data.tenantRoleId) {
    throw new UserError("Missing required fields");
  }
  if (!useLink && data.password.length < MIN_PASSWORD_LENGTH) {
    throw new UserError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const existingUser = await prisma.user.findUnique({ where: { email: data.email.trim().toLowerCase() } });
  if (existingUser) {
    throw new UserError("A user with this email already exists");
  }

  // Verify the role belongs to this tenant
  const role = await prisma.role.findUnique({
    where: { id: data.tenantRoleId, tenantId: session.user.tenantId }
  });
  if (!role) throw new UserError("Invalid role selected");

  const hashedPassword = await bcrypt.hash(useLink ? unusablePassword() : data.password, 10);

  const createTenantUserData: any = {
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: data.phone?.trim() || null,
    password: hashedPassword,
    role: 'USER',
    tenant: { connect: { id: session.user.tenantId } },
    tenantRole: { connect: { id: role.id } }
  };

  const user = await prisma.user.create({ data: createTenantUserData }).catch(userWriteError);

  let link: InviteLink | null = null;
  if (useLink) {
    const issued = await issuePasswordLink(user.id, 'invite', session.user.name ?? null);
    link = { url: issued.url, expiresAt: issued.expiresAt.toISOString(), emailSent: issued.emailSent, emailConfigured: issued.emailConfigured };
  }

  revalidatePath('/users');
  return { id: user.id, name: user.name, email: user.email, link };
}

async function deleteTenantUserImpl(userId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  await requirePermission('MANAGE_USERS');

  if (userId === session.user.id) {
    throw new UserError("You cannot delete yourself");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId, tenantId: session.user.tenantId }
  });

  if (!user) throw new UserError("User not found");
  // The tenant owner account can only be removed by the platform (superadmin), never by staff
  // who merely hold MANAGE_USERS.
  if (user.role === "ADMIN" && session.user.role !== "SUPERADMIN") {
    throw new UserError("The store owner's account can't be deleted");
  }

  try {
    await prisma.user.delete({
      where: { id: userId }
    });
  } catch (error) {
    // Transaction.userId has no cascade: someone who has billed keeps the audit trail.
    if ((error as { code?: string })?.code === "P2003") {
      throw new UserError("This user has billing history and can't be deleted. Change their role or password instead.");
    }
    throw error;
  }

  // Note: deleted user's JWT becomes invalid because the JWT callback
  // re-fetches the user and returns empty token if user not found.
  clearSessionStateCache();

  revalidatePath('/users');
}

// Exported wrappers return ActionResult (M12): a thrown error's message is masked in production,
// so "a unit with this name already exists" used to reach the user as a generic failure.
export async function createTenantUser(data: Parameters<typeof createTenantUserImpl>[0]) {
  return runAction("createTenantUser", () => createTenantUserImpl(data));
}

export async function deleteTenantUser(userId: string): Promise<ActionResult<void>> {
  return runAction("deleteTenantUser", () => deleteTenantUserImpl(userId));
}
