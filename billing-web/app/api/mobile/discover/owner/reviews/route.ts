import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { log } from '@/lib/logger';
import { DISCOVER_LIMITS } from '@/lib/discover/constants';
import { requireDiscoverOwner } from '@/lib/discover/auth';
import { beforeCursor, decodeCursor, encodeCursor, orderedHere, ratingBreakdown, reviewSelect, toPublicReview } from '@/lib/discover/serialize';

// GET /api/mobile/discover/owner/reviews — every review of the owner's cafe, newest first,
// including ones hidden after reports (with their status). Owners can report a review but can't
// hide or delete it themselves.
export async function GET(request: Request) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const tenantId = auth.owner.tenant.id;
  try {
    const cursor = decodeCursor(new URL(request.url).searchParams.get('cursor'));
    const rows = await prisma.discoverReview.findMany({
      where: { tenantId, ...beforeCursor(cursor) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: DISCOVER_LIMITS.reviewsPageSize + 1,
      select: reviewSelect,
    });
    const page = rows.slice(0, DISCOVER_LIMITS.reviewsPageSize);
    const [ordered, rating] = await Promise.all([orderedHere(tenantId, page.map((r) => r.customerId)), ratingBreakdown(tenantId)]);
    const reported = await prisma.discoverReport.findMany({
      where: { reviewId: { in: page.map((r) => r.id) }, reporterUserId: auth.owner.user.id },
      select: { reviewId: true },
    });
    const reportedIds = new Set(reported.map((r) => r.reviewId));
    const last = page[page.length - 1];
    return corsResponse({
      rating,
      reviews: page.map((r) => ({ ...toPublicReview(r, { ordered, viewerId: null, includeStatus: true }), reportedByMe: reportedIds.has(r.id) })),
      nextCursor: rows.length > page.length && last ? encodeCursor(last.createdAt, last.id) : null,
    });
  } catch (error) {
    log.error('discover.owner_reviews_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
