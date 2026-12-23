"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions, clearSessionStateCache } from "@/lib/auth/nextauth";
import { requirePermission, PERMISSIONS, Permission } from "@/lib/permissions";
import { revalidatePath } from "next/cache";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";

function roleWriteError(error: unknown): never {
  if ((error as { code?: string })?.code === "P2002") throw new UserError("A role with this name already exists.");
  throw error;
}

export async function getRoles() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  const roles = await prisma.role.findMany({
    where: { tenantId: session.user.tenantId },
    include: { _count: { select: { users: true } } },
    orderBy: { createdAt: 'asc' }
  });

  return roles;
}

async function createRoleImpl(name: string, permissions: string[]) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  await requirePermission('MANAGE_USERS');

  if (!name.trim()) throw new UserError("Role name is required");

  // Filter out invalid permissions just in case
  const validPermissions = permissions.filter(p => Object.keys(PERMISSIONS).includes(p));
  const role = await prisma.role
    .create({
      data: {
        name: name.trim(),
        permissions: validPermissions,
        tenantId: session.user.tenantId
      }
    })
    .catch(roleWriteError);

  revalidatePath('/roles');
  return role;
}

async function updateRoleImpl(roleId: string, name: string, permissions: string[]) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  await requirePermission('MANAGE_USERS');

  if (!name.trim()) throw new UserError("Role name is required");

  // Prevent editing the default "Owner" role. Scoped to the tenant like the update below.
  const existingRole = await prisma.role.findUnique({ where: { id: roleId, tenantId: session.user.tenantId } });
  if (!existingRole) throw new UserError("Role not found");
  if (existingRole.name === 'Owner') {
    throw new UserError("Cannot edit the default Owner role");
  }

  const validPermissions = permissions.filter(p => Object.keys(PERMISSIONS).includes(p));

  const role = await prisma.role
    .update({
      where: { id: roleId, tenantId: session.user.tenantId },
      data: {
        name: name.trim(),
        permissions: validPermissions,
      }
    })
    .catch(roleWriteError);

  // Increment tokenVersion for all users with this role so their sessions refresh
  await prisma.user.updateMany({
    where: { tenantRoleId: roleId },
    data: { tokenVersion: { increment: 1 } }
  });
  clearSessionStateCache();

  revalidatePath('/roles');
  return role;
}

async function deleteRoleImpl(roleId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) throw new UserError("Unauthorized");

  await requirePermission('MANAGE_USERS');

  const role = await prisma.role.findUnique({
    where: { id: roleId, tenantId: session.user.tenantId },
    include: { _count: { select: { users: true } } }
  });

  if (!role) throw new UserError("Role not found");
  if (role.name === 'Owner') throw new UserError("Cannot delete the Owner role");
  if (role._count.users > 0) throw new UserError("Cannot delete a role that is assigned to users");

  // Increment tokenVersion for users who had this role (they'll lose this role's permissions)
  await prisma.user.updateMany({
    where: { tenantRoleId: roleId },
    data: { tenantRoleId: null, tokenVersion: { increment: 1 } }
  });
  clearSessionStateCache();

  await prisma.role.delete({
    where: { id: roleId }
  });

  revalidatePath('/roles');
}

// Exported wrappers return ActionResult (M12): a thrown error's message is masked in production,
// so "a unit with this name already exists" used to reach the user as a generic failure.
export async function createRole(name: string, permissions: string[]) {
  return runAction("createRole", () => createRoleImpl(name, permissions));
}

export async function updateRole(roleId: string, name: string, permissions: string[]) {
  return runAction("updateRole", () => updateRoleImpl(roleId, name, permissions));
}

export async function deleteRole(roleId: string): Promise<ActionResult<void>> {
  return runAction("deleteRole", () => deleteRoleImpl(roleId));
}
