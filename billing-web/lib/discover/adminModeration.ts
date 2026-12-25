import prisma from '@/lib/prisma';
import type { Prisma } from '@/generated/prisma';
import { parseStoredMedia } from './media';
import { getMusicTrack } from './music';
import { reviewerName } from './format';
import { cafeShareUrl } from './serialize';
import {
  MODERATION_ACTION_LIST, MODERATION_ACTIONS, moderationState, parseAuditMarker, splitReports, summarizeReasons,
  type ModerationDecision, type ModerationKind, type ModerationState,
} from './moderationView';

// Data for the superadmin Discover reports screen. Read-only; decisions are in
// lib/actions/discoverModeration.ts. Reporters are never identified on this screen: only whether a
// report came from a customer or from the cafe itself (privacy policy, "Discover: what others can see").

const QUEUE_LIMIT = 100;
const REMOVED_LIMIT = 50;
const HISTORY_LIMIT = 60;

export type ModerationReport = { id: string; reason: string; details: string | null; from: 'customer' | 'cafe'; createdAt: string };
export type ModerationMedia = { type: 'image' | 'video'; url: string; thumbUrl: string; posterUrl: string | null };
export type ModerationDecisionInfo = { decision: ModerationDecision; at: string; by: string | null; details: string };

export type ModerationItem = {
  kind: ModerationKind;
  id: string;
  state: ModerationState;
  cafe: { id: string; name: string; url: string };
  createdAt: string;
  // post
  caption?: string;
  media?: ModerationMedia[];
  music?: string | null;
  product?: string | null;
  likes?: number;
  saves?: number;
  // review
  rating?: number;
  comment?: string | null;
  reviewer?: string;
  // reports
  pendingCount: number;
  pending: ModerationReport[];
  earlier: ModerationReport[];
  reasonSummary: string;
  waitingSince: string | null;
  lastDecision: ModerationDecisionInfo | null;
};

export type ModerationHistoryRow = { id: string; decision: ModerationDecision; at: string; by: string | null; cafe: string | null; kind: ModerationKind | null; details: string };

const tenantSelect = { id: true, name: true, websiteSlug: true } as const;
const reportSelect = { id: true, reason: true, details: true, reporterUserId: true, createdAt: true } as const;
type ReportRow = { id: string; reason: string; details: string | null; reporterUserId: string | null; createdAt: Date };

const DECISION_BY_ACTION = Object.fromEntries(Object.entries(MODERATION_ACTIONS).map(([d, a]) => [a, d as ModerationDecision]));

function toReport(r: ReportRow): ModerationReport {
  return { id: r.id, reason: r.reason, details: r.details, from: r.reporterUserId ? 'cafe' : 'customer', createdAt: r.createdAt.toISOString() };
}

function reportsPart(reports: ReportRow[], reportCount: number) {
  const { pending, earlier } = splitReports(reports, reportCount);
  const oldestPending = pending.length ? pending[pending.length - 1].createdAt : null;
  return {
    pendingCount: reportCount,
    pending: pending.map(toReport),
    earlier: earlier.map(toReport),
    reasonSummary: summarizeReasons(pending.length ? pending : earlier),
    waitingSince: oldestPending ? oldestPending.toISOString() : null,
  };
}

const postInclude = {
  tenant: { select: tenantSelect },
  product: { select: { name: true } },
  reports: { select: reportSelect, orderBy: { createdAt: 'desc' as const }, take: 50 },
  _count: { select: { likes: true, saves: true } },
};
const reviewInclude = {
  tenant: { select: tenantSelect },
  customer: { select: { name: true } },
  reports: { select: reportSelect, orderBy: { createdAt: 'desc' as const }, take: 50 },
};

type PostRow = Awaited<ReturnType<typeof loadPosts>>[number];
type ReviewRow = Awaited<ReturnType<typeof loadReviews>>[number];

function loadPosts(where: Prisma.DiscoverPostWhereInput, take: number, orderBy: Prisma.DiscoverPostOrderByWithRelationInput) {
  return prisma.discoverPost.findMany({ where, include: postInclude, orderBy, take });
}
function loadReviews(where: Prisma.DiscoverReviewWhereInput, take: number, orderBy: Prisma.DiscoverReviewOrderByWithRelationInput) {
  return prisma.discoverReview.findMany({ where, include: reviewInclude, orderBy, take });
}

function cafePart(t: { id: string; name: string; websiteSlug: string | null }) {
  return { id: t.id, name: t.name, url: cafeShareUrl(t) };
}

