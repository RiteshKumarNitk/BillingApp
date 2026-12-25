import prisma from '@/lib/prisma';
import { isStudioPublished } from '@/lib/website/studio/storage';
import type { SetupFacts } from '@/lib/onboarding/setupProgress';

// Database side of the setup checklist (lib/onboarding/setupProgress.ts). docs/ONBOARDING.md.

const TENANT_SELECT = {
  id: true,
  phone: true,
  address: true,
  shop: { select: { upiId: true } },
  websiteSettings: { select: { theme: true, appearance: true } },
} as const;

type TenantRow = {
  id: string;
  phone: string | null;
  address: string | null;
  shop: { upiId: string | null } | null;
  websiteSettings: { theme: unknown; appearance: unknown } | null;
};

function facts(t: TenantRow, counts: { products: number; tables: number; staff: number; bills: number; posts: number }): SetupFacts {
  return {
    hasPhone: !!t.phone?.trim(),
    hasAddress: !!t.address?.trim(),
    hasUpi: !!t.shop?.upiId?.trim(),
    productCount: counts.products,
    tableCount: counts.tables,
    staffCount: counts.staff,
    websitePublished: isStudioPublished(t.websiteSettings),
    billCount: counts.bills,
    discoverPostCount: counts.posts,
  };
}

export async function loadSetupFacts(tenantId: string): Promise<SetupFacts | null> {
  const [tenant, products, tables, staff, bills, posts] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: TENANT_SELECT }),
    prisma.product.count({ where: { tenantId } }),
    prisma.table.count({ where: { tenantId } }),
    prisma.user.count({ where: { tenantId, role: { not: 'ADMIN' } } }),
    prisma.transaction.count({ where: { tenantId } }),
    prisma.discoverPost.count({ where: { tenantId } }),
  ]);
  if (!tenant) return null;
  return facts(tenant as TenantRow, { products, tables, staff, bills, posts });
}

/** Facts for many cafes at once (the superadmin follow-up list): one grouped count per table. */
export async function loadSetupFactsMany(tenantIds: string[]): Promise<Map<string, SetupFacts & { lastBillAt: Date | null }>> {
  const out = new Map<string, SetupFacts & { lastBillAt: Date | null }>();
  if (tenantIds.length === 0) return out;
  const where = { tenantId: { in: tenantIds } };
  const [tenants, products, tables, staff, bills, posts] = await Promise.all([
    prisma.tenant.findMany({ where: { id: { in: tenantIds } }, select: TENANT_SELECT }),
    prisma.product.groupBy({ by: ['tenantId'], where, _count: { _all: true } }),
    prisma.table.groupBy({ by: ['tenantId'], where, _count: { _all: true } }),
    prisma.user.groupBy({ by: ['tenantId'], where: { ...where, role: { not: 'ADMIN' } }, _count: { _all: true } }),
    prisma.transaction.groupBy({ by: ['tenantId'], where, _count: { _all: true }, _max: { createdAt: true } }),
    prisma.discoverPost.groupBy({ by: ['tenantId'], where, _count: { _all: true } }),
  ]);
  const count = (rows: { tenantId: string; _count: { _all: number } }[], id: string) => rows.find((r) => r.tenantId === id)?._count._all ?? 0;
  for (const t of tenants as TenantRow[]) {
    const bill = bills.find((b) => b.tenantId === t.id);
    out.set(t.id, {
      ...facts(t, { products: count(products, t.id), tables: count(tables, t.id), staff: count(staff, t.id), bills: bill?._count._all ?? 0, posts: count(posts, t.id) }),
      lastBillAt: bill?._max.createdAt ?? null,
    });
  }
  return out;
}
