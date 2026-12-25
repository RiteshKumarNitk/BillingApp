import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth/nextauth';
import { hasPermission } from '@/lib/permissions';
import { PageHeader } from '@/components/ui/PageHeader';
import MenuImportClient from './MenuImportClient';

export const metadata: Metadata = { title: 'Import menu | CafeOS' };
export const dynamic = 'force-dynamic';

// Onboarding: add a whole menu at once from a spreadsheet or the starter cafe menu
// (docs/ONBOARDING.md, "Menu import"). Saving: lib/actions/menuImport.ts.
export default async function MenuImportPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) redirect('/auth/login');
  if (!(await hasPermission('CREATE_PRODUCT'))) redirect('/products');
  const existing = await prisma.product.findMany({ where: { tenantId: session.user.tenantId }, select: { name: true } });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Import your menu"
        description="Upload a spreadsheet, or start from our cafe menu and change the names and prices. Nothing is saved until you press Import."
        breadcrumbs={[{ label: 'Menu', href: '/products' }, { label: 'Import' }]}
      />
      <MenuImportClient existingNames={existing.map((p) => p.name)} />
    </div>
  );
}
