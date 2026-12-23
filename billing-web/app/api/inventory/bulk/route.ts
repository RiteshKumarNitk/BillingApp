import { NextResponse } from 'next/server';
import { getStaffSession } from '@/lib/auth/staffSession';
import prisma from '@/lib/prisma';
import { invalidatePublicCache } from '@/lib/publicCache';
import { log } from '@/lib/logger';

const MAX_ROWS = 500;
const FIELDS = ['stock', 'purchasePrice', 'mrp', 'salePrice'] as const;

// Bulk Inventory save. H5: previously any logged-in staff member (a Cashier) could rewrite sale
// price, purchase price and stock for the whole catalog — now EDIT_PRODUCT, same as the staff-app
// twin (app/api/mobile/inventory/bulk). M10: a blank cell used to be parseFloat'd into NaN and
// written to the price/stock column.
export async function PUT(req: Request) {
  try {
    const staff = await getStaffSession();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (staff.role !== 'SUPERADMIN' && !staff.permissions.includes('EDIT_PRODUCT')) {
      return NextResponse.json({ error: 'Forbidden: requires EDIT_PRODUCT permission' }, { status: 403 });
    }

    const { products } = await req.json();

    if (!Array.isArray(products) || products.length === 0) {
      return NextResponse.json({ error: 'No products provided' }, { status: 400 });
    }
    if (products.length > MAX_ROWS) {
      return NextResponse.json({ error: `At most ${MAX_ROWS} rows per save` }, { status: 400 });
    }

    const rows: { id: string; type: 'variant' | 'product'; data: Record<(typeof FIELDS)[number], number> }[] = [];
    for (const item of products) {
      if (!item || typeof item.id !== 'string') {
        return NextResponse.json({ error: 'Each row needs a product id' }, { status: 400 });
      }
      const data = {} as Record<(typeof FIELDS)[number], number>;
      for (const field of FIELDS) {
        const n = Number(item[field]);
        if (item[field] === '' || item[field] === null || item[field] === undefined || !Number.isFinite(n) || n < 0) {
          return NextResponse.json({ error: `Invalid ${field} — enter a number of 0 or more for every row` }, { status: 400 });
        }
        data[field] = n;
      }
      rows.push({ id: item.id, type: item.type === 'variant' ? 'variant' : 'product', data });
    }

    // Every variant must belong to this tenant (via its parent product).
    const variantIds = rows.filter((r) => r.type === 'variant').map((r) => r.id);
    if (variantIds.length > 0) {
      const owned = await prisma.productVariant.count({
        where: { id: { in: variantIds }, product: { tenantId: staff.tenantId } },
      });
      if (owned !== new Set(variantIds).size) {
        return NextResponse.json({ error: 'One or more variants were not found' }, { status: 404 });
      }
    }

    // All rows succeed or none do.
    await prisma.$transaction(
      rows.map((row) =>
        row.type === 'variant'
          ? prisma.productVariant.updateMany({ where: { id: row.id, product: { tenantId: staff.tenantId } }, data: row.data })
          : prisma.product.updateMany({ where: { id: row.id, tenantId: staff.tenantId }, data: row.data })
      )
    );

    invalidatePublicCache();
    return NextResponse.json({ success: true, count: rows.length });
  } catch (error) {
    log.error('inventory.bulk_update_failed', { error });
    return NextResponse.json({ error: 'Failed to update inventory' }, { status: 500 });
  }
}
