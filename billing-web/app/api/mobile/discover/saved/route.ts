import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { log } from '@/lib/logger';
import { requireCustomer, visiblePostWhere } from '@/lib/discover/auth';
import { clampLimit, decodeCursor, encodeCursor, feedPosts, postSelect } from '@/lib/discover/serialize';

// GET /api/mobile/discover/saved — the signed-in customer's saved posts, most recently saved
// first. Posts that were hidden or whose cafe left the app are skipped.
export async function GET(request: Request) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return auth.response;
  try {
    const { searchParams } = new URL(request.url);
    const limit = clampLimit(searchParams.get('limit'), 20, 50);
    const cursor = decodeCursor(searchParams.get('cursor'));
    const saves = await prisma.discoverSave.findMany({
      where: {
        customerId: auth.customerId,
        post: visiblePostWhere,
        ...(cursor ? { OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, postId: { lt: cursor.id } }] } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { postId: 'desc' }],
      take: limit + 1,
      select: { postId: true, createdAt: true, post: { select: postSelect } },
    });
    const page = saves.slice(0, limit);
    const last = page[page.length - 1];
    return corsResponse({
      posts: await feedPosts(page.map((s) => s.post), auth.customerId),
      nextCursor: saves.length > limit && last ? encodeCursor(last.createdAt, last.postId) : null,
    });
  } catch (error) {
    log.error('discover.saved_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
