import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rateLimit';
import { log } from '@/lib/logger';
import { requireCustomer, visiblePostWhere } from '@/lib/discover/auth';

// POST = save the post, DELETE = undo. Signed-in customers only. Both are idempotent (a double
// tap can't count twice) and return the new state and count.
type Ctx = { params: Promise<{ id: string }> };

async function handle(request: Request, { params }: Ctx, on: boolean) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return auth.response;
  if (!checkRateLimit(`discover-save:${auth.customerId}`, 120, 60 * 1000)) {
    return corsResponse({ error: 'Too many requests' }, { status: 429 });
  }
  try {
    const { id } = await params;
    const post = await prisma.discoverPost.findFirst({ where: { id, ...visiblePostWhere }, select: { id: true } });
    if (!post && on) return corsResponse({ error: 'This post is no longer available.' }, { status: 404 });
    if (on) {
      await prisma.discoverSave.createMany({ data: [{ postId: id, customerId: auth.customerId }], skipDuplicates: true });
    } else {
      await prisma.discoverSave.deleteMany({ where: { postId: id, customerId: auth.customerId } });
    }
    const count = await prisma.discoverSave.count({ where: { postId: id } });
    return corsResponse({ saved: on, saveCount: count });
  } catch (error) {
    log.error('discover.save_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export const POST = (request: Request, ctx: Ctx) => handle(request, ctx, true);
export const DELETE = (request: Request, ctx: Ctx) => handle(request, ctx, false);
export { OPTIONS } from '@/lib/cors';
