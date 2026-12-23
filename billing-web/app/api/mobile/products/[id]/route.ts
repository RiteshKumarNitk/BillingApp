import prisma from '@/lib/prisma';
import { requireMobileStaff } from '@/lib/auth/mobile';
import { corsResponse } from '@/lib/cors';
import { invalidatePublicCache } from '@/lib/publicCache';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireMobileStaff(request, 'EDIT_PRODUCT');
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const existing = await prisma.product.findFirst({
      where: { id, tenantId: user.tenantId },
    });
    if (!existing) {
      return corsResponse({ error: 'Product not found' }, { status: 404 });
    }

    const data = await request.json();

    // A non-numeric value used to be written as NaN (parseFloat) and corrupt every later bill.
    for (const field of ['purchasePrice', 'mrp', 'salePrice', 'stock', 'minStockThreshold'] as const) {
      if (data[field] !== undefined) {
        const n = Number(data[field]);
        if (data[field] === null || data[field] === '' || !Number.isFinite(n) || n < 0) {
          return corsResponse({ error: `${field} must be a number ≥ 0` }, { status: 400 });
        }
      }
    }

    if (data.barcode) {
      const barcodeExists = await prisma.product.findFirst({
        where: { barcode: data.barcode, id: { not: id }, tenantId: user.tenantId },
      });
      if (barcodeExists) {
        return corsResponse({ error: 'Barcode already exists' }, { status: 409 });
      }
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: data.name?.trim(),
        barcode: data.barcode?.trim(),
        unit: data.unit,
        purchasePrice: data.purchasePrice !== undefined ? parseFloat(data.purchasePrice) : undefined,
        mrp: data.mrp !== undefined ? parseFloat(data.mrp) : undefined,
        salePrice: data.salePrice !== undefined ? parseFloat(data.salePrice) : undefined,
        stock: data.stock !== undefined ? parseFloat(data.stock) : undefined,
        minStockThreshold: data.minStockThreshold !== undefined ? parseInt(data.minStockThreshold) : undefined,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : data.expiryDate === null ? null : undefined,
        manufacturingDate: data.manufacturingDate ? new Date(data.manufacturingDate) : data.manufacturingDate === null ? null : undefined,
        batchNumber: data.batchNumber?.trim(),
        category: data.category,
      },
    });

    invalidatePublicCache();
    return corsResponse({ product });
  } catch (error: any) {
    console.error('Mobile products PUT error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireMobileStaff(request, 'DELETE_PRODUCT');
    if (!auth.ok) return auth.response;
    const user = auth.user;

    const existing = await prisma.product.findFirst({
      where: { id, tenantId: user.tenantId },
    });
    if (!existing) {
      return corsResponse({ error: 'Product not found' }, { status: 404 });
    }

    await prisma.product.delete({ where: { id } });
    invalidatePublicCache();
    return corsResponse({ success: true });
  } catch (error: any) {
    // D7: TransactionItem/ComboItem reference products with Restrict, so a product with sales or
    // combo history can't be hard-deleted — same message as the web deleteProduct action.
    if (error?.code === 'P2003') {
      return corsResponse(
        { error: "Can't delete: this product has existing sales or order history. Mark it unavailable instead." },
        { status: 409 }
      );
    }
    console.error('Mobile products DELETE error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
