import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { cafePublicSelect, toPublicCafe } from '@/lib/cafes/cafePublicFields';
import { listedCafeWhere, optionalCustomerId } from '@/lib/discover/auth';
import { parseStoredMedia } from '@/lib/discover/media';
import { cafeShareUrl, orderedHere, ratingBreakdown, reviewSelect, toPublicReview } from '@/lib/discover/serialize';

// GET /api/mobile/discover/cafes/:id — the cafe profile preview in Discover: the cafe, its rating
// (average, count, 1-5 star breakdown), the latest reviews, the signed-in customer's own review
// and a grid of the cafe's latest posts. Public.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!checkRateLimit(`discover-cafe:${getClientIp(request)}`, 120, 60 * 1000)) {
      return corsResponse({ error: 'Too many requests' }, { status: 429 });
    }
    const { id } = await params;
    const tenant = await prisma.tenant.findFirst({ where: { id, ...listedCafeWhere }, select: cafePublicSelect });
    if (!tenant) return corsResponse({ error: 'Cafe not found' }, { status: 404 });

    const customerId = await optionalCustomerId(request);
    const [rating, reviews, mine, posts, postCount] = await Promise.all([
      ratingBreakdown(id),
      prisma.discoverReview.findMany({
        where: { tenantId: id, status: 'PUBLISHED' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
        select: reviewSelect,
      }),
      customerId ? prisma.discoverReview.findUnique({ where: { tenantId_customerId: { tenantId: id, customerId } }, select: reviewSelect }) : null,
      prisma.discoverPost.findMany({
        where: { tenantId: id, status: 'PUBLISHED' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 12,
        select: { id: true, kind: true, media: true },
      }),
      prisma.discoverPost.count({ where: { tenantId: id, status: 'PUBLISHED' } }),
    ]);
    const ordered = await orderedHere(id, [...reviews.map((r) => r.customerId), ...(mine ? [mine.customerId] : [])]);

    return corsResponse({
      cafe: { ...toPublicCafe(tenant), rating: { average: rating.average, count: rating.count } },
      rating,
      reviews: reviews.map((r) => toPublicReview(r, { ordered, viewerId: customerId })),
      myReview: mine ? toPublicReview(mine, { ordered, viewerId: customerId, includeStatus: true }) : null,
      posts: posts.map((p) => {
        const first = parseStoredMedia(p.media)[0];
        return { id: p.id, kind: p.kind, thumbUrl: first?.thumbUrl ?? null };
      }),
      postCount,
      shareUrl: cafeShareUrl(tenant),
    });
  } catch (error) {
    log.error('discover.cafe_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
