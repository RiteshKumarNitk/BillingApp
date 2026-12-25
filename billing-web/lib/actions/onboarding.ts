"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { authOptions, clearSessionStateCache } from "@/lib/auth/nextauth";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { ensureStarterSubscription } from "@/lib/billing/subscriptionLifecycle";
import { invalidatePublicCache } from "@/lib/publicCache";
import { sendEmail, EmailTemplates, isEmailConfigured } from "@/lib/mail";
import { SITE_URL } from "@/lib/marketing/seo";
import { hasPermission } from "@/lib/permissions";
import { checkRateLimit, clientIpFromHeaderValues } from "@/lib/rateLimit";
import { issuePasswordLink, resolvePasswordLink, type PasswordLink } from "@/lib/auth/passwordLink";
import { LINK_PASSWORD_MIN, ONBOARDING_BUSINESS_TYPE, TENANT_STATUS } from "@/lib/onboarding/rules";
import { findStaffUserByEmail } from "@/lib/auth/staffLookup";

// Cafe onboarding actions: approve / reject a signup (superadmin), password links (owner,
// superadmin, and the public set-password and forgot-password pages). docs/ONBOARDING.md.
// No payments here: approval starts the existing free trial or free plan, nothing is charged.

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPERADMIN") throw new UserError("Only the CafeOS superadmin can do this.");
  return session;
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return clientIpFromHeaderValues(h.get("x-forwarded-for"), h.get("x-real-ip"));
}

function refreshTenantPages(tenantId: string) {
  clearSessionStateCache();
  invalidatePublicCache();
  revalidatePath("/tenants");
  revalidatePath(`/tenants/${tenantId}`);
  revalidatePath("/dashboard");
  revalidatePath("/admin/onboarding");
}

export type ApproveResult = { loginUrl: string; planLine: string; emailSent: boolean; emailConfigured: boolean; ownerEmail: string | null };

/** PENDING or REJECTED → ACTIVE, with the starter plan (free trial or free plan; no charge). */
export async function approveTenant(tenantId: string): Promise<ActionResult<ApproveResult>> {
  return runAction("approveTenant", async () => {
    const session = await requireSuperAdmin();
    const tenant = await prisma.tenant.findUnique({ where: { id: String(tenantId) }, select: { id: true, name: true, status: true, businessType: true } });
    if (!tenant) throw new UserError("This cafe no longer exists.");
    if (tenant.status !== TENANT_STATUS.pending && tenant.status !== TENANT_STATUS.rejected) {
      throw new UserError("This cafe isn't waiting for approval.");
    }

    const started = await prisma.$transaction(async (tx) => {
      const moved = await tx.tenant.updateMany({
        where: { id: tenant.id, status: tenant.status },
        data: { status: TENANT_STATUS.active, version: { increment: 1 }, ...(tenant.businessType ? {} : { businessType: ONBOARDING_BUSINESS_TYPE }) },
      });
      if (moved.count !== 1) throw new UserError("Someone else changed this cafe just now. Reload the page.");
      const sub = await ensureStarterSubscription(tx, tenant.id);
      await tx.auditLog.create({
        data: { tenantId: tenant.id, userId: session.user.id, action: "TENANT_APPROVED", details: `Approved by ${session.user.email ?? "superadmin"}.` },
      });
      return sub;
    });

    const current = await prisma.tenantSubscription.findFirst({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: "desc" },
      select: { status: true, endDate: true, plan: { select: { name: true } } },
    });
    const planLine = current
      ? current.status === "TRIAL"
        ? `Your free trial of the ${current.plan.name} plan runs until ${current.endDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`
        : `You're on the ${current.plan.name} plan.`
      : "Your plan will be set up by CafeOS support.";
    if (!started && !current) console.warn("[approveTenant] no subscription after approval", tenant.id);

    const owner = await prisma.user.findFirst({ where: { tenantId: tenant.id, role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { name: true, email: true } });
    const loginUrl = `${SITE_URL}/auth/login`;
    const emailConfigured = isEmailConfigured();
    let emailSent = false;
    if (owner && emailConfigured) {
      const r = await sendEmail({
        to: owner.email,
        subject: `${tenant.name} is approved on CafeOS`,
        html: EmailTemplates.TenantApproved(owner.name ?? "there", tenant.name, loginUrl, planLine),
      });
      emailSent = r.success;
    }

    refreshTenantPages(tenant.id);
    return { loginUrl, planLine, emailSent, emailConfigured, ownerEmail: owner?.email ?? null };
  });
}

