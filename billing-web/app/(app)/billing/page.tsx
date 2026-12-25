import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import GenericBillingClient from './GenericBillingClient';
import CafeBillingClient from './CafeBillingClient';
import { FirstBillGuide } from '@/components/onboarding/FirstBillGuide';

export default async function BillingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    redirect('/auth/login');
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: session.user.tenantId },
    select: { businessType: true }
  });

  if (tenant?.businessType === 'CAFE') {
    // Onboarding: a short guide until the cafe's first bill (docs/ONBOARDING.md).
    const canBill = session.user.role === 'ADMIN' || (session.user.permissions || []).includes('CREATE_BILL');
    const firstBill = canBill && (await prisma.transaction.count({ where: { tenantId: session.user.tenantId } })) === 0;
    return (
      <>
        <CafeBillingClient />
        {firstBill && <FirstBillGuide />}
      </>
    );
  }

  return <GenericBillingClient />;
}
