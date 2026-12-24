import prisma from '@/lib/prisma';
import { SITE_URL } from '@/lib/marketing/seo';
import { cafePublicSelect, toPublicCafe } from '@/lib/cafes/cafePublicFields';
import { getMusicTrack, toPublicTrack } from './music';
import { parseStoredMedia, type StoredMedia } from './media';
import { reviewerName } from './format';

export { reviewerName, encodeCursor, decodeCursor, beforeCursor, clampLimit } from './format';

// What the app gets for a media item (the Cloudinary public id stays on the server).
function publicMedia(m: StoredMedia) {
  return { type: m.type, url: m.url, thumbUrl: m.thumbUrl, posterUrl: m.posterUrl, width: m.width, height: m.height, durationSec: m.durationSec };
}

// Response shapes for the Discover API. The cafe object is the same public shape the app's cafe
// list returns (lib/cafes/cafePublicFields.ts), so the app can open the cafe page and menu from a
// post without another request.

export const postSelect = {
  id: true,
  tenantId: true,
  kind: true,
  caption: true,
  media: true,
  musicTrackId: true,
  shareCount: true,
  createdAt: true,
  tenant: { select: cafePublicSelect },
  product: { select: { id: true, name: true, salePrice: true, imageUrl: true, isAvailable: true, tenantId: true } },
  _count: { select: { likes: true, saves: true } },
} as const;

type PostRow = {
  id: string;
  tenantId: string;
  kind: string;
  caption: string;
  media: unknown;
  musicTrackId: string | null;
  shareCount: number;
  createdAt: Date;
  tenant: Parameters<typeof toPublicCafe>[0] & { id: string; websiteSlug?: string | null };
  product: { id: string; name: string; salePrice: number; imageUrl: string | null; isAvailable: boolean; tenantId: string } | null;
  _count: { likes: number; saves: number };
};

export interface RatingSummary {
  average: number | null;
  count: number;
}

export function cafeShareUrl(cafe: { id: string; websiteSlug?: string | null }): string {
  return `${SITE_URL}/s/${encodeURIComponent(cafe.websiteSlug || cafe.id)}`;
}

export function toFeedPost(
  row: PostRow,
  ctx: { liked: Set<string>; saved: Set<string>; ratings: Map<string, RatingSummary> },
) {
  const track = getMusicTrack(row.musicTrackId);
  // A featured item only shows while it's on the menu (and always from the same cafe).
  const product = row.product && row.product.isAvailable && row.product.tenantId === row.tenantId
    ? { id: row.product.id, name: row.product.name, salePrice: row.product.salePrice, imageUrl: row.product.imageUrl }
    : null;
  return {
    id: row.id,
    kind: row.kind,
    caption: row.caption,
    media: parseStoredMedia(row.media).map(publicMedia),
    music: track ? toPublicTrack(track) : null,
    product,
    createdAt: row.createdAt.toISOString(),
    likeCount: row._count.likes,
    saveCount: row._count.saves,
    shareCount: row.shareCount,
    likedByMe: ctx.liked.has(row.id),
    savedByMe: ctx.saved.has(row.id),
    shareUrl: cafeShareUrl(row.tenant),
    cafe: { ...toPublicCafe(row.tenant), rating: ctx.ratings.get(row.tenantId) ?? { average: null, count: 0 } },
  };
}

export async function viewerFlags(customerId: string | null, postIds: string[]) {
  if (!customerId || postIds.length === 0) return { liked: new Set<string>(), saved: new Set<string>() };
  const [likes, saves] = await Promise.all([
    prisma.discoverLike.findMany({ where: { customerId, postId: { in: postIds } }, select: { postId: true } }),
    prisma.discoverSave.findMany({ where: { customerId, postId: { in: postIds } }, select: { postId: true } }),
  ]);
  return { liked: new Set(likes.map((l) => l.postId)), saved: new Set(saves.map((s) => s.postId)) };
}

