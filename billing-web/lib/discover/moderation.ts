import prisma from '@/lib/prisma';
import { DISCOVER_LIMITS, type ReportReason } from './constants';

// Reporting (Google Play requires a way to report user-generated content). One report per person
// per post or review; once DISCOVER_LIMITS.reportHideThreshold different people report something
// it is hidden from everyone until support looks at it (docs/DISCOVER.md: "Moderation").
// createMany + skipDuplicates is an INSERT ... ON CONFLICT DO NOTHING, so a repeat report is a
// no-op instead of an error that would abort the transaction.

type Reporter = { customerId: string } | { userId: string };

function reporterColumns(r: Reporter) {
  return 'customerId' in r ? { reporterCustomerId: r.customerId } : { reporterUserId: r.userId };
}

export async function reportPost(postId: string, reporter: Reporter, reason: ReportReason, details: string | null) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.discoverReport.createMany({
      data: [{ postId, reason, details, ...reporterColumns(reporter) }],
      skipDuplicates: true,
    });
    if (count === 0) return { alreadyReported: true, hidden: false };
    const post = await tx.discoverPost.update({ where: { id: postId }, data: { reportCount: { increment: 1 } }, select: { reportCount: true, status: true } });
    if (post.status === 'PUBLISHED' && post.reportCount >= DISCOVER_LIMITS.reportHideThreshold) {
      await tx.discoverPost.update({ where: { id: postId }, data: { status: 'HIDDEN', hiddenReason: 'REPORTS' } });
      return { alreadyReported: false, hidden: true };
    }
    return { alreadyReported: false, hidden: false };
  });
}

export async function reportReview(reviewId: string, reporter: Reporter, reason: ReportReason, details: string | null) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.discoverReport.createMany({
      data: [{ reviewId, reason, details, ...reporterColumns(reporter) }],
      skipDuplicates: true,
    });
    if (count === 0) return { alreadyReported: true, hidden: false };
    const review = await tx.discoverReview.update({ where: { id: reviewId }, data: { reportCount: { increment: 1 } }, select: { reportCount: true, status: true } });
    if (review.status === 'PUBLISHED' && review.reportCount >= DISCOVER_LIMITS.reportHideThreshold) {
      await tx.discoverReview.update({ where: { id: reviewId }, data: { status: 'HIDDEN' } });
      return { alreadyReported: false, hidden: true };
    }
    return { alreadyReported: false, hidden: false };
  });
}
