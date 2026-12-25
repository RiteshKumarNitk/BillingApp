import { randomBytes } from 'node:crypto';
import prisma from '@/lib/prisma';
import { SITE_URL } from '@/lib/marketing/seo';
import { sendEmail, EmailTemplates, isEmailConfigured } from '@/lib/mail';
import { LinkPurpose, passwordFingerprint, readPasswordLink, signPasswordLink } from '@/lib/auth/passwordLinkToken';

// Database side of the "set your password" links (token format: lib/auth/passwordLinkToken.ts).
// docs/ONBOARDING.md, "Password links".

function linkSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set; password links cannot be signed');
  return secret;
}

/** An unguessable password for accounts whose owner will choose their own through a link. */
export function unusablePassword(): string {
  return randomBytes(32).toString('base64url');
}

export function expiresText(expiresAt: Date): string {
  const hours = Math.round((expiresAt.getTime() - Date.now()) / 3_600_000);
  return hours >= 48 ? `in ${Math.round(hours / 24)} days` : `in ${hours} hours`;
}

export type PasswordLink = { url: string; expiresAt: Date; emailSent: boolean; emailConfigured: boolean };

/**
 * Makes a link for one staff account and emails it. The link is also returned so the screen can
 * show it (copy / WhatsApp) while email isn't set up. Callers check who may do this.
 */
export async function issuePasswordLink(userId: string, purpose: LinkPurpose, invitedBy?: string | null): Promise<PasswordLink> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, password: true, tenant: { select: { name: true } } },
  });
  if (!user) throw new Error('User not found');
  const token = signPasswordLink({ userId: user.id, purpose, passwordHash: user.password }, linkSecret());
  const read = readPasswordLink(token, linkSecret());
  if (!read.ok) throw new Error('Could not create password link');
  const url = `${SITE_URL}/auth/set-password?token=${encodeURIComponent(token)}`;

  const emailConfigured = isEmailConfigured();
  let emailSent = false;
  if (emailConfigured) {
    const sent = await sendEmail({
      to: user.email,
      subject: purpose === 'invite' ? `You're invited to ${user.tenant.name} on CafeOS` : 'Set a new CafeOS password',
      html: EmailTemplates.PasswordLink({ name: user.name ?? 'there', tenantName: user.tenant.name, url, purpose, expiresText: expiresText(read.expiresAt), invitedBy }),
    });
    emailSent = sent.success;
  }
  return { url, expiresAt: read.expiresAt, emailSent, emailConfigured };
}

export type ResolvedLink =
  | { ok: true; user: { id: string; name: string | null; email: string; tenantName: string }; purpose: LinkPurpose }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' };

/** Checks a link against the account as it is now: a link stops working once a password is set. */
export async function resolvePasswordLink(token: unknown): Promise<ResolvedLink> {
  const read = readPasswordLink(token, linkSecret());
  if (!read.ok) return { ok: false, reason: read.reason === 'expired' ? 'expired' : 'invalid' };
  const user = await prisma.user.findUnique({
    where: { id: read.userId },
    select: { id: true, name: true, email: true, password: true, role: true, tenant: { select: { name: true } } },
  });
  if (!user || user.role === 'SUPERADMIN') return { ok: false, reason: 'invalid' };
  if (passwordFingerprint(user.password) !== read.fingerprint) return { ok: false, reason: 'used' };
  return { ok: true, purpose: read.purpose, user: { id: user.id, name: user.name, email: user.email, tenantName: user.tenant.name } };
}
