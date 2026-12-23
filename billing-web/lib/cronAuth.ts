import { safeEqual } from '@/lib/utils/safeCompare';

// Shared auth for /api/cron/* routes. These are called by the hosting platform's scheduler with no
// session cookie (proxy.ts allowlists /api/cron), so the CRON_SECRET is the only authentication.
//
// Only `Authorization: Bearer <CRON_SECRET>` is accepted (what Vercel Cron sends). The old
// `?secret=` query form was removed (L1): a secret in the URL is written to access logs, proxy logs
// and monitoring tools. No scheduler was configured when it was removed (runbook §4).
//
// In production a missing CRON_SECRET refuses every call rather than leaving the jobs open; in
// development the check is skipped when no secret is configured so the jobs can be run by hand.
export function isAuthorizedCronRequest(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return process.env.NODE_ENV !== 'production';
  }

  const header = request.headers.get('authorization');
  const bearer = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
  return safeEqual(bearer, expected);
}
