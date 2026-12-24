import prisma from '@/lib/prisma';
import { corsResponse } from '@/lib/cors';
import { log } from '@/lib/logger';
import { requireDiscoverOwner } from '@/lib/discover/auth';

// GET /api/mobile/discover/owner/products?search= — the cafe's menu items an owner can feature on
// a post ("Order now" then opens that item). Available items only, up to 50.
export async function GET(request: Request) {
  const auth = await requireDiscoverOwner(request);
  if (!auth.ok) return auth.response;
  try {
    const search = (new URL(request.url).searchParams.get('search') ?? '').trim().slice(0, 80);
    const products = await prisma.product.findMany({
      where: {
        tenantId: auth.owner.tenant.id,
        isAvailable: true,
        ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
      },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      take: 50,
      select: { id: true, name: true, salePrice: true, imageUrl: true, category: true },
    });
    return corsResponse({ products });
  } catch (error) {
    log.error('discover.owner_products_failed', { error });
    return corsResponse({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
