"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import { revalidatePath } from "next/cache";
import { invalidatePublicCache } from "@/lib/publicCache";
import { checkFeatureLimit } from "@/lib/subscription";
import { requirePermission } from "@/lib/permissions";
import { findLowStockProducts } from "@/lib/products/lowStockQuery";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";

export async function searchProducts(searchTerm: string) {
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.tenantId) {
    throw new UserError("Unauthorized");
  }

  const tenantId = session.user.tenantId;

  if (!searchTerm.trim()) {
    const results = await prisma.product.findMany({
      where: { tenantId },
      include: {
        variants: true,
        batches: true,
        serials: true
      },
      take: 50
    });
    return results;
  }

  const results = await prisma.product.findMany({
    where: {
      tenantId,
      OR: [
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { barcode: { contains: searchTerm } }
      ]
    },
    include: {
      variants: true,
      batches: true,
      serials: true
    },
    take: 10
  });

  return results;
}

export async function getFilteredProducts(searchTerm: string, categoryFilter: string, lowStockOnly?: boolean, page?: number, limit?: number) {
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.tenantId) {
    throw new UserError("Unauthorized");
  }

  const tenantId = session.user.tenantId;
  const where: any = { tenantId };
  
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm, mode: 'insensitive' } },
      { barcode: { contains: searchTerm } }
    ];
  }
  if (categoryFilter) {
    where.category = categoryFilter;
  }
  if (lowStockOnly) {
    // Low stock = at or below the per-product reorder threshold, for items that track stock (see
    // lowStockLevel in lib/products/availability.ts).
    const low = await findLowStockProducts(tenantId);
    where.id = { in: low.map((l) => l.id) };
  }

  const skip = page && limit ? (page - 1) * limit : undefined;
  const take = limit;

  const [results, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        variants: true,
        batches: true,
        serials: true
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.product.count({ where }),
  ]);

  return { products: results, total };
}

export async function getProductCategories() {
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.tenantId) {
    return [];
  }

  const distinctCategories = await prisma.product.findMany({
    where: { tenantId: session.user.tenantId, category: { not: null } },
    select: { category: true },
    distinct: ['category'],
  });

  return distinctCategories.map((c: { category?: string | null }) => c.category).filter(Boolean) as string[];
}

