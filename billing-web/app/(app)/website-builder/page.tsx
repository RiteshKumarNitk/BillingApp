import React from 'react';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { WebsiteConfig } from '@/lib/website/types';
import { getThemeDefaultConfig, DEFAULT_THEME_ID } from '@/lib/website/themeDefinitions';
import { getThemesForBusinessType } from '@/lib/website/registry';
import { getActiveSubscription, DEFAULT_STARTER_THEMES, classicThemeAllowlist } from '@/lib/subscription';
import WebsiteBuilderClient from './WebsiteBuilderClient';
import { PUBLISHED_WEBSITE_SELECT, isStudioPublished } from '@/lib/website/studio/storage';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Lock, Sparkles } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';

export const metadata = {
  title: 'Website builder | CafeOS',
};

// The classic builder is kept only for stores whose live website still uses a classic theme. Stores
// on a Website Studio theme (and new stores) are sent to Website Studio, so saving here can never
// overwrite a Studio site with the older format.
export default async function WebsiteBuilderPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    return null;
  }

  if (session.user.role !== 'ADMIN' && session.user.role !== 'SUPERADMIN') {
    return <EmptyState icon={<Lock className="h-6 w-6" />} title="Only the store owner can edit the website" description="Ask the owner of this store to give you access, or to make the change for you." />;
  }

  const live = session.user.tenantId
    ? await prisma.website.findUnique({ where: { tenantId: session.user.tenantId }, select: { theme: true, appearance: true } })
    : null;
  if (!live || isStudioPublished(live)) redirect('/website-studio');

  const tenant = await prisma.tenant.findUnique({
    where: { id: session.user.tenantId },
    include: {
      websiteSettings: { select: PUBLISHED_WEBSITE_SELECT },
      products: { include: { variants: true }, where: { stock: { gt: -1 } } }
    }
  });

  if (!tenant) return null;

  const activeSub = await getActiveSubscription(tenant.id);
  const allowedThemes = classicThemeAllowlist(activeSub?.allowedThemes ?? DEFAULT_STARTER_THEMES);

  let config: WebsiteConfig = (tenant.websiteSettings as unknown as WebsiteConfig);

  if (!config || !config.sections || config.sections.length < 3) {
    const defaultThemeId = getThemesForBusinessType(tenant.businessType)[0]?.id || DEFAULT_THEME_ID;
    config = getThemeDefaultConfig(defaultThemeId, tenant);
  }

  return (
    <div className="h-[calc(100dvh-4rem)] -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 flex flex-col bg-gray-50">
      <div className="border-b border-gray-200 bg-white px-4 py-3 sm:px-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Classic website builder</h1>
          <p className="text-sm text-gray-500">Your live website uses a classic theme. New themes, drafts and publishing are in Website Studio.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/website-studio" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-gray-900 rounded-lg hover:bg-gray-800 shadow-sm transition-colors">
            <Sparkles className="h-4 w-4" aria-hidden /> Open Website Studio
          </Link>
          <a
            href={`/site/${tenant.websiteSlug || tenant.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 shadow-sm transition-colors"
          >
            View Live Site
          </a>
        </div>
      </div>

      <WebsiteBuilderClient
        initialConfig={config}
        tenantId={tenant.id}
        tenantWebsiteSlug={tenant.websiteSlug || tenant.id}
        tenant={tenant}
        allowedThemes={allowedThemes}
        initialAboutInfo={{
          tagline: tenant.tagline || '',
          aboutText: tenant.aboutText || '',
          logoUrl: tenant.logoUrl || '',
          coverImageUrl: tenant.coverImageUrl || '',
          shopFrontImageUrl: tenant.shopFrontImageUrl || '',
          ownerImageUrl: tenant.ownerImageUrl || '',
          businessHours: tenant.businessHours || '',
        }}
      />
    </div>
  );
}
