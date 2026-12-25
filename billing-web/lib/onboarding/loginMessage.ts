import prisma from "@/lib/prisma";
import { LEGAL_DETAILS } from "@/lib/legal/site";
import { blockedLoginMessage } from "@/lib/onboarding/rules";

/**
 * Why a cafe's staff can't sign in yet (pending, rejected, paused), with the rejection reason.
 * Shown by the web and app logins only after the password matched. docs/ONBOARDING.md.
 */
export async function tenantBlockedMessage(tenantId: string, status: string): Promise<string> {
  let reason: string | null = null;
  if (status === "REJECTED") {
    const log = await prisma.auditLog.findFirst({
      where: { tenantId, action: "TENANT_REJECTED" },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    reason = log?.details ?? null;
  }
  return blockedLoginMessage(status, { supportContact: LEGAL_DETAILS.supportEmail, reason });
}