// Cafe POS: full menu grid, unlike searchProducts()'s 50-item cap (meant for a search-as-you-type
// list, not a full category/card grid where every item needs to be visible up front).
export async function getCafeMenu() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    return [];
  }

  return prisma.product.findMany({
    where: { tenantId: session.user.tenantId },
    include: {
      variants: true,
      addOns: true,
      comboComponents: {
        include: {
          component: { select: { id: true, name: true } },
          componentVariant: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { name: 'asc' },
  });
}

// Cafe: candidate list for the Combo Components picker. Excludes COMBO products themselves to
// keep combos one level deep (no combo-of-combos). Includes each candidate's variants so a combo
// can pin a specific size (e.g. "Cold Coffee — Small") instead of only the generic product.
export async function getProductsForComboPicker(excludeProductId?: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    return [];
  }

  return prisma.product.findMany({
    where: {
      tenantId: session.user.tenantId,
      productType: { not: 'COMBO' },
      ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
    },
    select: {
      id: true,
      name: true,
      salePrice: true,
      variants: { select: { id: true, name: true, salePrice: true } },
    },
    orderBy: { name: 'asc' },
  });
}

async function createProductImpl(data: any) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.tenantId) {
    throw new UserError("Unauthorized");
  }

  // H5: server actions are network-callable — the page hiding the button is not enforcement.
  await requirePermission("CREATE_PRODUCT");

  const tenantId = session.user.tenantId;

  const limitCheck = await checkFeatureLimit(tenantId, "products");
  if (!limitCheck.allowed) {
    throw new UserError(limitCheck.reason);
  }

  if (!data.name) {
    throw new UserError("Product name is required");
  }

  const barcode = data.barcode?.trim() || null;
  const productType = data.productType || 'SIMPLE';

  const createData: any = {
    name: data.name.trim(),
    category: data.category || null,
    productType,
    unit: data.unit || 'PIECE',
    allowDecimal: data.allowDecimal === true,
    barcode: barcode,
    purchasePrice: parseFloat(data.purchasePrice) || 0,
    mrp: parseFloat(data.mrp) || 0,
    salePrice: parseFloat(data.salePrice) || 0,
    stock: parseFloat(data.stock) || 0,
    minStockThreshold: parseFloat(data.minStockThreshold) || 10,
    imageUrl: data.imageUrl || null,
    description: data.description?.trim() || null,
    durationMinutes: data.durationMinutes ? parseInt(data.durationMinutes, 10) : null,
    garmentType: data.garmentType || null,
    gstRate: data.gstRate !== undefined && data.gstRate !== '' ? parseFloat(data.gstRate) : null,
    gstInclusive: data.gstInclusive === true,
    foodType: data.foodType || null,
    isAvailable: data.isAvailable !== false,
    isFeatured: data.isFeatured === true,
    inventoryMode: ['INVENTORY_MANAGED', 'ALWAYS_AVAILABLE', 'AUTO_REFILL'].includes(data.inventoryMode) ? data.inventoryMode : 'INVENTORY_MANAGED',
    autoRefillQuantity: data.inventoryMode === 'AUTO_REFILL' && data.autoRefillQuantity !== '' ? parseFloat(data.autoRefillQuantity) || 0 : null,
    tenant: { connect: { id: tenantId } },
  };

  // Conditionally add nested relations
  if ((productType === 'VARIANT' || productType === 'WEIGHT') && data.variants && data.variants.length > 0) {
    createData.variants = {
      create: data.variants.map((v: any) => ({
        name: v.name,
        barcode: v.barcode || null,
        purchasePrice: parseFloat(v.purchasePrice) || 0,
        mrp: parseFloat(v.mrp) || 0,
        salePrice: parseFloat(v.salePrice) || 0,
        stock: parseFloat(v.stock) || 0,
      }))
    };
  } else if (productType === 'BATCH' && data.batches && data.batches.length > 0) {
    createData.batches = {
      create: data.batches.map((b: any) => ({
        batchNumber: b.batchNumber,
        manufacturingDate: b.manufacturingDate ? new Date(b.manufacturingDate) : null,
        expiryDate: b.expiryDate ? new Date(b.expiryDate) : null,
        stock: parseFloat(b.stock) || 0,
      }))
    };
    // Sum up the stock for the master record
    createData.stock = data.batches.reduce((sum: number, b: any) => sum + (parseFloat(b.stock) || 0), 0);
  } else if (productType === 'SERIAL' && data.serials && data.serials.length > 0) {
    createData.serials = {
      create: data.serials.map((s: any) => ({
        serialNumber: s.serialNumber,
        status: 'AVAILABLE',
      }))
    };
    createData.stock = data.serials.length;
  }

  // Cafe: add-ons belong to any product type except COMBO; combo components only apply to COMBO.
  if (data.addOns && data.addOns.length > 0 && productType !== 'COMBO') {
    createData.addOns = {
      create: data.addOns.filter((a: any) => a.name?.trim()).map((a: any) => ({
        name: a.name.trim(),
        price: parseFloat(a.price) || 0,
      }))
    };
  }
  if (productType === 'COMBO' && data.comboComponents && data.comboComponents.length > 0) {
    await assertComboComponentsOwned(tenantId, data.comboComponents);
    createData.comboComponents = {
      create: data.comboComponents.filter((c: any) => c.componentId).map((c: any) => ({
        componentId: c.componentId,
        componentVariantId: c.componentVariantId || null,
        quantity: parseInt(c.quantity, 10) || 1,
      }))
    };
  }

  const product = await prisma.product.create({ data: createData });

  invalidatePublicCache();
  revalidatePath('/products');
  return product;
}

// L5: combo components are product ids sent by the client. Without this check a combo could point
// at another tenant's product (and later deduct its stock / leak its name and price on receipts).
async function assertComboComponentsOwned(tenantId: string, components: any[], selfId?: string) {
  const rows = components.filter((c: any) => c?.componentId);
  if (rows.length === 0) return;
  const ids = [...new Set(rows.map((c: any) => String(c.componentId)))];
  if (selfId && ids.includes(selfId)) {
    throw new UserError("A combo can't include itself");
  }
  const owned = await prisma.product.findMany({
    where: { id: { in: ids }, tenantId },
    select: { id: true, variants: { select: { id: true } } },
  });
  if (owned.length !== ids.length) {
    throw new UserError("One of the combo items no longer exists. Refresh and pick it again.");
  }
  const variantsByProduct = new Map(owned.map((p) => [p.id, new Set(p.variants.map((v) => v.id))]));
  for (const c of rows) {
    if (c.componentVariantId && !variantsByProduct.get(String(c.componentId))?.has(String(c.componentVariantId))) {
      throw new UserError("A combo item's size/variant doesn't belong to that product. Pick it again.");
    }
  }
}

// H10: a stock number in the edit form is only written when the person actually changed it. The
// form sends the value it loaded (stockLoaded); if the field still shows that value, sales made
// while the form was open must not be overwritten by the stale number. Older clients that don't
// send stockLoaded keep the previous behaviour (the typed value is written).
function changedStock(value: any, loaded: any): number | undefined {
  const next = parseFloat(value) || 0;
  if (loaded === undefined || loaded === null || loaded === '') return next;
  const before = parseFloat(loaded);
  if (Number.isFinite(before) && Math.abs(before - next) < 1e-9) return undefined;
  return next;
}

