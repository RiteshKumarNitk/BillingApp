// Cafe onboarding: rules shared by sign-up, the superadmin review screen and the login messages.
// Pure (no database), so they are unit tested (tests/unit/onboarding.test.ts). docs/ONBOARDING.md.

/** CafeOS is for cafes only: every new business is a cafe (sign-up, superadmin "Add business"). */
export const ONBOARDING_BUSINESS_TYPE = 'CAFE';

/** New passwords chosen through a set-password link. Sign-up keeps its own 6-character minimum. */
export const LINK_PASSWORD_MIN = 8;

// GSTIN: 2-digit state code, 10-character PAN, entity number, "Z", check character.
const GSTIN = /^([0-9]{2})([A-Z]{5}[0-9]{4}[A-Z])([1-9A-Z])Z([0-9A-Z])$/;
const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export type GstinCheck =
  | { status: 'missing' }
  | { status: 'invalid'; message: string }
  | { status: 'valid'; stateCode: string; pan: string };

/** Format and check-digit test only: it says nothing about whether the GSTIN is registered. */
export function checkGstin(raw: string | null | undefined): GstinCheck {
  const g = (raw ?? '').trim().toUpperCase();
  if (!g) return { status: 'missing' };
  const m = GSTIN.exec(g);
  if (!m) return { status: 'invalid', message: 'Not in GSTIN format (15 characters, e.g. 08ABCDE1234F1Z5).' };
  const state = Number(m[1]);
  if (state < 1 || state > 38) return { status: 'invalid', message: `State code ${m[1]} doesn't exist.` };
  // Check character: weighted base-36 sum over the first 14 characters (GSTN's published method).
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = GSTIN_CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  const check = GSTIN_CHARS[(36 - (sum % 36)) % 36];
  if (check !== g[14]) return { status: 'invalid', message: 'The last character (check digit) is wrong; probably a typing mistake.' };
  return { status: 'valid', stateCode: m[1], pan: m[2] };
}

export const TENANT_STATUS = { pending: 'PENDING', active: 'ACTIVE', inactive: 'INACTIVE', rejected: 'REJECTED' } as const;

/**
 * What a cafe's staff see when they sign in with the right password but the cafe can't be used.
 * Only shown after the password was checked, so it doesn't reveal anything to a stranger.
 */
export function blockedLoginMessage(status: string | null | undefined, opts: { supportContact?: string | null; reason?: string | null } = {}): string {
  const contact = opts.supportContact ? ` Questions? ${opts.supportContact}.` : '';
  switch (status) {
    case TENANT_STATUS.pending:
      return `Your cafe is being reviewed. We usually approve new cafes within one working day, and you can sign in as soon as it's approved.${contact}`;
    case TENANT_STATUS.rejected:
      return opts.reason
        ? `Your cafe's registration wasn't approved: ${opts.reason}${contact}`
        : `Your cafe's registration wasn't approved.${contact}`;
    default:
      return `This cafe's account is paused, so staff can't sign in right now.${contact}`;
  }
}

/** A rejection needs a reason the owner can act on. */
export function cleanRejectionReason(raw: unknown): string {
  const t = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  if (t.length < 10) throw new Error('Write a reason of at least 10 characters; the owner receives it.');
  if (t.length > 500) throw new Error('Keep the reason under 500 characters.');
  return t;
}

/** An Indian mobile number as "+91XXXXXXXXXX", or null. Accepts spaces, dashes, +91, 91 or 0 in front. */
export function normalizeIndianMobile(raw: string | null | undefined): string | null {
  const digits = (raw ?? '').replace(/[\s().-]/g, '').replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** Digits for a wa.me / tel: link ("919876543210"), or null when the number isn't usable. */
export function whatsappNumber(raw: string | null | undefined): string | null {
  const n = normalizeIndianMobile(raw);
  return n ? n.slice(1) : null;
}

/** The superadmin's own tenant (seeded); never listed as a cafe. */
export const PLATFORM_TENANT_NAME = 'System Administration';

/** A UPI ID ("name@bank") as printed on bills for the customer to pay to. */
export function isValidUpiId(raw: string | null | undefined): boolean {
  return /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,63}$/.test((raw ?? '').trim());
}

export const BILL_FOOTER_MAX = 200;

export const TRIAL_WARNING_DAYS = 7;

/** For the trial banner: days left when a TRIAL ends within the warning window, else null. */
export function trialEndingNotice(sub: { status: string; endDate: Date; trialEndDate?: Date | null } | null, now = new Date()): { daysLeft: number; endsAt: Date } | null {
  if (!sub || sub.status !== 'TRIAL') return null;
  const endsAt = sub.trialEndDate ?? sub.endDate;
  const ms = endsAt.getTime() - now.getTime();
  if (ms < 0 || ms > TRIAL_WARNING_DAYS * 24 * 3600 * 1000) return null;
  return { daysLeft: Math.ceil(ms / (24 * 3600 * 1000)), endsAt };
}

/** The ways one mobile number may be stored (older rows kept it as typed), for duplicate checks. */
export function phoneVariants(raw: string | null | undefined): string[] {
  const typed = (raw ?? '').trim();
  const n = normalizeIndianMobile(typed);
  const ten = n ? n.slice(3) : null;
  return [...new Set([typed, ...(ten ? [n!, ten, `91${ten}`, `0${ten}`, `+91 ${ten}`, `${ten.slice(0, 5)} ${ten.slice(5)}`, `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`] : [])].filter(Boolean))];
}
