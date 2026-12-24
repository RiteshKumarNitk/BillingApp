import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { visiblePostWhere } from '@/lib/discover/auth';

// POST /api/mobile/discover/posts/:id/share — counts a share (the app opens the phone's share
// sheet itself). Public; counted at most once per device address per post every 10 minutes.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!checkRateLimit(`discover-share:${getClientIp(request)}:${id}`, 1, 10 * 60 * 1000)) {
      const post = await prisma.discoverPost.findFirst({ where: { id, ...visiblePostWhere }, select: { shareCount: true } });
      return corsResponse({ shareCount: post?.shareCount ?? 0, counted: false });
    }
    const { count } = await prisma.discoverPost.updateMany({ where: { id, ...visiblePostWhere }, data: { shareCount: { increment: 1 } } });
    if (count === 0) return corsResponse({ error: 'This post is no longer available.' }, { status: 404 });
    const post = await prisma.discoverPost.findUnique({ where: { id }, select: { shareCount: true } });
    return corsResponse({ shareCount: post?.shareCount ?? 0, counted: true });
  } catch (error) {
    log.error('discover.share_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
