import React from 'react';
import WebsiteRenderer from '@/components/website/WebsiteRenderer';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getCachedPublicSite, getWebsiteConfig } from '@/lib/website/utils';
import { toPublicSiteTenant } from '@/lib/website/publicTenant';
import SiteRenderer from '@/components/website/studio/SiteRenderer';
import { columnsToSiteConfig, toSiteData } from '@/lib/website/studio/storage';

export const dynamic = 'force-dynamic';

interface SitePageProps {
  params: Promise<{
    tenantId: string;
  }>;
}

export async function generateMetadata({ params }: SitePageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const tenant = await getCachedPublicSite(resolvedParams.tenantId);

  if (!tenant) {
    return { title: 'Site Not Found' };
  }

  if (!tenant.websiteSettings) {
    return { title: tenant.name, description: tenant.aboutText || `${tenant.name} - Built with CafeOS` };
  }

  const studio = columnsToSiteConfig(tenant.websiteSettings as Parameters<typeof columnsToSiteConfig>[0], toSiteData(tenant));
  if (studio) {
    const title = studio.seo.metaTitle || studio.brand.siteName || tenant.name;
    const description = studio.seo.metaDescription || studio.brand.tagline || tenant.aboutText || `${tenant.name} - Built with CafeOS`;
    const hero = studio.sections.find((s) => s.type === 'hero');
    const image = studio.seo.ogImageUrl || (hero?.type === 'hero' ? hero.data.imageUrl : '');
    return {
      title,
      description,
      keywords: studio.seo.keywords || undefined,
      openGraph: { title, description, images: image ? [{ url: image }] : undefined },
    };
  }

  const config = getWebsiteConfig(tenant);
  const title = config.seo?.metaTitle || tenant.name;
  const description = config.seo?.metaDescription || tenant.aboutText || `${tenant.name} - Built with CafeOS`;

  return {
    title,
    description,
    keywords: config.seo?.keywords || undefined,
    alternates: config.seo?.canonicalUrl ? { canonical: config.seo.canonicalUrl } : undefined,
    openGraph: {
      title,
      description,
      images: config.seo?.ogImageUrl ? [{ url: config.seo.ogImageUrl }] : undefined,
    },
  };
}

export default async function SitePage({ params }: SitePageProps) {
  const resolvedParams = await params;
  const tenant = await getCachedPublicSite(resolvedParams.tenantId);

  if (!tenant) {
    notFound();
  }

  const studio = columnsToSiteConfig(tenant.websiteSettings as Parameters<typeof columnsToSiteConfig>[0], toSiteData(tenant));
  if (studio) return <SiteRenderer mode="live" page="home" config={studio} data={toSiteData(tenant)} />;

  const config = getWebsiteConfig(tenant);

  return (
    <WebsiteRenderer config={config} tenant={toPublicSiteTenant(tenant)} />
  );
}