async function updateProductImpl(productId: string, data: any) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.tenantId) {
    throw new UserError("Unauthorized");
  }

  // H5: server actions are network-callable — the page hiding the button is not enforcement.
  await requirePermission("EDIT_PRODUCT");

  const tenantId = session.user.tenantId;

  const barcode = data.barcode?.trim() || null;
  const productType = data.productType || 'SIMPLE';

  if (productType === 'COMBO' && Array.isArray(data.comboComponents)) {
    await assertComboComponentsOwned(tenantId, data.comboComponents, productId);
  }

  const updateData: any = {
    name: data.name?.trim(),
    category: data.category || null,
    productType,
    unit: data.unit || 'PIECE',
    allowDecimal: data.allowDecimal === true,
    barcode: barcode,
    purchasePrice: parseFloat(data.purchasePrice) || 0,
    mrp: parseFloat(data.mrp) || 0,
    salePrice: parseFloat(data.salePrice) || 0,
    minStockThreshold: parseFloat(data.minStockThreshold) || 10,
    imageUrl: data.imageUrl || null,
    description: data.description?.trim() || null,
    durationMinutes: data.durationMinutes ? parseInt(data.durationMinutes, 10) : null,
    garmentType: data.garmentType || null,
    gstRate: data.gstRate !== undefined && data.gstRate !== '' ? parseFloat(data.gstRate) : null,
    gstInclusive: data.gstInclusive === true,
    foodType: data.foodType || null,
    isAvailable: data.isAvailable !== false,
    isFeatured: data.isFeatured === true,
    inventoryMode: ['INVENTORY_MANAGED', 'ALWAYS_AVAILABLE', 'AUTO_REFILL'].includes(data.inventoryMode) ? data.inventoryMode : 'INVENTORY_MANAGED',
    autoRefillQuantity: data.inventoryMode === 'AUTO_REFILL' && data.autoRefillQuantity !== '' ? parseFloat(data.autoRefillQuantity) || 0 : null,
  };
  const baseStock = changedStock(data.stock, data.stockLoaded);
  if (baseStock !== undefined) updateData.stock = baseStock;

  // Cafe: add-ons / combo components carry no stock or sales references (receipts snapshot them),
  // so they are still replaced wholesale on every save.
  if (data.addOns !== undefined && productType !== 'COMBO') {
    updateData.addOns = {
      deleteMany: {},
      create: data.addOns.filter((a: any) => a.name?.trim()).map((a: any) => ({
        name: a.name.trim(),
        price: parseFloat(a.price) || 0,
      }))
    };
  }
  if (productType === 'COMBO' && data.comboComponents !== undefined) {
    updateData.comboComponents = {
      deleteMany: {},
      create: data.comboComponents.filter((c: any) => c.componentId).map((c: any) => ({
        componentId: c.componentId,
        componentVariantId: c.componentVariantId || null,
        quantity: parseInt(c.quantity, 10) || 1,
      }))
    };
  }

  // H10: variants / batches / serials used to be deleted and recreated on every save. That gave
  // them new ids (breaking held bills, combo links and edit/void stock reversal that point at the
  // old ids) and wrote back whatever stock the form loaded, undoing concurrent sales. They are now
  // synced in place: rows with an id are updated, new rows created, rows removed in the form deleted.
  const product = await prisma.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: { id: productId, tenantId },
      select: {
        id: true,
        variants: { select: { id: true } },
        batches: { select: { id: true } },
        serials: { select: { id: true, status: true, serialNumber: true } },
      },
    });
    if (!existing) {
      throw new UserError("Product not found");
    }

    if ((productType === 'VARIANT' || productType === 'WEIGHT') && Array.isArray(data.variants)) {
      const known = new Set(existing.variants.map((v) => v.id));
      const kept = new Set<string>();
      for (const v of data.variants) {
        const fields = {
          name: v.name,
          barcode: v.barcode || null,
          purchasePrice: parseFloat(v.purchasePrice) || 0,
          mrp: parseFloat(v.mrp) || 0,
          salePrice: parseFloat(v.salePrice) || 0,
        };
        if (v.id && known.has(v.id)) {
          kept.add(v.id);
          const stock = changedStock(v.stock, v.stockLoaded);
          await tx.productVariant.update({
            where: { id: v.id },
            data: stock === undefined ? fields : { ...fields, stock },
          });
        } else {
          await tx.productVariant.create({ data: { ...fields, stock: parseFloat(v.stock) || 0, productId } });
        }
      }
      const removed = [...known].filter((id) => !kept.has(id));
      if (removed.length > 0) {
        await tx.productVariant.deleteMany({ where: { id: { in: removed }, productId } });
      }
    } else if (productType === 'BATCH' && Array.isArray(data.batches)) {
      const known = new Set(existing.batches.map((b) => b.id));
      const kept = new Set<string>();
      for (const b of data.batches) {
        const fields = {
          batchNumber: b.batchNumber,
          manufacturingDate: b.manufacturingDate ? new Date(b.manufacturingDate) : null,
          expiryDate: b.expiryDate ? new Date(b.expiryDate) : null,
        };
        if (b.id && known.has(b.id)) {
          kept.add(b.id);
          const stock = changedStock(b.stock, b.stockLoaded);
          await tx.productBatch.update({
            where: { id: b.id },
            data: stock === undefined ? fields : { ...fields, stock },
          });
        } else {
          await tx.productBatch.create({ data: { ...fields, stock: parseFloat(b.stock) || 0, productId } });
        }
      }
      const removed = [...known].filter((id) => !kept.has(id));
      if (removed.length > 0) {
        await tx.productBatch.deleteMany({ where: { id: { in: removed }, productId } });
      }
      // The product total is the sum of its batches, read back after the writes so batch sales
      // made meanwhile are counted.
      const sum = await tx.productBatch.aggregate({ where: { productId }, _sum: { stock: true } });
      updateData.stock = sum._sum.stock ?? 0;
    } else if (productType === 'SERIAL' && Array.isArray(data.serials)) {
      const known = new Map(existing.serials.map((s) => [s.id, s]));
      const kept = new Set<string>();
      for (const s of data.serials) {
        const current = s.id ? known.get(s.id) : undefined;
        if (current) {
          kept.add(s.id);
          // Status is only written when the person changed it in the form, so a unit sold while the
          // form was open is never flipped back to AVAILABLE (which would let it be sold twice).
          const loadedStatus = s.statusLoaded ?? current.status;
          const statusChanged = !!s.status && s.status !== loadedStatus;
          const numberChanged = !!s.serialNumber && s.serialNumber !== current.serialNumber;
          if (statusChanged || numberChanged) {
            await tx.productSerial.update({
              where: { id: s.id },
              data: statusChanged ? { serialNumber: s.serialNumber, status: s.status } : { serialNumber: s.serialNumber },
            });
          }
        } else {
          await tx.productSerial.create({
            data: { serialNumber: s.serialNumber, status: s.status || 'AVAILABLE', productId },
          });
        }
      }
      const removed = [...known.keys()].filter((id) => !kept.has(id));
      if (removed.length > 0) {
        await tx.productSerial.deleteMany({ where: { id: { in: removed }, productId } });
      }
      updateData.stock = await tx.productSerial.count({ where: { productId, status: { not: 'SOLD' } } });
    }

    return tx.product.update({ where: { id: productId, tenantId }, data: updateData });
  });

  invalidatePublicCache();
  revalidatePath('/products');
  return product;
}