function postItem(p: PostRow, decisions: Map<string, ModerationDecisionInfo>): ModerationItem {
  return {
    kind: 'post',
    id: p.id,
    state: moderationState('post', p),
    cafe: cafePart(p.tenant),
    createdAt: p.createdAt.toISOString(),
    caption: p.caption,
    media: parseStoredMedia(p.media).map((m) => ({ type: m.type, url: m.url, thumbUrl: m.thumbUrl, posterUrl: m.posterUrl })),
    music: getMusicTrack(p.musicTrackId)?.title ?? null,
    product: p.product?.name ?? null,
    likes: p._count.likes,
    saves: p._count.saves,
    ...reportsPart(p.reports, p.reportCount),
    lastDecision: decisions.get(p.id) ?? null,
  };
}

function reviewItem(r: ReviewRow, decisions: Map<string, ModerationDecisionInfo>): ModerationItem {
  return {
    kind: 'review',
    id: r.id,
    state: moderationState('review', r),
    cafe: cafePart(r.tenant),
    createdAt: r.createdAt.toISOString(),
    rating: r.rating,
    comment: r.comment,
    reviewer: reviewerName(r.customer.name),
    ...reportsPart(r.reports, r.reportCount),
    lastDecision: decisions.get(r.id) ?? null,
  };
}

// Hidden items first (customers can't see them until someone decides), then the ones that have
// waited longest.
function queueOrder(a: ModerationItem, b: ModerationItem) {
  const hidden = (i: ModerationItem) => (i.state === 'HIDDEN_BY_REPORTS' ? 0 : 1);
  return hidden(a) - hidden(b) || (a.waitingSince ?? '').localeCompare(b.waitingSince ?? '');
}

export async function loadDiscoverModeration() {
  const [queuePosts, queueReviews, removedPosts, removedReviews, audit] = await Promise.all([
    loadPosts({ reportCount: { gt: 0 } }, QUEUE_LIMIT, { updatedAt: 'asc' }),
    loadReviews({ reportCount: { gt: 0 } }, QUEUE_LIMIT, { updatedAt: 'asc' }),
    loadPosts({ status: 'HIDDEN', hiddenReason: 'REPORTS', reportCount: 0 }, REMOVED_LIMIT, { updatedAt: 'desc' }),
    loadReviews({ status: 'HIDDEN', reportCount: 0 }, REMOVED_LIMIT, { updatedAt: 'desc' }),
    prisma.auditLog.findMany({
      where: { action: { in: MODERATION_ACTION_LIST } },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: { id: true, action: true, details: true, createdAt: true, user: { select: { email: true } }, tenant: { select: { name: true } } },
    }),
  ]);

  // Latest decision per item (audit is newest first).
  const decisions = new Map<string, ModerationDecisionInfo>();
  const history: ModerationHistoryRow[] = [];
  for (const a of audit) {
    const decision = DECISION_BY_ACTION[a.action];
    if (!decision) continue;
    const marker = parseAuditMarker(a.details);
    const info = { decision, at: a.createdAt.toISOString(), by: a.user?.email ?? null, details: a.details };
    if (marker && !decisions.has(marker.id)) decisions.set(marker.id, info);
    if (history.length < HISTORY_LIMIT) history.push({ id: a.id, ...info, cafe: a.tenant?.name ?? null, kind: marker?.kind ?? null });
  }

  const queue = [...queuePosts.map((p) => postItem(p, decisions)), ...queueReviews.map((r) => reviewItem(r, decisions))].sort(queueOrder);
  const removed = [...removedPosts.map((p) => postItem(p, decisions)), ...removedReviews.map((r) => reviewItem(r, decisions))]
    .sort((a, b) => (b.lastDecision?.at ?? '').localeCompare(a.lastDecision?.at ?? ''));
  return { queue, removed, history };
}

/** For the superadmin dashboard: items waiting for a decision, and how many of them are hidden. */
export async function countDiscoverReportsWaiting() {
  const [posts, reviews, hiddenPosts, hiddenReviews] = await Promise.all([
    prisma.discoverPost.count({ where: { reportCount: { gt: 0 } } }),
    prisma.discoverReview.count({ where: { reportCount: { gt: 0 } } }),
    prisma.discoverPost.count({ where: { reportCount: { gt: 0 }, status: 'HIDDEN', hiddenReason: 'REPORTS' } }),
    prisma.discoverReview.count({ where: { reportCount: { gt: 0 }, status: 'HIDDEN' } }),
  ]);
  return { waiting: posts + reviews, hidden: hiddenPosts + hiddenReviews };
}
