// Discover (customer app): limits shared by the API routes, the validators and the docs
// (docs/DISCOVER.md). The database enforces the same caption/comment lengths and allowed values
// with CHECK constraints (prisma/migrations/20261225100000_discover).

export const DISCOVER_LIMITS = {
  captionMax: 2200,
  photosPerPostMax: 10,
  imageMaxBytes: 10 * 1024 * 1024,
  videoMaxBytes: 100 * 1024 * 1024,
  videoMaxSeconds: 90,
  reviewCommentMax: 1000,
  reportDetailsMax: 500,
  // A post or review reported by this many different people is hidden until support reviews it.
  reportHideThreshold: 3,
  postsPerCafePerDay: 20,
  feedPageDefault: 8,
  feedPageMax: 20,
  reviewsPageSize: 20,
  excludeCafesMax: 50,
} as const;

export const REPORT_REASONS = ['SPAM', 'INAPPROPRIATE', 'MISLEADING', 'OTHER'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
