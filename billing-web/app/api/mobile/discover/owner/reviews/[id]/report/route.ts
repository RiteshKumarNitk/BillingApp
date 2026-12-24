import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { readJson, requireDiscoverOwner } from '@/lib/discover/auth';
import { firstIssue, reportSchema } from '@/lib/discover/validation';
import { reportReview } from '@/lib/discover/moderation';

// POST /api/mobile/discover/owner/reviews/:id/report { reason, details? } — the owner reports a
// review of their own cafe. Counts as one report, like a customer's; it doesn't hide it on its own.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const { tenant, user } = auth.owner;
  if (!checkRateLimit(`discover-owner-report:${user.id}`, 20, 60 * 60 * 1000)) {
    return corsResponse({ error: 'Too many reports. Please try again later.' }, { status: 429 });
  }
  const parsed = reportSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: firstIssue(parsed.error) }, { status: 400 });
  try {
    const { id } = await params;
    const review = await prisma.discoverReview.findFirst({ where: { id, tenantId: tenant.id }, select: { id: true } });
    if (!review) return corsResponse({ error: 'Review not found' }, { status: 404 });
    const result = await reportReview(id, { userId: user.id }, parsed.data.reason, parsed.data.details);
    if (result.hidden) log.warn('discover.review_hidden_by_reports', { reviewId: id });
    return corsResponse({ ok: true, alreadyReported: result.alreadyReported });
  } catch (error) {
    log.error('discover.owner_report_review_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
