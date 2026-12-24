import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { resolveTenant, getWebsiteConfig } from '@/lib/website/utils';
import SitePageShell from '@/components/website/SitePageShell';
import PageDisabled from '@/components/website/PageDisabled';
import ContactContent from './ContactContent';
import { toPublicSiteTenant } from '@/lib/website/publicTenant';
import SiteRenderer from '@/components/website/studio/SiteRenderer';
import { columnsToSiteConfig, toSiteData } from '@/lib/website/studio/storage';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ tenantId: string }> }): Promise<Metadata> {
  const { tenantId } = await params;
  const tenant = await resolveTenant(tenantId);
  if (!tenant) return { title: 'Contact - Not Found' };
  const studio = columnsToSiteConfig(tenant.websiteSettings, toSiteData(tenant));
  if (studio) {
    const name = studio.brand.siteName || tenant.name;
    if (!studio.pages.contact) return { title: 'Contact - Not Found', robots: { index: false, follow: false } };
    return { title: `Contact ${name}`, description: `Get in touch with ${name}` };
  }
  const config = getWebsiteConfig(tenant);
  if (config.pages?.contact === false) return { title: 'Contact - Not Found', robots: { index: false, follow: false } };
  return { title: `Contact ${tenant.name}`, description: `Get in touch with ${tenant.name}` };
}

export default async function ContactPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  const tenant = await resolveTenant(tenantId);
  if (!tenant) notFound();

  const studio = columnsToSiteConfig(tenant.websiteSettings, toSiteData(tenant));
  if (studio) return <SiteRenderer mode="live" page="contact" config={studio} data={toSiteData(tenant, [])} />;

  const config = getWebsiteConfig(tenant);

  if (config.pages?.contact === false) {
    return (
      <SitePageShell config={config} tenant={toPublicSiteTenant(tenant)}>
        <PageDisabled label="Contact" />
      </SitePageShell>
    );
  }

  return (
    <SitePageShell config={config} tenant={toPublicSiteTenant(tenant)}>
      <ContactContent config={config} tenant={toPublicSiteTenant(tenant)} />
    </SitePageShell>
  );
}
