import prisma from "@/lib/prisma";
import { Prisma } from "../../generated/prisma";

// The reorder-alert rule from lowStockLevel() in ./availability.ts, in SQL, so the dashboard count
// and the Products "Low stock" filter are worked out in the database. Keep the two in step.
function lowStockSelect(tenantId: string) {
  return Prisma.sql`
    SELECT s."id", s."level" FROM (
      SELECT p."id", p."minStockThreshold" AS "threshold",
        CASE WHEN p."productType" = 'VARIANT'
          THEN (SELECT MIN(v."stock") FROM "ProductVariant" v WHERE v."productId" = p."id")
          ELSE p."stock" END AS "level"
      FROM "Product" p
      WHERE p."tenantId" = ${tenantId}
        AND p."inventoryMode" = 'INVENTORY_MANAGED'
        AND p."productType" NOT IN ('SERVICE', 'COMBO')
    ) s
    WHERE s."level" <= s."threshold"`;
}

// Low-stock products, lowest first. `level` is the stock the alert is about (for a variant
// product, its lowest variant).
export async function findLowStockProducts(tenantId: string, take?: number): Promise<{ id: string; level: number }[]> {
  const rows = await prisma.$queryRaw<{ id: string; level: number }[]>`
    ${lowStockSelect(tenantId)}
    ORDER BY s."level" ASC, s."id" ASC
    ${take ? Prisma.sql`LIMIT ${take}` : Prisma.empty}`;
  return rows.map((r) => ({ id: r.id, level: Number(r.level) }));
}

export async function countLowStockProducts(tenantId: string): Promise<number> {
  const [row] = await prisma.$queryRaw<{ count: bigint | number }[]>`
    SELECT COUNT(*) AS "count" FROM (${lowStockSelect(tenantId)}) q`;
  return Number(row?.count ?? 0);
}
