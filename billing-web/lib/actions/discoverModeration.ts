"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth/nextauth";
import prisma from "@/lib/prisma";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { log } from "@/lib/logger";
import { deleteDiscoverAssets, parseStoredMedia, type StoredMedia } from "@/lib/discover/media";
import {
  MODERATION_ACTIONS, auditMarker, cleanNote, keepUpdate, moderationState, removeUpdate, summarizeReasons, splitReports,
  type ModerationDecision, type ModerationKind,
} from "@/lib/discover/moderationView";

// Superadmin decisions on reported Discover posts and reviews (screen: /admin/discover-reports).
// How each decision is stored: lib/discover/moderationView.ts. Every decision is one transaction
// with its AuditLog row, and only applies if the item is still in the state the moderator saw
// (someone else may have decided, or the cafe may have hidden or deleted the post, meanwhile).

const inputSchema = z.object({
  kind: z.enum(["post", "review"]),
  id: z.string().uuid(),
  decision: z.enum(["KEEP", "REMOVE", "RESTORE", "DELETE"]),
  note: z.string().optional().nullable(),
});

const VERBS: Record<ModerationDecision, string> = { KEEP: "Kept", REMOVE: "Removed", RESTORE: "Restored", DELETE: "Deleted" };
const STALE = "This item changed while you were looking at it (someone else may have decided). Refresh to see where it stands.";

export async function decideDiscoverReport(input: { kind: ModerationKind; id: string; decision: ModerationDecision; note?: string | null }): Promise<ActionResult<{ decision: ModerationDecision }>> {
  return runAction("discover.moderation", async () => {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "SUPERADMIN") throw new UserError("Superadmin access required.");
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) throw new UserError("That request isn't valid. Refresh and try again.");
    const { kind, id, decision } = parsed.data;
    let note: string | null;
    try { note = cleanNote(parsed.data.note); } catch (e) { throw new UserError((e as Error).message); }

    let mediaToDelete: StoredMedia[] = [];
    await prisma.$transaction(async (tx) => {
      const row = kind === "post"
        ? await tx.discoverPost.findUnique({ where: { id }, select: { id: true, tenantId: true, status: true, hiddenReason: true, reportCount: true, media: true, tenant: { select: { name: true } }, reports: { select: { reason: true, createdAt: true } } } })
        : await tx.discoverReview.findUnique({ where: { id }, select: { id: true, tenantId: true, status: true, reportCount: true, tenant: { select: { name: true } }, reports: { select: { reason: true, createdAt: true } } } });
      if (!row) throw new UserError(kind === "post" ? "This post was already deleted." : "This review was already deleted.");
      const hiddenReason: string | null = "hiddenReason" in row ? (row.hiddenReason as string | null) : null;
      const state = moderationState(kind, { status: row.status, hiddenReason, reportCount: row.reportCount });

      const allowed: Record<ModerationDecision, boolean> = {
        KEEP: row.reportCount > 0,
        REMOVE: row.reportCount > 0,
        RESTORE: state === "REMOVED",
        DELETE: row.reportCount > 0 || state === "REMOVED",
      };
      if (!allowed[decision]) throw new UserError(STALE);

      // Same status, hiddenReason and reportCount as just read, or nothing happens.
      const guard = { id, status: row.status, reportCount: row.reportCount, ...(kind === "post" ? { hiddenReason } : {}) };
      if (decision === "DELETE") {
        const { count } = kind === "post" ? await tx.discoverPost.deleteMany({ where: guard }) : await tx.discoverReview.deleteMany({ where: guard });
        if (count !== 1) throw new UserError(STALE);
        if ("media" in row) mediaToDelete = parseStoredMedia(row.media);
      } else {
        const data = decision === "REMOVE" ? removeUpdate(kind) : keepUpdate(kind, { status: row.status, hiddenReason });
        const { count } = kind === "post" ? await tx.discoverPost.updateMany({ where: guard, data }) : await tx.discoverReview.updateMany({ where: guard, data });
        if (count !== 1) throw new UserError(STALE);
      }

      const { pending } = splitReports(row.reports, row.reportCount);
      const reportsText = row.reportCount > 0
        ? `${row.reportCount} ${row.reportCount === 1 ? "report" : "reports"}: ${summarizeReasons(pending)}`
        : `${row.reports.length} earlier ${row.reports.length === 1 ? "report" : "reports"}`;
      await tx.auditLog.create({
        data: {
          tenantId: row.tenantId,
          userId: session.user.id ?? null,
          action: MODERATION_ACTIONS[decision],
          details: `${VERBS[decision]} Discover ${kind} ${auditMarker(kind, id)} of "${row.tenant.name}" (${reportsText}).${note ? ` Note: ${note}` : ""}`,
        },
      });
    });

    // Files go after the row is gone, like the owner's own delete (best effort).
    if (mediaToDelete.length) await deleteDiscoverAssets(mediaToDelete);
    log.info("discover.moderation", { kind, id, decision, by: session.user.id });
    revalidatePath("/admin/discover-reports");
    revalidatePath("/dashboard");
    return { decision };
  });
}
