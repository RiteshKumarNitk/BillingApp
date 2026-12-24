import { z } from 'zod';
import { DISCOVER_LIMITS, REPORT_REASONS } from './constants';

// Request bodies for the Discover API. Text is trimmed; an empty comment/details becomes null.
const optionalText = (max: number) =>
  z
    .string()
    .max(max * 2) // generous pre-trim bound; the trimmed check below is the real limit
    .transform((s) => s.trim())
    .pipe(z.string().max(max))
    .nullable()
    .optional()
    .transform((s) => (s ? s : null));

const id = z.string().min(1).max(64);

export const createPostSchema = z.object({
  caption: z.string().max(DISCOVER_LIMITS.captionMax * 2).transform((s) => s.trim()).pipe(z.string().max(DISCOVER_LIMITS.captionMax)).optional().default(''),
  media: z
    .array(z.object({ type: z.enum(['image', 'video']), publicId: z.string().min(1).max(200) }))
    .min(1, 'Add a photo or a video.')
    .max(DISCOVER_LIMITS.photosPerPostMax, `A post can have up to ${DISCOVER_LIMITS.photosPerPostMax} photos.`),
  musicTrackId: id.nullable().optional(),
  productId: id.nullable().optional(),
});

export const updatePostSchema = z.object({
  caption: z.string().max(DISCOVER_LIMITS.captionMax * 2).transform((s) => s.trim()).pipe(z.string().max(DISCOVER_LIMITS.captionMax)).optional(),
  musicTrackId: id.nullable().optional(),
  productId: id.nullable().optional(),
  hidden: z.boolean().optional(),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose 1 to 5 stars.').max(5, 'Choose 1 to 5 stars.'),
  comment: optionalText(DISCOVER_LIMITS.reviewCommentMax),
});

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  details: optionalText(DISCOVER_LIMITS.reportDetailsMax),
});

export const uploadRequestSchema = z.object({ type: z.enum(['image', 'video']) });

// "A post is 1 to 10 photos, or one video": returns the post kind, or an error message.
export function postKindFor(media: { type: 'image' | 'video' }[]): { kind: 'PHOTO' | 'VIDEO' } | { error: string } {
  const videos = media.filter((m) => m.type === 'video').length;
  if (videos === 0) return { kind: 'PHOTO' };
  if (videos === 1 && media.length === 1) return { kind: 'VIDEO' };
  return { error: 'A post can be photos or one video, not both.' };
}

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid request.';
  if (issue.code === 'too_big' && issue.path[0] === 'caption') return `Captions can be up to ${DISCOVER_LIMITS.captionMax} characters.`;
  if (issue.code === 'too_big' && issue.path[0] === 'comment') return `Reviews can be up to ${DISCOVER_LIMITS.reviewCommentMax} characters.`;
  if (issue.path[0] === 'reason') return 'Choose a reason.';
  return issue.message || 'Invalid request.';
}
