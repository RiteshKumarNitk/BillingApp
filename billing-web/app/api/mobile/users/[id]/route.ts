import prisma from '@/lib/prisma';
import { requireMobileStaff } from '@/lib/auth/mobile';
import { corsResponse } from '@/lib/cors';
import { clearSessionStateCache } from '@/lib/auth/nextauth';

// C1: was callable by any staff token and could delete anyone in the tenant, the owner included.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireMobileStaff(request, 'MANAGE_USERS');
    if (!auth.ok) return auth.response;
    const authUser = auth.user;

    if (id === authUser.id) {
      return corsResponse({ error: 'You cannot delete your own account' }, { status: 400 });
    }

    const target = await prisma.user.findFirst({
      where: { id, tenantId: authUser.tenantId },
      select: { id: true, role: true },
    });
    if (!target) {
      return corsResponse({ error: 'User not found' }, { status: 404 });
    }
    // The tenant owner account can only be removed by the platform (superadmin).
    if (target.role === 'ADMIN' && authUser.role !== 'SUPERADMIN') {
      return corsResponse({ error: "The store owner's account can't be deleted" }, { status: 403 });
    }

    await prisma.user.delete({ where: { id } });
    clearSessionStateCache();
    return corsResponse({ success: true });
  } catch (error: any) {
    // Transaction.userId has no cascade: a user who has made sales keeps the audit trail.
    if (error?.code === 'P2003') {
      return corsResponse(
        { error: "This user has billing history and can't be deleted. Change their role or password instead." },
        { status: 409 }
      );
    }
    console.error('Mobile users DELETE error:', error);
    return corsResponse({ error: 'Internal server error' }, { status: 500 });
  }
}

export { OPTIONS } from '@/lib/cors';
