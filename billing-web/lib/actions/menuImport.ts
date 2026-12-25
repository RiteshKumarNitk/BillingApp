"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth/nextauth";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { requirePermission } from "@/lib/permissions";
import { checkFeatureLimit } from "@/lib/subscription";
import { invalidatePublicCache } from "@/lib/publicCache";
import { MENU_IMPORT_MAX_ROWS, validateMenuRow, type MenuRow } from "@/lib/onboarding/menuImport";

// Menu import for new cafes (app/(app)/products/import). Every row is checked again here with the
// same rules as the page. Items that already exist (same name) are skipped, never overwritten.
// Imported items are "always available" (no stock counting), like most cafe menu items; owners
// can switch an item to stock tracking later. docs/ONBOARDING.md, "Menu import".

export type MenuImportResult = { created: number; skipped: string[]; invalid: number };

export async function importMenuItems(rows: MenuRow[]): Promise<ActionResult<MenuImportResult>> {
  return runAction("importMenuItems", async () => {
    const session = await getServerSession(authOptions);
    const tenantId = session?.user?.tenantId;
    if (!session || !tenantId || session.user.role === "SUPERADMIN") throw new UserError("Please sign in to your cafe again.");
    await requirePermission("CREATE_PRODUCT");
    if (!Array.isArray(rows) || rows.length === 0) throw new UserError("There are no rows to import.");
    if (rows.length > MENU_IMPORT_MAX_ROWS) throw new UserError(`Import at most ${MENU_IMPORT_MAX_ROWS} items at a time.`);

    const limit = await checkFeatureLimit(tenantId, "products");
    if (!limit.allowed) throw new UserError(limit.reason);

    const asText = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v)).slice(0, 600);
    const clean = rows.map((r) => validateMenuRow({
      name: asText(r?.name), category: asText(r?.category), price: asText(r?.price), gst: asText(r?.gst),
      type: asText(r?.type), description: asText(r?.description), inclusive: asText(r?.inclusive),
    }));
    const valid = clean.flatMap((c) => (c.item ? [c.item] : []));
    const invalid = clean.length - valid.length;

    const existing = await prisma.product.findMany({ where: { tenantId }, select: { name: true } });
    const seen = new Set(existing.map((p) => p.name.trim().toLowerCase()));
    const skipped: string[] = [];
    const toCreate = valid.filter((i) => {
      const k = i.name.toLowerCase();
      if (seen.has(k)) { skipped.push(i.name); return false; }
      seen.add(k);
      return true;
    });

    if (toCreate.length > 0) {
      await prisma.product.createMany({
        data: toCreate.map((i) => ({
          tenantId,
          name: i.name,
          category: i.category,
          salePrice: i.salePrice,
          mrp: i.salePrice,
          gstRate: i.gstRate,
          gstInclusive: i.gstInclusive,
          foodType: i.foodType,
          description: i.description,
          productType: "SIMPLE",
          unit: "PIECE",
          inventoryMode: "ALWAYS_AVAILABLE",
        })),
      });
      await prisma.auditLog.create({ data: { tenantId, userId: session.user.id, action: "MENU_IMPORTED", details: `Imported ${toCreate.length} menu item(s); skipped ${skipped.length} already on the menu, ${invalid} with problems.` } });
      invalidatePublicCache();
      revalidatePath("/products");
      revalidatePath("/dashboard");
    }
    return { created: toCreate.length, skipped, invalid };
  });
}
