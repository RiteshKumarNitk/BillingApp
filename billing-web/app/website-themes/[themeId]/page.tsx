import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDemoSite } from '@/lib/website/studio/demo';
import { getStudioTheme, isStudioTheme } from '@/lib/website/studio/themes';
import PreviewFrame from '@/components/website/studio/PreviewFrame';

// A complete demo restaurant website for one theme, rendered by the same components as real
// tenant sites. Demo mode never calls the order, sign-in, table or visit APIs: "checkout" only
// shows a confirmation, and nothing is saved.

export async function generateMetadata({ params }: { params: Promise<{ themeId: string }> }): Promise<Metadata> {
  const { themeId } = await params;
  if (!isStudioTheme(themeId)) return { title: 'Theme not found' };
  const theme = getStudioTheme(themeId);
  return {
    title: `${theme.name} theme demo | CafeOS website themes`,
    description: theme.description,
    // Sample restaurants: keep them out of search results so they are never mistaken for real ones.
    robots: { index: false, follow: true },
  };
}

export default async function ThemeDemoPage({ params, searchParams }: { params: Promise<{ themeId: string }>; searchParams: Promise<{ embed?: string }> }) {
  const { themeId } = await params;
  if (!isStudioTheme(themeId)) notFound();
  const { data, config } = getDemoSite(themeId);
  const { embed } = await searchParams;
  const embedded = embed === '1';
  return <PreviewFrame initialConfig={config} data={data} mode="demo" embedded={embedded} banner={embedded ? undefined : { kind: 'demo', themeId }} />;
}
