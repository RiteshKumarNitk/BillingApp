import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { Lock } from 'lucide-react';
import { authOptions } from '@/lib/auth/nextauth';
import prisma from '@/lib/prisma';
import { loadStudioState, getSelectableThemes } from '@/lib/website/studio/server';
import { isStudioTheme } from '@/lib/website/studio/themes';
import { buildDefaultSiteConfig } from '@/lib/website/studio/defaults';
import { SITE_URL } from '@/lib/marketing/seo';
import StudioClient from '@/components/website/studio/editor/StudioClient';
import type { WebsiteStats } from '@/components/website/studio/editor/panels/StatusPanels';
import { EmptyState } from '@/components/ui/EmptyState';

export const metadata: Metadata = { title: 'Website Studio | CafeOS' };

const DAY = 24 * 60 * 60 * 1000;

async function loadStats(tenantId: string): Promise<WebsiteStats> {
  const now = Date.now();
  const [visits7, visits30, unreadLeads, leads] = await Promise.all([
    prisma.websiteVisit.count({ where: { tenantId, createdAt: { gte: new Date(now - 7 * DAY) } } }),
    prisma.websiteVisit.count({ where: { tenantId, createdAt: { gte: new Date(now - 30 * DAY) } } }),
    prisma.contactLead.count({ where: { tenantId, read: false } }),
    prisma.contactLead.findMany({
      where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 5,
      select: { id: true, name: true, email: true, phone: true, message: true, createdAt: true, read: true },
    }),
  ]);
  return { visits7, visits30, unreadLeads, leads: leads.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })) };
}

export default async function WebsiteStudioPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/login');
  const tenantId = session.user.tenantId;

  if (session.user.role !== 'ADMIN' && session.user.role !== 'SUPERADMIN') {
    return <EmptyState icon={<Lock className="h-6 w-6" />} title="Only the store owner can edit the website" description="Ask the owner of this store to give you access, or to make the change for you." />;
  }
  if (!tenantId) {
    return <EmptyState icon={<Lock className="h-6 w-6" />} title="Website Studio belongs to a store" description="Sign in with a store owner account to edit that store's website. Theme availability is managed under Admin → Website themes." />;
  }

  const state = await loadStudioState(tenantId);
  if (!state) redirect('/dashboard');
  const liveKind = state.published ? 'studio' : state.classicTheme ? 'classic' : 'none';
  const liveTheme = state.published?.theme ?? state.classicTheme;
  const [selectable, stats] = await Promise.all([
    getSelectableThemes(tenantId, isStudioTheme(liveTheme) ? liveTheme : undefined),
    loadStats(tenantId),
  ]);
  const siteUrl = `${SITE_URL}/site/${state.data.slug}`;
  // A brand-new draft starts on a theme this store is allowed to use.
  const draft = !state.hasDraft && !state.published && selectable.length && !selectable.includes(state.draft.theme)
    ? buildDefaultSiteConfig(selectable[0], state.data)
    : state.draft;

  return (
    <div className="-m-4 h-[calc(100dvh-4rem)] sm:-m-6 lg:-m-8">
      <StudioClient
        initial={{
          config: draft,
          data: state.data,
          published: state.published,
          hasDraft: state.hasDraft,
          draftUpdatedAt: state.draftUpdatedAt,
          publishedAt: state.publishedAt,
          canRollback: state.canRollback,
          liveKind,
          liveTheme,
        }}
        selectable={selectable}
        siteUrl={siteUrl}
        previewSrc="/studio-preview?embed=1"
        stats={stats}
      />
    </div>
  );
}
