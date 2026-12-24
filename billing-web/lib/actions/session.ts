"use server";

import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions, clearSessionStateCache } from "@/lib/auth/nextauth";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";

// M22: "Log out of all devices". Every web session and staff-app token issued before now stops
// working (lib/auth/nextauth.ts and lib/auth/mobile.ts both compare against sessionsValidAfter),
// including this one, so the caller signs out right after. Other server instances pick it up
// within their 30-second session cache.
export async function logOutAllDevices(): Promise<ActionResult<void>> {
  return runAction("logOutAllDevices", async () => {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId || session.user.role === "CUSTOMER") throw new UserError("You're not signed in.");
    await prisma.user.update({ where: { id: userId }, data: { sessionsValidAfter: new Date() } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.user.tenantId || null,
        userId,
        action: "LOGOUT_ALL_DEVICES",
        details: "Signed out of all devices.",
      },
    });
    clearSessionStateCache();
  });
}