async function deleteProductImpl(productId: string) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.tenantId) {
    throw new UserError("Unauthorized");
  }

  // H5: server actions are network-callable — the page hiding the button is not enforcement.
  await requirePermission("DELETE_PRODUCT");

  const tenantId = session.user.tenantId;

  try {
    await prisma.product.delete({
      where: { id: productId, tenantId }
    });
  } catch (error: any) {
    // TransactionItem.productId has no cascade — a product that's already been sold can't be
    // hard-deleted without rewriting sales history, so surface that as a clear message instead
    // of a raw FK-violation error.
    if (error?.code === 'P2003') {
      throw new UserError("Can't delete: this product has existing sales or order history. Mark it unavailable instead.");
    }
    throw error;
  }

  invalidatePublicCache();
  revalidatePath('/products');
}

// M12: the product screens get the real reason back (a duplicate barcode, a missing permission,
// a plan limit) instead of Next.js's masked "An error occurred" for thrown errors.
function productWriteError(error: unknown): never {
  if ((error as { code?: string })?.code === "P2002") {
    throw new UserError("Another product already uses this barcode.");
  }
  throw error;
}

export async function createProduct(data: any): Promise<ActionResult<{ id: string }>> {
  return runAction("products.create", async () => {
    const product = await createProductImpl(data).catch(productWriteError);
    return { id: product.id };
  });
}

export async function updateProduct(productId: string, data: any): Promise<ActionResult<{ id: string }>> {
  return runAction("products.update", async () => {
    const product = await updateProductImpl(productId, data).catch(productWriteError);
    return { id: product.id };
  });
}

export async function deleteProduct(productId: string): Promise<ActionResult<void>> {
  return runAction("products.delete", () => deleteProductImpl(productId));
}
