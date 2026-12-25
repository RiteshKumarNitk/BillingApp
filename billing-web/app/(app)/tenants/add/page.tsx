import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth/nextauth';
import AddTenantForm from './AddTenantForm';

export const metadata: Metadata = { title: 'Add a cafe | CafeOS admin' };
export const dynamic = 'force-dynamic';

export default async function AddTenantPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'SUPERADMIN') redirect('/dashboard');

  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { amount: 'asc' },
    select: { name: true, amount: true, currency: true, interval: true, trialDays: true },
  });
  return <AddTenantForm plans={plans} />;
}
