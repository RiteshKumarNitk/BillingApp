import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { PageHeader } from '@/components/ui/PageHeader';
import { loadDiscoverModeration } from '@/lib/discover/adminModeration';
import { DISCOVER_LIMITS } from '@/lib/discover/constants';
import DiscoverReportsClient from './DiscoverReportsClient';

export const metadata: Metadata = { title: 'Discover reports | CafeOS admin' };
export const dynamic = 'force-dynamic';

// Superadmin: reported Discover posts and reviews from the customer app (docs/DISCOVER.md,
// "Moderation"). Decisions: lib/actions/discoverModeration.ts.
export default async function DiscoverReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/login');
  if (session.user.role !== 'SUPERADMIN') redirect('/dashboard');

  const data = await loadDiscoverModeration();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Discover reports"
        description={`Posts and reviews that people reported in the CafeOS app. Once ${DISCOVER_LIMITS.reportHideThreshold} different people report something, it is hidden until you decide here. Reporters are never shown, to you or to the cafe.`}
        breadcrumbs={[{ label: 'Platform' }, { label: 'Discover reports' }]}
      />
      <DiscoverReportsClient queue={data.queue} removed={data.removed} history={data.history} threshold={DISCOVER_LIMITS.reportHideThreshold} />
    </div>
  );
}
