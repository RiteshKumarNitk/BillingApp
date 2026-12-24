import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { DISCOVER_LIMITS } from '@/lib/discover/constants';
import { listedCafeWhere, optionalCustomerId, readJson, requireCustomer } from '@/lib/discover/auth';
import { firstIssue, reviewSchema } from '@/lib/discover/validation';
import {
  decodeCursor, encodeCursor, orderedHere, ratingBreakdown, reviewSelect, toPublicReview, beforeCursor,
} from '@/lib/discover/serialize';

// /api/mobile/discover/cafes/:id/reviews
//   GET    public list of the cafe's reviews, newest first (cursor pagination)
//   PUT    { rating 1-5, comment? } create or update the signed-in customer's review (one per cafe)
//   DELETE remove the signed-in customer's review
type Ctx = { params: Promise<{ id: string }> };

async function listedCafe(id: string) {
  return prisma.tenant.findFirst({ where: { id, ...listedCafeWhere }, select: { id: true } });
}

export async function GET(request: Request, { params }: Ctx) {
  try {
    if (!checkRateLimit(`discover-reviews:${getClientIp(request)}`, 120, 60 * 1000)) {
      return corsResponse({ error: 'Too many requests' }, { status: 429 });
    }
    const { id } = await params;
    if (!(await listedCafe(id))) return corsResponse({ error: 'Cafe not found' }, { status: 404 });
    const cursor = decodeCursor(new URL(request.url).searchParams.get('cursor'));
    const customerId = await optionalCustomerId(request);
    const rows = await prisma.discoverReview.findMany({
      where: { tenantId: id, status: 'PUBLISHED', ...beforeCursor(cursor) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: DISCOVER_LIMITS.reviewsPageSize + 1,
      select: reviewSelect,
    });
    const page = rows.slice(0, DISCOVER_LIMITS.reviewsPageSize);
    const ordered = await orderedHere(id, page.map((r) => r.customerId));
    const last = page[page.length - 1];
    return corsResponse({
      reviews: page.map((r) => toPublicReview(r, { ordered, viewerId: customerId })),
      nextCursor: rows.length > page.length && last ? encodeCursor(last.createdAt, last.id) : null,
    });
  } catch (error) {
    log.error('discover.reviews_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Ctx) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return auth.response;
  if (!checkRateLimit(`discover-review-write:${auth.customerId}`, 10, 60 * 60 * 1000)) {
    return corsResponse({ error: 'Too many changes. Please try again later.' }, { status: 429 });
  }
  const parsed = reviewSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: firstIssue(parsed.error) }, { status: 400 });
  try {
    const { id } = await params;
    if (!(await listedCafe(id))) return corsResponse({ error: 'Cafe not found' }, { status: 404 });
    const { rating, comment } = parsed.data;
    // Editing keeps the review's status: a review hidden after reports stays hidden.
    const review = await prisma.discoverReview.upsert({
      where: { tenantId_customerId: { tenantId: id, customerId: auth.customerId } },
      create: { tenantId: id, customerId: auth.customerId, rating, comment },
      update: { rating, comment },
      select: reviewSelect,
    });
    const [ordered, summary] = await Promise.all([orderedHere(id, [auth.customerId]), ratingBreakdown(id)]);
    return corsResponse({ review: toPublicReview(review, { ordered, viewerId: auth.customerId, includeStatus: true }), rating: summary });
  } catch (error) {
    log.error('discover.review_save_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Ctx) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    await prisma.discoverReview.deleteMany({ where: { tenantId: id, customerId: auth.customerId } });
    return corsResponse({ ok: true, rating: await ratingBreakdown(id) });
  } catch (error) {
    log.error('discover.review_delete_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
