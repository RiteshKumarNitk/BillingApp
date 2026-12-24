import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDemoSite } from '@/lib/website/studio/demo';
import { getStudioTheme, isStudioTheme } from '@/lib/website/studio/themes';
import { STUDIO_THEME_IDS } from '@/lib/website/studio/types';
import { SITE_URL } from '@/lib/marketing/seo';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import StudioClient from '@/components/website/studio/editor/StudioClient';

// The Website Studio editor running on a demo restaurant, for showing prospects how customization
// works. Same editor and preview as owners get; in demo mode it has no save, publish or upload, and
// the preview's cart never places an order.

export async function generateMetadata({ params }: { params: Promise<{ themeId: string }> }): Promise<Metadata> {
  const { themeId } = await params;
  if (!isStudioTheme(themeId)) return { title: 'Theme not found' };
  return { title: `Customize ${getStudioTheme(themeId).name} | CafeOS demo`, robots: { index: false, follow: true } };
}

export default async function ThemeCustomizeDemoPage({ params }: { params: Promise<{ themeId: string }> }) {
  const { themeId } = await params;
  if (!isStudioTheme(themeId)) notFound();
  const { data, config } = getDemoSite(themeId);
  return (
    <ToastProvider>
      <ConfirmProvider>
        <div className="h-dvh">
          <StudioClient
            demo
            initial={{ config, data, published: null, hasDraft: false, draftUpdatedAt: null, publishedAt: null, canRollback: false, liveKind: 'none', liveTheme: null }}
            selectable={[...STUDIO_THEME_IDS]}
            siteUrl={`${SITE_URL}/site/your-restaurant`}
            previewSrc={`/website-themes/${themeId}?embed=1`}
            stats={null}
          />
        </div>
      </ConfirmProvider>
    </ToastProvider>
  );
}
