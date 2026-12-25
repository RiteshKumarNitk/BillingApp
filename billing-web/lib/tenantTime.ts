import prisma from "@/lib/prisma";
import { safeTimeZone } from "./zonedTime";

export * from "./zonedTime";

// Small per-process cache — dashboards call several analytics helpers per render, each of which
// needs the same tenant's timezone, and it changes rarely (Settings / superadmin edit).
const TZ_CACHE_TTL_MS = 60 * 1000;
const tzCache = new Map<string, { tz: string; at: number }>();

export async function getTenantTimeZone(tenantId: string): Promise<string> {
  const now = Date.now();
  const cached = tzCache.get(tenantId);
  if (cached && now - cached.at < TZ_CACHE_TTL_MS) return cached.tz;
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { timezone: true } });
  const tz = safeTimeZone(tenant?.timezone);
  tzCache.set(tenantId, { tz, at: now });
  return tz;
}
