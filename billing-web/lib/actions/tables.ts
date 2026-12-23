"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import { revalidatePath } from "next/cache";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { checkFeatureLimit } from "@/lib/subscription";

// Table management (QR ordering) is gated the same way as the Website Builder — store-owner only
// — rather than a new granular permission, since new Role.permissions values aren't backfilled to
// existing tenants' roles (see lib/permissions.client.ts).
async function requireOwner() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERADMIN") {
    throw new UserError("Forbidden - only the store owner can manage tables");
  }
  return session;
}

function tableWriteError(error: unknown): never {
  const code = (error as { code?: string })?.code;
  if (code === "P2002") throw new UserError("A table with this name already exists.");
  if (code === "P2025") throw new UserError("That table no longer exists. Refresh the page.");
  throw error;
}

export async function getTables() {
  const session = await requireOwner();
  return prisma.table.findMany({
    where: { tenantId: session.user.tenantId },
    orderBy: { label: "asc" },
  });
}

async function createTableImpl(label: string) {
  const session = await requireOwner();
  const trimmed = label.trim();
  if (!trimmed) throw new UserError("Table label is required");

  const limitCheck = await checkFeatureLimit(session.user.tenantId, "tables");
  if (!limitCheck.allowed) {
    throw new UserError(limitCheck.reason || "Your plan's table limit has been reached.");
  }

  const table = await prisma.table
    .create({ data: { tenantId: session.user.tenantId, label: trimmed } })
    .catch(tableWriteError);

  revalidatePath("/tables");
  return table;
}

async function updateTableImpl(tableId: string, data: { label?: string; isActive?: boolean }) {
  const session = await requireOwner();

  const updateData: any = {};
  if (data.label !== undefined) {
    const trimmed = data.label.trim();
    if (!trimmed) throw new UserError("Table label is required");
    updateData.label = trimmed;
  }
  if (data.isActive !== undefined) updateData.isActive = data.isActive;

  const table = await prisma.table
    .update({ where: { id: tableId, tenantId: session.user.tenantId }, data: updateData })
    .catch(tableWriteError);

  revalidatePath("/tables");
  return table;
}

async function deleteTableImpl(tableId: string) {
  const session = await requireOwner();

  await prisma.table
    .delete({ where: { id: tableId, tenantId: session.user.tenantId } })
    .catch(tableWriteError);

  revalidatePath("/tables");
}

// Exported wrappers return ActionResult (M12): a thrown error's message is masked in production,
// so "a unit with this name already exists" used to reach the user as a generic failure.
export async function createTable(label: string) {
  return runAction("createTable", () => createTableImpl(label));
}

export async function updateTable(tableId: string, data: { label?: string; isActive?: boolean }) {
  return runAction("updateTable", () => updateTableImpl(tableId, data));
}

export async function deleteTable(tableId: string): Promise<ActionResult<void>> {
  return runAction("deleteTable", () => deleteTableImpl(tableId));
}