export async function ratingSummaries(tenantIds: string[]): Promise<Map<string, RatingSummary>> {
  const ids = [...new Set(tenantIds)];
  if (ids.length === 0) return new Map();
  const rows = await prisma.discoverReview.groupBy({
    by: ['tenantId'],
    where: { tenantId: { in: ids }, status: 'PUBLISHED' },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.tenantId, { average: r._avg.rating == null ? null : Math.round(r._avg.rating * 10) / 10, count: r._count._all }]));
}

export async function feedPosts(rows: PostRow[], customerId: string | null) {
  const [flags, ratings] = await Promise.all([
    viewerFlags(customerId, rows.map((r) => r.id)),
    ratingSummaries(rows.map((r) => r.tenantId)),
  ]);
  return rows.map((r) => toFeedPost(r, { ...flags, ratings }));
}

// ── Reviews ────────────────────────────────────────────────────────────────────────────────────

export const reviewSelect = {
  id: true,
  tenantId: true,
  customerId: true,
  rating: true,
  comment: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { name: true } },
} as const;

type ReviewRow = {
  id: string;
  tenantId: string;
  customerId: string;
  rating: number;
  comment: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  customer: { name: string };
};

// Reviewers with a completed order at this cafe get an "Ordered here" badge.
export async function orderedHere(tenantId: string, customerIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(customerIds)];
  if (ids.length === 0) return new Set();
  const rows = await prisma.orderRequest.findMany({
    where: { tenantId, customerAccountId: { in: ids }, status: 'COMPLETED' },
    select: { customerAccountId: true },
    distinct: ['customerAccountId'],
  });
  return new Set(rows.map((r) => r.customerAccountId).filter((v): v is string => !!v));
}

export function toPublicReview(r: ReviewRow, opts: { ordered: Set<string>; viewerId: string | null; includeStatus?: boolean }) {
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    authorName: reviewerName(r.customer.name),
    orderedHere: opts.ordered.has(r.customerId),
    isMine: opts.viewerId === r.customerId,
    createdAt: r.createdAt.toISOString(),
    edited: r.updatedAt.getTime() - r.createdAt.getTime() > 60_000,
    ...(opts.includeStatus ? { status: r.status } : {}),
  };
}

export async function ratingBreakdown(tenantId: string) {
  const rows = await prisma.discoverReview.groupBy({
    by: ['rating'],
    where: { tenantId, status: 'PUBLISHED' },
    _count: { _all: true },
  });
  const distribution: Record<'1' | '2' | '3' | '4' | '5', number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  let total = 0;
  let sum = 0;
  for (const r of rows) {
    const key = String(r.rating) as keyof typeof distribution;
    if (key in distribution) {
      distribution[key] = r._count._all;
      total += r._count._all;
      sum += r.rating * r._count._all;
    }
  }
  return { average: total ? Math.round((sum / total) * 10) / 10 : null, count: total, distribution };
}

// ── Owner view ─────────────────────────────────────────────────────────────────────────────────

export const ownerPostSelect = {
  id: true,
  kind: true,
  caption: true,
  media: true,
  musicTrackId: true,
  status: true,
  hiddenReason: true,
  shareCount: true,
  reportCount: true,
  createdAt: true,
  product: { select: { id: true, name: true, salePrice: true, imageUrl: true, isAvailable: true } },
  _count: { select: { likes: true, saves: true } },
} as const;

type OwnerPostRow = {
  id: string;
  kind: string;
  caption: string;
  media: unknown;
  musicTrackId: string | null;
  status: string;
  hiddenReason: string | null;
  shareCount: number;
  reportCount: number;
  createdAt: Date;
  product: { id: string; name: string; salePrice: number; imageUrl: string | null; isAvailable: boolean } | null;
  _count: { likes: number; saves: number };
};

export function toOwnerPost(row: OwnerPostRow) {
  const track = getMusicTrack(row.musicTrackId);
  return {
    id: row.id,
    kind: row.kind,
    caption: row.caption,
    media: parseStoredMedia(row.media).map(publicMedia),
    music: track ? toPublicTrack(track) : null,
    product: row.product,
    status: row.status,
    hiddenReason: row.hiddenReason,
    createdAt: row.createdAt.toISOString(),
    likeCount: row._count.likes,
    saveCount: row._count.saves,
    shareCount: row.shareCount,
    reportCount: row.reportCount,
  };
}
