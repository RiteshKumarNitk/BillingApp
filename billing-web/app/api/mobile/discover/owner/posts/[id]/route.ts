import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { log } from '@/lib/logger';
import { readJson, requireDiscoverOwner } from '@/lib/discover/auth';
import { getMusicTrack } from '@/lib/discover/music';
import { deleteDiscoverAssets, parseStoredMedia } from '@/lib/discover/media';
import { firstIssue, updatePostSchema } from '@/lib/discover/validation';
import { ownerPostSelect, toOwnerPost } from '@/lib/discover/serialize';

// /api/mobile/discover/owner/posts/:id — only posts of the owner's own cafe.
//   PATCH  { caption?, musicTrackId? (null = no music), productId? (null = none), hidden? }
//          hidden: true hides the post from customers; false shows it again, except a post hidden
//          after reports (or removed by support), which only support can restore.
//   DELETE removes the post, its likes, saves and reports, and its files in Cloudinary.
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const { tenant } = auth.owner;
  const parsed = updatePostSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: firstIssue(parsed.error) }, { status: 400 });
  const body = parsed.data;
  try {
    const { id } = await params;
    const post = await prisma.discoverPost.findFirst({ where: { id, tenantId: tenant.id }, select: { id: true, hiddenReason: true, reportCount: true } });
    if (!post) return corsResponse({ error: 'Post not found' }, { status: 404 });
    if (body.musicTrackId && !getMusicTrack(body.musicTrackId)) {
      return corsResponse({ error: "That music track isn't available." }, { status: 400 });
    }
    if (body.productId) {
      const product = await prisma.product.findFirst({ where: { id: body.productId, tenantId: tenant.id }, select: { id: true } });
      if (!product) return corsResponse({ error: "That item isn't on your menu." }, { status: 400 });
    }
    if (body.hidden === false && post.hiddenReason === 'REPORTS') {
      return corsResponse({
        error: post.reportCount === 0
          ? "CafeOS removed this post after checking reports, so it can't be shown again. You can delete it."
          : 'This post was hidden after customers reported it. CafeOS support will check it.',
      }, { status: 403 });
    }
    const updated = await prisma.discoverPost.update({
      where: { id },
      data: {
        ...(body.caption !== undefined ? { caption: body.caption } : {}),
        ...(body.musicTrackId !== undefined ? { musicTrackId: body.musicTrackId } : {}),
        ...(body.productId !== undefined ? { productId: body.productId } : {}),
        ...(body.hidden === true ? { status: 'HIDDEN', hiddenReason: post.hiddenReason ?? 'OWNER' } : {}),
        ...(body.hidden === false ? { status: 'PUBLISHED', hiddenReason: null } : {}),
      },
      select: ownerPostSelect,
    });
    return corsResponse({ post: toOwnerPost(updated) });
  } catch (error) {
    log.error('discover.post_update_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Ctx) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  const { tenant } = auth.owner;
  try {
    const { id } = await params;
    const post = await prisma.discoverPost.findFirst({ where: { id, tenantId: tenant.id }, select: { id: true, media: true } });
    if (!post) return corsResponse({ error: 'Post not found' }, { status: 404 });
    await prisma.discoverPost.delete({ where: { id } });
    await deleteDiscoverAssets(parseStoredMedia(post.media));
    log.info('discover.post_deleted', { tenantId: tenant.id, postId: id });
    return corsResponse({ ok: true });
  } catch (error) {
    log.error('discover.post_delete_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