/** PENDING → REJECTED with a reason the owner receives. The cafe and its data are kept. */
export async function rejectTenant(tenantId: string, reason: string): Promise<ActionResult<{ emailSent: boolean; emailConfigured: boolean }>> {
  return runAction("rejectTenant", async () => {
    const session = await requireSuperAdmin();
    const text = typeof reason === "string" ? reason.replace(/\s+/g, " ").trim() : "";
    if (text.length < 10) throw new UserError("Write a reason of at least 10 characters; the owner receives it.");
    if (text.length > 500) throw new UserError("Keep the reason under 500 characters.");

    const tenant = await prisma.tenant.findUnique({ where: { id: String(tenantId) }, select: { id: true, name: true, status: true } });
    if (!tenant) throw new UserError("This cafe no longer exists.");
    if (tenant.status !== TENANT_STATUS.pending) throw new UserError("Only a cafe waiting for approval can be rejected.");

    await prisma.$transaction(async (tx) => {
      const moved = await tx.tenant.updateMany({ where: { id: tenant.id, status: TENANT_STATUS.pending }, data: { status: TENANT_STATUS.rejected, version: { increment: 1 } } });
      if (moved.count !== 1) throw new UserError("Someone else changed this cafe just now. Reload the page.");
      await tx.auditLog.create({ data: { tenantId: tenant.id, userId: session.user.id, action: "TENANT_REJECTED", details: text } });
    });

    const owner = await prisma.user.findFirst({ where: { tenantId: tenant.id, role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { name: true, email: true } });
    const emailConfigured = isEmailConfigured();
    let emailSent = false;
    if (owner && emailConfigured) {
      const r = await sendEmail({ to: owner.email, subject: `About your CafeOS registration: ${tenant.name}`, html: EmailTemplates.TenantRejected(owner.name ?? "there", tenant.name, text) });
      emailSent = r.success;
    }
    refreshTenantPages(tenant.id);
    return { emailSent, emailConfigured };
  });
}

export type IssuedLink = { url: string; expiresAt: string; emailSent: boolean; emailConfigured: boolean; name: string | null; email: string; phone: string | null };

function serializeLink(link: PasswordLink, user: { name: string | null; email: string; phone: string | null }): IssuedLink {
  return { url: link.url, expiresAt: link.expiresAt.toISOString(), emailSent: link.emailSent, emailConfigured: link.emailConfigured, ...user };
}

/**
 * A "set a new password" link for a staff account. The superadmin can make one for any cafe
 * account; an owner or a manager with Manage Users only for their own staff (not the owner).
 */
export async function createPasswordLinkForUser(userId: string): Promise<ActionResult<IssuedLink>> {
  return runAction("createPasswordLinkForUser", async () => {
    const session = await getServerSession(authOptions);
    if (!session?.user) throw new UserError("Please sign in again.");
    const target = await prisma.user.findUnique({ where: { id: String(userId) }, select: { id: true, name: true, email: true, phone: true, role: true, tenantId: true } });
    if (!target || target.role === "SUPERADMIN") throw new UserError("This account can't get a password link.");

    if (session.user.role !== "SUPERADMIN") {
      if (target.tenantId !== session.user.tenantId) throw new UserError("This account can't get a password link.");
      if (!(await hasPermission("MANAGE_USERS"))) throw new UserError("Only the owner or a manager with Manage Users can do this.");
      if (target.role === "ADMIN") throw new UserError("The owner changes their own password in Profile. CafeOS support can send them a link.");
      if (target.id === session.user.id) throw new UserError("Change your own password in Profile.");
    }
    if (!checkRateLimit(`password-link:${session.user.id}`, 20, 60 * 60 * 1000)) throw new UserError("Too many links in the last hour. Try again later.");

    const link = await issuePasswordLink(target.id, "reset");
    await prisma.auditLog.create({ data: { tenantId: target.tenantId, userId: session.user.id, action: "PASSWORD_LINK_CREATED", details: `Password link for ${target.email}.` } });
    return serializeLink(link, { name: target.name, email: target.email, phone: target.phone });
  });
}

export type LinkCheck = { ok: true; name: string | null; email: string; tenantName: string; purpose: "invite" | "reset" } | { ok: false; reason: "invalid" | "expired" | "used" };

/** Public: the set-password page asks whether a link still works before showing the form. */
export async function checkPasswordLink(token: string): Promise<LinkCheck> {
  const r = await resolvePasswordLink(token);
  if (!r.ok) return r;
  return { ok: true, name: r.user.name, email: r.user.email, tenantName: r.user.tenantName, purpose: r.purpose };
}

/** Public: sets the password from a link. Signs the account out everywhere; the link then stops working. */
export async function setPasswordWithLink(token: string, password: string): Promise<ActionResult<{ email: string }>> {
  return runAction("setPasswordWithLink", async () => {
    if (!checkRateLimit(`set-password:${await clientIp()}`, 10, 15 * 60 * 1000)) throw new UserError("Too many tries. Wait a few minutes and try again.");
    const pw = typeof password === "string" ? password : "";
    if (pw.length < LINK_PASSWORD_MIN) throw new UserError(`Use at least ${LINK_PASSWORD_MIN} characters.`);
    if (pw.length > 128) throw new UserError("Use at most 128 characters.");

    const r = await resolvePasswordLink(token);
    if (!r.ok) {
      throw new UserError(r.reason === "expired" ? "This link has expired. Ask for a new one." : r.reason === "used" ? "This link was already used. Sign in, or ask for a new link." : "This link isn't valid. Ask for a new one.");
    }
    const current = await prisma.user.findUnique({ where: { id: r.user.id }, select: { password: true } });
    if (!current) throw new UserError("This link isn't valid. Ask for a new one.");
    const hash = await bcrypt.hash(pw, 10);
    // Compare-and-set on the old hash: two tabs using the same link can't both succeed.
    const updated = await prisma.user.updateMany({
      where: { id: r.user.id, password: current.password },
      data: { password: hash, tokenVersion: { increment: 1 }, sessionsValidAfter: new Date() },
    });
    if (updated.count !== 1) throw new UserError("This link was already used. Sign in, or ask for a new link.");
    clearSessionStateCache();
    await prisma.auditLog.create({ data: { userId: r.user.id, action: "PASSWORD_SET_WITH_LINK", details: r.purpose } }).catch(() => {});
    return { email: r.user.email };
  });
}

/**
 * Public "Forgot password?": emails a reset link if the account exists. Always answers the same,
 * so it can't be used to find out who has an account. Without email set up it says so.
 */
export async function requestPasswordReset(email: string): Promise<ActionResult<{ emailConfigured: boolean }>> {
  return runAction("requestPasswordReset", async () => {
    const address = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 200) throw new UserError("Enter the email you sign in with.");
    const ip = await clientIp();
    if (!checkRateLimit(`forgot-ip:${ip}`, 5, 15 * 60 * 1000) || !checkRateLimit(`forgot-email:${address}`, 3, 60 * 60 * 1000)) {
      throw new UserError("Too many requests. Wait a few minutes and try again.");
    }
    const emailConfigured = isEmailConfigured();
    if (!emailConfigured) return { emailConfigured };
    const user = await findStaffUserByEmail(address);
    if (user && user.role !== "SUPERADMIN") {
      await issuePasswordLink(user.id, "reset").catch((error) => console.error("[requestPasswordReset] link failed", error));
    }
    return { emailConfigured };
  });
}
