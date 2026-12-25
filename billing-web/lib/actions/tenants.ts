"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions, clearSessionStateCache } from "@/lib/auth/nextauth";
import { revalidatePath } from "next/cache";
import { invalidatePublicCache } from "@/lib/publicCache";
import bcrypt from "bcryptjs";
import { toUrlSlug } from "@/lib/website/slug";
import { createDefaultRoles, seedTenantWorkspaceDefaults } from "@/lib/tenantOnboarding";
import { sendEmail, EmailTemplates } from "@/lib/mail";
import { SITE_URL } from "@/lib/marketing/seo";
import { addDays, ensureStarterSubscription, newInvoiceNumber } from "@/lib/billing/subscriptionLifecycle";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { hasPermission } from "@/lib/permissions";
import { isEmailConfigured } from "@/lib/mail";
import { issuePasswordLink, unusablePassword } from "@/lib/auth/passwordLink";
import { checkGstin, LINK_PASSWORD_MIN, normalizeIndianMobile, ONBOARDING_BUSINESS_TYPE, phoneVariants } from "@/lib/onboarding/rules";


// Branding is shop-wide, so it takes the same right as the rest of Settings (MANAGE_USERS, see
// app/api/settings/route.ts): previously any signed-in staff member could restyle the storefront.
// Both values are written into inline styles on the public site, so their shape is checked.
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const FONT_STACK = /^[A-Za-z0-9 ,'"-]{1,100}$/;

export async function updateBranding(data: { primaryColor: string; fontFamily: string }): Promise<ActionResult<void>> {
  return runAction("updateBranding", async () => {
    const session = await getServerSession(authOptions);
    const tenantId = session?.user?.tenantId;
    if (!session || !tenantId) throw new UserError("Please sign in again.");
    if (!(await hasPermission("MANAGE_USERS"))) {
      throw new UserError("Only the owner or a manager with Manage Users can change branding.");
    }

    const primaryColor = String(data?.primaryColor ?? "").trim();
    const fontFamily = String(data?.fontFamily ?? "").trim();
    if (!HEX_COLOR.test(primaryColor)) throw new UserError("Pick a colour in #RRGGBB format.");
    if (!FONT_STACK.test(fontFamily)) throw new UserError("Pick a font from the list.");

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { primaryColor, fontFamily },
    });

    invalidatePublicCache();
    revalidatePath("/settings/branding");
  });
}

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'SUPERADMIN') {
    throw new Error("Unauthorized: Superadmin access required");
  }
  return session;
}

export type CreatedTenant = {
  tenantId: string;
  name: string;
  ownerEmail: string;
  ownerName: string;
  ownerPhone: string | null;
  /** Set when the owner chooses their own password through a link (the default). */
  link: { url: string; expiresAt: string; emailSent: boolean } | null;
  emailConfigured: boolean;
  welcomeEmailSent: boolean;
};

// Returns ActionResult (M12) so the superadmin sees "a tenant with this email already exists"
// instead of a masked error, and gets the owner's set-password link to share (docs/ONBOARDING.md).
export async function createTenant(data: any): Promise<ActionResult<CreatedTenant>> {
  return runAction("createTenant", () => createTenantImpl(data));
}

