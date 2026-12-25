import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

// "Set your password" links for staff accounts (new owners, invited staff, password resets made
// by the owner or the superadmin). No database table: the token is signed with the server secret
// and carries a fingerprint of the account's current password hash, so it stops working as soon
// as a password is set (single use) and when it expires. Pure; the database side is
// lib/auth/passwordLink.ts. docs/ONBOARDING.md, "Password links".

export type LinkPurpose = 'invite' | 'reset';
export const LINK_TTL_SECONDS: Record<LinkPurpose, number> = { invite: 7 * 24 * 3600, reset: 24 * 3600 };

type Payload = { v: 1; uid: string; p: LinkPurpose; fp: string; exp: number };

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const key = (secret: string) => createHash('sha256').update(`${secret}:cafeos-password-link`).digest();

export function passwordFingerprint(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('base64url').slice(0, 22);
}

export function signPasswordLink(args: { userId: string; purpose: LinkPurpose; passwordHash: string; now?: number }, secret: string): string {
  if (!secret) throw new Error('No secret for password links');
  const now = Math.floor((args.now ?? Date.now()) / 1000);
  const payload: Payload = { v: 1, uid: args.userId, p: args.purpose, fp: passwordFingerprint(args.passwordHash), exp: now + LINK_TTL_SECONDS[args.purpose] };
  const body = b64(JSON.stringify(payload));
  const sig = b64(createHmac('sha256', key(secret)).update(body).digest());
  return `${body}.${sig}`;
}

export type ReadResult =
  | { ok: true; userId: string; purpose: LinkPurpose; fingerprint: string; expiresAt: Date }
  | { ok: false; reason: 'malformed' | 'signature' | 'expired' };

/** Checks shape, signature and expiry. The caller still compares the fingerprint with the account. */
export function readPasswordLink(token: unknown, secret: string, now = Date.now()): ReadResult {
  if (typeof token !== 'string' || token.length > 600) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'malformed' };
  const expected = createHmac('sha256', key(secret)).update(parts[0]).digest();
  let given: Buffer;
  try { given = Buffer.from(parts[1], 'base64url'); } catch { return { ok: false, reason: 'malformed' }; }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: 'signature' };
  let payload: Payload;
  try { payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { return { ok: false, reason: 'malformed' }; }
  if (payload?.v !== 1 || typeof payload.uid !== 'string' || (payload.p !== 'invite' && payload.p !== 'reset') || typeof payload.fp !== 'string' || typeof payload.exp !== 'number') {
    return { ok: false, reason: 'malformed' };
  }
  if (payload.exp * 1000 <= now) return { ok: false, reason: 'expired' };
  return { ok: true, userId: payload.uid, purpose: payload.p, fingerprint: payload.fp, expiresAt: new Date(payload.exp * 1000) };
}
