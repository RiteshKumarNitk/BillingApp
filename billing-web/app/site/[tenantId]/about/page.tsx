import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { resolveTenant, getWebsiteConfig } from '@/lib/website/utils';
import SitePageShell from '@/components/website/SitePageShell';
import PageDisabled from '@/components/website/PageDisabled';
import AboutContent from './AboutContent';
import { toPublicSiteTenant } from '@/lib/website/publicTenant';
import SiteRenderer from '@/components/website/studio/SiteRenderer';
import { columnsToSiteConfig, toSiteData } from '@/lib/website/studio/storage';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ tenantId: string }> }): Promise<Metadata> {
  const { tenantId } = await params;
  const tenant = await resolveTenant(tenantId);
  if (!tenant) return { title: 'About - Not Found' };
  const studio = columnsToSiteConfig(tenant.websiteSettings, toSiteData(tenant));
  if (studio) {
    const name = studio.brand.siteName || tenant.name;
    if (!studio.pages.about) return { title: 'About - Not Found', robots: { index: false, follow: false } };
    return { title: `About ${name}`, description: tenant.aboutText || studio.brand.tagline || `Learn more about ${name}` };
  }
  const config = getWebsiteConfig(tenant);
  if (config.pages?.about === false) return { title: 'About - Not Found', robots: { index: false, follow: false } };
  return { title: `About ${tenant.name}`, description: tenant.aboutText || `Learn more about ${tenant.name}` };
}

export default async function AboutPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  const tenant = await resolveTenant(tenantId);
  if (!tenant) notFound();

  const studio = columnsToSiteConfig(tenant.websiteSettings, toSiteData(tenant));
  if (studio) return <SiteRenderer mode="live" page="about" config={studio} data={toSiteData(tenant, [])} />;

  const config = getWebsiteConfig(tenant);

  if (config.pages?.about === false) {
    return (
      <SitePageShell config={config} tenant={toPublicSiteTenant(tenant)}>
        <PageDisabled label="About" />
      </SitePageShell>
    );
  }

  return (
    <SitePageShell config={config} tenant={toPublicSiteTenant(tenant)}>
      <AboutContent config={config} tenant={toPublicSiteTenant(tenant)} />
    </SitePageShell>
  );
}