async function createTenantImpl(data: Parameters<typeof createTenant>[0]): Promise<CreatedTenant> {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'SUPERADMIN') throw new UserError("Only the CafeOS superadmin can add a cafe.");

  // The owner either gets a link to choose their own password (default: the superadmin never
  // knows it and it is never emailed) or the superadmin types one now.
  const useLink = data.passwordMode !== 'manual';
  data.email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : data.email;
  data.name = typeof data.name === 'string' ? data.name.trim() : data.name;

  // Validate basic data
  if (!data.name || !data.email) {
    throw new UserError("Fill in the cafe name and the owner's email.");
  }
  if (!useLink && (typeof data.password !== 'string' || data.password.length < LINK_PASSWORD_MIN)) {
    throw new UserError(`The owner's password needs at least ${LINK_PASSWORD_MIN} characters, or send them a link instead.`);
  }
  const gstinCheck = checkGstin(data.gstin);
  if (gstinCheck.status === 'invalid') throw new UserError(`GSTIN: ${gstinCheck.message}`);
  if (gstinCheck.status === 'valid') data.gstin = String(data.gstin).trim().toUpperCase();
  if (await prisma.user.findFirst({ where: { email: { equals: data.email, mode: 'insensitive' } }, select: { id: true } })) {
    throw new UserError("Someone already signs in with this email. Use a different email for the owner.");
  }

  // Check if email or phone already exists
  if (data.email) {
    const existingEmail = await prisma.tenant.findFirst({ where: { email: data.email } });
    if (existingEmail) {
      throw new UserError("A tenant with this email already exists.");
    }
  }
  if (data.phone) {
    // Stored like sign-ups (+91XXXXXXXXXX) when it is an Indian mobile; checked in every format.
    data.phone = normalizeIndianMobile(data.phone) ?? String(data.phone).trim();
    const existingPhone = await prisma.tenant.findFirst({ where: { phone: { in: phoneVariants(data.phone) } } });
    if (existingPhone) {
      throw new UserError("A tenant with this phone number already exists.");
    }
  }

  // Fetch the selected subscription plan
  const planName = data.subscriptionPlan || 'Starter';
  const selectedPlan = await prisma.subscriptionPlan.findFirst({
    where: { name: planName }
  });
  
  if (!selectedPlan) {
    throw new UserError(`Invalid subscription plan selected: ${planName}`);
  }

  // Generate unique domain
  let baseDomain = `${data.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  if (!baseDomain) baseDomain = 'tenant';
  
  let domain = `${baseDomain}.example.com`;
  
  // Check if domain exists to prevent unique constraint violation
  let isUnique = false;
  let counter = 1;
  while (!isUnique) {
    const existingTenant = await prisma.tenant.findUnique({
      where: { domain }
    });
    if (existingTenant) {
      domain = `${baseDomain}${counter}.example.com`;
      counter++;
    } else {
      isUnique = true;
    }
  }

  // Create tenant
  const tenantCreateData: any = {
    name: data.name,
    domain: domain,
    status: 'ACTIVE',
    contactPerson: data.contactPerson || null,
    email: data.email,
    phone: data.phone || null,
    address: data.address || null,
    gstin: data.gstin || null,
    subscriptionPlan: selectedPlan.name,
    logoUrl: data.logoUrl || null,
    website: data.website || null,
    websiteSlug: data.websiteSlug || toUrlSlug(data.name),
    currency: data.currency || 'INR',
    timezone: data.timezone || 'Asia/Kolkata',
    aadharCardUrl: data.aadharCardUrl || null,
    // CafeOS is for cafes only (docs/ONBOARDING.md).
    businessType: ONBOARDING_BUSINESS_TYPE,
  };

  // Process Discount Code if provided (validated up front — a bad coupon must fail BEFORE any
  // rows are written, not half-way through the creation transaction)
  let coupon = null;
  let discountAmount = 0;
  let netAmount = selectedPlan.amount;
  let status = "ACTIVE";
  const startDate = new Date();
  let endDate = new Date();

  if (selectedPlan.interval === 'YEARLY') {
    endDate.setFullYear(endDate.getFullYear() + 1);
  } else {
    endDate.setMonth(endDate.getMonth() + 1);
  }

  if (selectedPlan.amount > 0) {
    if (selectedPlan.trialDays > 0) {
      status = "TRIAL";
      endDate = new Date();
      endDate.setDate(endDate.getDate() + selectedPlan.trialDays);
    } else {
      status = "UNPAID";
    }
  }

  if (data.discountCode && data.discountCode.trim() !== '') {
    coupon = await prisma.coupon.findUnique({
      where: { code: data.discountCode.trim().toUpperCase() }
    });

    if (!coupon || !coupon.isActive) {
      throw new UserError("Invalid or inactive discount code.");
    }
    if (coupon.expiryDate && coupon.expiryDate < new Date()) {
      throw new UserError("Discount code has expired.");
    }
    if (coupon.maxRedemptions && coupon.redemptions >= coupon.maxRedemptions) {
      throw new UserError("Discount code redemption limit reached.");
    }

    if (coupon.discountType === "PERCENTAGE") {
      discountAmount = (selectedPlan.amount * coupon.discountValue) / 100;
    } else {
      discountAmount = coupon.discountValue;
    }
    netAmount = Math.max(0, selectedPlan.amount - discountAmount);

    if (netAmount === 0 && selectedPlan.amount > 0) {
      status = "ACTIVE"; // Fully discounted to 0
    }
  }

  // Everything below happens in ONE transaction — tenant, shop/website workspace defaults,
  // subscription, invoice, coupon redemption, default roles, and the owner user. A failure at
  // any step rolls the whole creation back instead of orphaning a tenant with no login (the
  // previous behavior). bcrypt hashing is CPU-bound, so it's done up front outside the
  // transaction to keep the write window as short as possible.
  const hashedPassword = await bcrypt.hash(useLink ? unusablePassword() : data.password, 10);

  const { tenant, ownerId } = await prisma.$transaction(async (tx) => {
    const createdTenant = await tx.tenant.create({ data: tenantCreateData });
    await seedTenantWorkspaceDefaults(tx, createdTenant);

    // Create initial subscription for the new tenant
    const subscription = await tx.tenantSubscription.create({
      data: {
        tenantId: createdTenant.id,
        planId: selectedPlan.id,
        status: status,
        startDate: startDate,
        endDate: endDate,
        ...(status === 'TRIAL' ? { trialStartDate: startDate, trialEndDate: endDate } : {})
      }
    });

    // Create an initial invoice if there is a plan amount or discount applied
    if (selectedPlan.amount > 0 || coupon) {
      await tx.invoice.create({
        data: {
          tenantId: createdTenant.id,
          subscriptionId: subscription.id,
          invoiceNumber: newInvoiceNumber(),
          amount: selectedPlan.amount,
          discountAmount: discountAmount,
          netAmount: netAmount,
          currency: selectedPlan.currency || 'INR',
          status: netAmount === 0 ? "PAID" : "PENDING",
          // C3: the dunning job only chases invoices past their due date. A trial is paid for at
          // its end; otherwise the owner gets a week to settle the first invoice.
          dueDate: netAmount === 0 ? startDate : status === 'TRIAL' ? endDate : addDays(startDate, 7),
          couponId: coupon?.id,
          ...(netAmount === 0 ? { paidAt: new Date() } : {})
        }
      });

      if (coupon) {
        // L4: atomic cap check — two creations can't both take the last redemption.
        const redeemed = await tx.coupon.updateMany({
          where: { id: coupon.id, ...(coupon.maxRedemptions ? { redemptions: { lt: coupon.maxRedemptions } } : {}) },
          data: { redemptions: { increment: 1 } }
        });
        if (redeemed.count !== 1) {
          throw new UserError("Discount code redemption limit reached.");
        }
      }
    }

    // Create default roles
    const ownerRoleId = await createDefaultRoles(tx, createdTenant.id);

    // Create tenant owner user
    const owner = await tx.user.create({
      data: {
        name: data.contactPerson || 'Admin User',
        email: data.email,
        phone: data.phone || null,
        password: hashedPassword,
        tenantId: createdTenant.id,
        tenantRoleId: ownerRoleId,
        role: 'ADMIN', // Global role for tenant admin
        profilePictureUrl: data.profilePictureUrl || null,
        jobTitle: data.jobTitle || null
      }
    });

    await tx.auditLog.create({
      data: { tenantId: createdTenant.id, userId: session.user.id, action: "TENANT_CREATED_BY_ADMIN", details: `Added by ${session.user.email ?? "superadmin"}; owner ${useLink ? "gets a set-password link" : "was given a password"}.` },
    });

    return { tenant: createdTenant, ownerId: owner.id };
  });

  // Best-effort: the tenant is already fully created, so a mailer outage logs and continues.
  const emailConfigured = isEmailConfigured();
  let link: CreatedTenant['link'] = null;
  let welcomeEmailSent = false;
  if (useLink) {
    const issued = await issuePasswordLink(ownerId, 'invite', 'CafeOS');
    link = { url: issued.url, expiresAt: issued.expiresAt.toISOString(), emailSent: issued.emailSent };
  } else if (emailConfigured) {
    const loginUrl = `${SITE_URL}/auth/login`;
    const emailResult = await sendEmail({
      to: data.email,
      subject: `Your ${tenant.name} CafeOS account is ready`,
      html: EmailTemplates.OwnerWelcome(
        data.contactPerson || 'Admin User',
        tenant.name,
        data.email,
        data.password,
        loginUrl
      ),
    });
    welcomeEmailSent = emailResult.success;
    if (!emailResult.success) {
      console.error(`[createTenant] Welcome email to ${data.email} failed:`, emailResult.error);
    }
  }

  invalidatePublicCache();
  revalidatePath('/tenants');
  revalidatePath('/admin/onboarding');
  return {
    tenantId: tenant.id,
    name: tenant.name,
    ownerEmail: data.email,
    ownerName: data.contactPerson || 'Admin User',
    ownerPhone: data.phone || null,
    link,
    emailConfigured,
    welcomeEmailSent,
  };
}

export async function updateTenant(tenantId: string, data: any) {
  await requireSuperAdmin();

  const updateTenantData: any = {
    name: data.name,
    contactPerson: data.contactPerson || null,
    email: data.email,
    phone: data.phone || null,
    address: data.address || null,
    gstin: data.gstin || null,
    subscriptionPlan: data.subscriptionPlan || 'Starter',
    logoUrl: data.logoUrl || null,
    website: data.website || null,
    websiteSlug: data.websiteSlug || null,
    currency: data.currency || 'INR',
    timezone: data.timezone || 'Asia/Kolkata',
    aadharCardUrl: data.aadharCardUrl || null
  };

  const tenant = await prisma.tenant.update({ where: { id: tenantId }, data: updateTenantData });

  // If a new password was provided, update the tenant's admin user and invalidate their session
  if (data.password && data.password.trim() !== '') {
    const hashedPassword = await bcrypt.hash(data.password, 10);
    
    const adminUser = await prisma.user.findFirst({
      where: { tenantId, role: 'ADMIN' }
    });
    
    if (adminUser) {
      await prisma.user.update({
        where: { id: adminUser.id },
        data: { password: hashedPassword, tokenVersion: { increment: 1 }, sessionsValidAfter: new Date() }
      });
      clearSessionStateCache();
    }
  }

  // Update admin user profile fields if provided
  if (data.profilePictureUrl || data.jobTitle) {
    const updateUserData: any = {};
    if (data.profilePictureUrl) updateUserData.profilePictureUrl = data.profilePictureUrl;
    if (data.jobTitle) updateUserData.jobTitle = data.jobTitle;

    await prisma.user.updateMany({
      where: { tenantId, role: 'ADMIN' },
      data: updateUserData
    });
  }

  invalidatePublicCache();
  revalidatePath('/tenants');
  invalidatePublicCache();
  revalidatePath(`/tenants/${tenantId}`);
  return tenant;
}

export async function toggleTenantStatus(tenantId: string) {
  await requireSuperAdmin();

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId }
  });

  if (!tenant) throw new Error("Tenant not found");
  // A new signup goes through Approve / Reject (lib/actions/onboarding.ts), which also emails the owner.
  if (tenant.status === 'PENDING' || tenant.status === 'REJECTED') {
    throw new Error("Use Approve on the application page for a cafe that is waiting for approval.");
  }

  const newStatus = tenant.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

  await prisma.$transaction(async (tx) => {
    // Bump version to invalidate all active sessions for this tenant
    await tx.tenant.update({
      where: { id: tenantId },
      data: { status: newStatus, version: { increment: 1 } }
    });
    // H6: approving a self-serve signup (PENDING -> ACTIVE) used to leave it with no subscription,
    // so the owner's first login failed with "trial has ended". A tenant that has never had one
    // gets the entry plan (trial of the paid plan, or the free plan). No-op for everyone else.
    if (newStatus === 'ACTIVE') {
      await ensureStarterSubscription(tx, tenantId);
    }
  });
  clearSessionStateCache();

  invalidatePublicCache();
  revalidatePath('/tenants');
  invalidatePublicCache();
  revalidatePath(`/tenants/${tenantId}`);
  
  return newStatus;
}

export async function updateTenantTheme(theme: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    throw new Error("Unauthorized");
  }
  // Same owner-only rule as updateMenuContent / the Website Builder.
  if (session.user.role !== 'ADMIN' && session.user.role !== 'SUPERADMIN') {
    throw new Error("Unauthorized");
  }
  if (typeof theme !== 'string' || theme.length > 50) {
    throw new Error("Invalid theme");
  }

  await prisma.tenant.update({
    where: { id: session.user.tenantId },
    data: { menuTheme: theme }
  });

  invalidatePublicCache();
  revalidatePath('/settings/menu');
  return true;
}

export interface MenuContentInput {
  tagline?: string;
  aboutText?: string;
  coverImageUrl?: string;
  businessHours?: string;
  logoUrl?: string;
  shopFrontImageUrl?: string;
  ownerImageUrl?: string;
}

export async function updateMenuContent(data: MenuContentInput) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    throw new Error("Unauthorized");
  }
  if (session.user.role !== 'ADMIN' && session.user.role !== 'SUPERADMIN') {
    throw new Error("Forbidden - only the store owner can edit the website");
  }

  await prisma.tenant.update({
    where: { id: session.user.tenantId },
    data: {
      tagline: data.tagline?.trim() || null,
      aboutText: data.aboutText?.trim() || null,
      coverImageUrl: data.coverImageUrl?.trim() || null,
      businessHours: data.businessHours?.trim() || null,
      logoUrl: data.logoUrl?.trim() || null,
      shopFrontImageUrl: data.shopFrontImageUrl?.trim() || null,
      ownerImageUrl: data.ownerImageUrl?.trim() || null,
    }
  });

  invalidatePublicCache();
  revalidatePath(`/site/${session.user.tenantId}`);
  invalidatePublicCache();
  revalidatePath(`/site/${session.user.tenantId}/about`);
  return true;
}

// L26: a cafe with sales can't be deleted. Bill lines keep their product and bill (RESTRICT), so the
// cascade from Tenant used to fail with a generic "please try again", and GST records have to be
// kept anyway. Such a cafe is deactivated instead (its staff can't log in, its website and app
// listing go away). A cafe with no sales is deleted as before.
export async function deleteTenant(tenantId: string): Promise<ActionResult<void>> {
  await requireSuperAdmin();
  return runAction("deleteTenant", async () => {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, _count: { select: { transactions: true } } },
    });
    if (!tenant) throw new UserError("This cafe no longer exists.");

    const bills = tenant._count.transactions;
    if (bills > 0) {
      throw new UserError(
        `${tenant.name} has ${bills.toLocaleString("en-IN")} ${bills === 1 ? "bill" : "bills"}. Sales records have to be kept for GST, so a cafe with sales can't be deleted. Deactivate it instead.`
      );
    }

    await prisma.$transaction(async (tx) => {
      // A combo's components are RESTRICT too: clear them before the products cascade away.
      await tx.comboItem.deleteMany({ where: { combo: { tenantId } } });
      await tx.tenant.delete({ where: { id: tenantId } });
    });

    invalidatePublicCache();
    revalidatePath('/tenants');
  });
}
