import type { Prisma } from "../../generated/prisma";
import { productTracksStock } from "@/lib/products/availability";

// Stock deduction for an online order when it becomes a sale (kitchen COMPLETE on the web,
// merchant APPROVE in the staff app). Shared so the two paths can't drift (they had been copies).
//
// H9: an order line for a size/variant used to deduct the PARENT product's stock, so variant stock
// never moved and the parent's went negative-guarded for no reason. OrderRequestItem now records
// the variantId; lines written before that column existed are matched by their "Product - Variant"
// name, and otherwise fall back to the old parent-stock behaviour.

export class OrderStockError extends Error {}

export interface OrderStockLine {
  productId: string;
  variantId?: string | null;
  name: string;
  quantity: number;
}

export interface ResolvedOrderLine {
  productType: string | null;
  variantId: string | null;
}

export async function deductOrderStock(
  tx: Prisma.TransactionClient,
  tenantId: string,
  lines: OrderStockLine[]
): Promise<ResolvedOrderLine[]> {
  // One query for every product on the order instead of one per line (M11).
  const products = await tx.product.findMany({
    where: { id: { in: [...new Set(lines.map((l) => l.productId))] }, tenantId },
    select: {
      id: true,
      name: true,
      productType: true,
      inventoryMode: true,
      variants: { select: { id: true, name: true } },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const resolved: ResolvedOrderLine[] = [];
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product) {
      resolved.push({ productType: null, variantId: null });
      continue;
    }

    let variantId: string | null = null;
    if (product.productType === "VARIANT") {
      if (line.variantId && product.variants.some((v) => v.id === line.variantId)) {
        variantId = line.variantId;
      } else {
        const legacy = product.variants.find((v) => line.name === `${product.name} - ${v.name}` || line.name.startsWith(`${product.name} - ${v.name} + `));
        variantId = legacy?.id ?? null;
      }
    }
    resolved.push({ productType: product.productType, variantId });

    if (!productTracksStock(product)) continue;

    // Atomic decrement with the stock guard in the WHERE (same pattern as the POS path in
    // lib/services/transactions.ts) so two concurrent completions can't both pass a
    // read-then-write check and oversell.
    if (variantId) {
      const result = await tx.productVariant.updateMany({
        where: { id: variantId, productId: product.id, stock: { gte: line.quantity } },
        data: { stock: { decrement: line.quantity } },
      });
      if (result.count === 0) {
        const current = await tx.productVariant.findUnique({ where: { id: variantId }, select: { stock: true } });
        throw new OrderStockError(`Insufficient stock for "${line.name}" (${current?.stock ?? 0} left)`);
      }
    } else {
      const result = await tx.product.updateMany({
        where: { id: product.id, tenantId, stock: { gte: line.quantity } },
        data: { stock: { decrement: line.quantity } },
      });
      if (result.count === 0) {
        const current = await tx.product.findUnique({ where: { id: product.id }, select: { stock: true } });
        throw new OrderStockError(`Insufficient stock for "${line.name}" (${current?.stock ?? 0} left)`);
      }
    }
  }
  return resolved;
}
