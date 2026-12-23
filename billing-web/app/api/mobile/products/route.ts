import prisma from '@/lib/prisma';
import { findLowStockProducts } from '@/lib/products/lowStockQuery';
import { requireMobileStaff } from '@/lib/auth/mobile';
import { corsResponse } from '@/lib/cors';
import { checkFeatureLimit } from '@/lib/subscription';
import { invalidatePublicCache } from '@/lib/publicCache';

export async function GET(request: Request) {
  try {
    const auth = await requireMobileStaff(request);
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const category = searchParams.get('category');
    const lowStock = searchParams.get('lowStock');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);

    let where: any = { tenantId: user.tenantId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search } }
      ];
    }
    if (category) {
      where.category = category;
    }
    if (lowStock === 'true') {
      // Same reorder rule as the web dashboard (lib/products/lowStockQuery.ts).
      const low = await findLowStockProducts(user.tenantId);
      where.id = { in: low.map((l) => l.id) };
    }

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: limit,
        include: {
          variants: true,
          batches: true,
          serials: true,
        }
      }),
      prisma.product.count({ where }),
    ]);

    return corsResponse({
      products,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error: any) {
    console.error('Mobile products GET error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireMobileStaff(request, 'CREATE_PRODUCT');
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const data = await request.json();

    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      return corsResponse({ error: 'Product name is required' }, { status: 400 });
    }

    // Same plan limit the web createProduct action enforces.
    const limit = await checkFeatureLimit(user.tenantId, 'products');
    if (!limit.allowed) {
      return corsResponse({ error: limit.reason }, { status: 403 });
    }

    for (const field of ['purchasePrice', 'mrp', 'salePrice', 'stock'] as const) {
      if (data[field] !== undefined && data[field] !== null && data[field] !== '') {
        const n = Number(data[field]);
        if (!Number.isFinite(n) || n < 0) {
          return corsResponse({ error: `${field} must be a number ≥ 0` }, { status: 400 });
        }
      }
    }

    const barcode = data.barcode?.trim() || null;

    if (barcode) {
      const existing = await prisma.product.findFirst({ where: { barcode, tenantId: user.tenantId } });
      if (existing) {
        return corsResponse({ error: 'Barcode already exists' }, { status: 409 });
      }
    }

    const createData: any = {
      name: data.name.trim(),
      barcode,
      unit: data.unit || 'PIECE',
      purchasePrice: parseFloat(data.purchasePrice) || 0,
      mrp: parseFloat(data.mrp) || 0,
      salePrice: parseFloat(data.salePrice) || 0,
      stock: parseFloat(data.stock) || 0,
      minStockThreshold: parseInt(data.minStockThreshold, 10) || 10,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      manufacturingDate: data.manufacturingDate ? new Date(data.manufacturingDate) : null,
      batchNumber: data.batchNumber?.trim() || null,
      category: data.category || null,
      imageUrl: data.imageUrl || null,
      tenant: { connect: { id: user.tenantId } },
    };

    const product = await prisma.product.create({ data: createData });
    invalidatePublicCache();

    return corsResponse({ product }, { status: 201 });
  } catch (error: any) {
    console.error('Mobile products POST error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
