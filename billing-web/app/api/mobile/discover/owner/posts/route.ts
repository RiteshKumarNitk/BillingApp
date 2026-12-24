import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { DISCOVER_LIMITS } from '@/lib/discover/constants';
import { readJson, requireDiscoverOwner } from '@/lib/discover/auth';
import { getMusicTrack } from '@/lib/discover/music';
import { verifyDiscoverUploads } from '@/lib/discover/media';
import { createPostSchema, firstIssue, postKindFor } from '@/lib/discover/validation';
import {
  beforeCursor, cafeShareUrl, clampLimit, decodeCursor, encodeCursor, ownerPostSelect, ratingSummaries, toOwnerPost,
} from '@/lib/discover/serialize';

// /api/mobile/discover/owner/posts — the cafe owner's own posts (staff app token, owner only).
//   GET   all of this cafe's posts, newest first, including hidden ones, with their counts
//   POST  { caption?, media: [{ type, publicId }], musicTrackId?, productId? } publish a post.
//         media are files the app uploaded with a signature from ./upload; each is checked
//         against Cloudinary before the post is saved.
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const { tenant, listed } = auth.owner;
  try {
    const { searchParams } = new URL(request.url);
    const limit = clampLimit(searchParams.get('limit'), 20, 50);
    const cursor = decodeCursor(searchParams.get('cursor'));
    const [rows, postsToday, ratings] = await Promise.all([
      prisma.discoverPost.findMany({
        where: { tenantId: tenant.id, ...beforeCursor(cursor) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: ownerPostSelect,
      }),
      prisma.discoverPost.count({ where: { tenantId: tenant.id, createdAt: { gte: new Date(Date.now() - DAY_MS) } } }),
      ratingSummaries([tenant.id]),
    ]);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return corsResponse({
      cafe: { ...tenant, listed, shareUrl: cafeShareUrl(tenant) },
      rating: ratings.get(tenant.id) ?? { average: null, count: 0 },
      postsToday,
      postsPerDayLimit: DISCOVER_LIMITS.postsPerCafePerDay,
      posts: page.map(toOwnerPost),
      nextCursor: rows.length > limit && last ? encodeCursor(last.createdAt, last.id) : null,
    });
  } catch (error) {
    log.error('discover.owner_posts_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const { tenant, user } = auth.owner;
  if (!checkRateLimit(`discover-post:${user.id}`, 30, 10 * 60 * 1000)) {
    return corsResponse({ error: 'Too many posts. Please wait a few minutes.' }, { status: 429 });
  }
  const parsed = createPostSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: firstIssue(parsed.error) }, { status: 400 });
  const body = parsed.data;
  const kind = postKindFor(body.media);
  if ('error' in kind) return corsResponse({ error: kind.error }, { status: 400 });
  if (body.musicTrackId && !getMusicTrack(body.musicTrackId)) {
    return corsResponse({ error: "That music track isn't available." }, { status: 400 });
  }
  try {
    if (body.productId) {
      const product = await prisma.product.findFirst({ where: { id: body.productId, tenantId: tenant.id }, select: { id: true } });
      if (!product) return corsResponse({ error: "That item isn't on your menu." }, { status: 400 });
    }
    const today = await prisma.discoverPost.count({ where: { tenantId: tenant.id, createdAt: { gte: new Date(Date.now() - DAY_MS) } } });
    if (today >= DISCOVER_LIMITS.postsPerCafePerDay) {
      return corsResponse({ error: `You can share up to ${DISCOVER_LIMITS.postsPerCafePerDay} posts a day. Try again tomorrow.` }, { status: 429 });
    }
    const verified = await verifyDiscoverUploads(tenant.id, body.media);
    if (!verified.ok) return corsResponse({ error: verified.error }, { status: verified.status });

    const post = await prisma.discoverPost.create({
      data: {
        tenantId: tenant.id,
        createdById: user.id,
        kind: kind.kind,
        caption: body.caption,
        media: JSON.parse(JSON.stringify(verified.media)),
        musicTrackId: body.musicTrackId ?? null,
        productId: body.productId ?? null,
      },
      select: ownerPostSelect,
    });
    log.info('discover.post_created', { tenantId: tenant.id, postId: post.id, kind: kind.kind, media: verified.media.length });
    return corsResponse({ post: toOwnerPost(post) }, { status: 201 });
  } catch (error) {
    log.error('discover.post_create_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
