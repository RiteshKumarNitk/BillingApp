import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { readJson, requireCustomer } from '@/lib/discover/auth';
import { firstIssue, reportSchema } from '@/lib/discover/validation';
import { reportPost } from '@/lib/discover/moderation';

// POST /api/mobile/discover/posts/:id/report { reason, details? } — signed-in customers. A repeat
// report from the same person is accepted but not counted twice.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return auth.response;
  if (!checkRateLimit(`discover-report:${auth.customerId}`, 20, 60 * 60 * 1000)) {
    return corsResponse({ error: 'Too many reports. Please try again later.' }, { status: 429 });
  }
  const parsed = reportSchema.safeParse(await readJson(request));
  if (!parsed.success) return corsResponse({ error: firstIssue(parsed.error) }, { status: 400 });
  try {
    const { id } = await params;
    const post = await prisma.discoverPost.findUnique({ where: { id }, select: { id: true } });
    if (!post) return corsResponse({ error: 'This post is no longer available.' }, { status: 404 });
    const result = await reportPost(id, { customerId: auth.customerId }, parsed.data.reason, parsed.data.details);
    if (result.hidden) log.warn('discover.post_hidden_by_reports', { postId: id });
    return corsResponse({ ok: true, alreadyReported: result.alreadyReported });
  } catch (error) {
    log.error('discover.report_post_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
