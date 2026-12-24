import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { DISCOVER_LIMITS } from '@/lib/discover/constants';
import { optionalCustomerId, visiblePostWhere } from '@/lib/discover/auth';
import { beforeCursor, clampLimit, decodeCursor, encodeCursor, feedPosts, postSelect } from '@/lib/discover/serialize';

// GET /api/mobile/discover/feed — the Discover reels, newest first. Public (guests can browse);
// with a customer token each post also says whether this customer liked/saved it.
// Query: cursor (from the previous page's nextCursor), limit (default 8, max 20), tenantId (one
// cafe's posts), exclude (comma-separated cafe ids the customer chose to hide).
export async function GET(request: Request) {
  try {
    if (!checkRateLimit(`discover-feed:${getClientIp(request)}`, 120, 60 * 1000)) {
      return corsResponse({ error: 'Too many requests' }, { status: 429 });
    }
    const { searchParams } = new URL(request.url);
    const limit = clampLimit(searchParams.get('limit'), DISCOVER_LIMITS.feedPageDefault, DISCOVER_LIMITS.feedPageMax);
    const cursor = decodeCursor(searchParams.get('cursor'));
    const tenantId = searchParams.get('tenantId')?.trim() || null;
    const exclude = (searchParams.get('exclude') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s.length <= 64)
      .slice(0, DISCOVER_LIMITS.excludeCafesMax);

    const customerId = await optionalCustomerId(request);
    const rows = await prisma.discoverPost.findMany({
      where: {
        ...visiblePostWhere,
        ...(tenantId ? { tenantId } : {}),
        ...(exclude.length && !tenantId ? { tenantId: { notIn: exclude } } : {}),
        ...beforeCursor(cursor),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: postSelect,
    });
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return corsResponse({
      posts: await feedPosts(page, customerId),
      nextCursor: rows.length > limit && last ? encodeCursor(last.createdAt, last.id) : null,
    });
  } catch (error) {
    log.error('discover.feed_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
