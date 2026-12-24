import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { readJson, requireCustomer } from '@/lib/discover/auth';
import { firstIssue, reportSchema } from '@/lib/discover/validation';
import { reportReview } from '@/lib/discover/moderation';

// POST /api/mobile/discover/reviews/:id/report { reason, details? } — signed-in customers.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return auth.response;
  if (!checkRateLimit(`discover-report:${auth.customerId}`, 20, 60 * 60 * 1000)) {
    return corsResponse({ error: 'Too many reports. Please try again later.' }, { status: 429 });
  }
  const parsed = reportSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: firstIssue(parsed.error) }, { status: 400 });
  try {
    const { id } = await params;
    const review = await prisma.discoverReview.findUnique({ where: { id }, select: { customerId: true } });
    if (!review) return corsResponse({ error: 'This review is no longer available.' }, { status: 404 });
    if (review.customerId === auth.customerId) return corsResponse({ error: "You can't report your own review." }, { status: 400 });
    const result = await reportReview(id, { customerId: auth.customerId }, parsed.data.reason, parsed.data.details);
    if (result.hidden) log.warn('discover.review_hidden_by_reports', { reviewId: id });
    return corsResponse({ ok: true, alreadyReported: result.alreadyReported });
  } catch (error) {
    log.error('discover.report_review_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
