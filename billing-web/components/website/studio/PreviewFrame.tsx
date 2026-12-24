'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, ArrowLeft, Sparkles } from 'lucide-react';
import type { SiteConfig, SiteData, SitePage } from '@/lib/website/studio/types';
import { normalizeSiteConfig } from '@/lib/website/studio/defaults';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { STUDIO_MSG, PREVIEW_MSG } from '@/lib/website/studio/messages';
import SiteRenderer from './SiteRenderer';

// The page inside the Studio's preview iframe (and the demo showcase pages).
//
// Embedded (?embed=1), it listens for the editor's messages and re-renders with the unsaved config
// on every change — no reload, no save. Messages are accepted only from the parent window on the
// same origin, and the config is normalized (colors, fonts, URLs sanitized) before rendering, the
// same as a stored config. Opened on its own it shows the saved draft or the demo with a bar on top.


const PAGES: SitePage[] = ['home', 'menu', 'about', 'contact'];
const isPage = (p: unknown): p is SitePage => typeof p === 'string' && (PAGES as string[]).includes(p);

export type PreviewBanner = { kind: 'draft' } | { kind: 'demo'; themeId: string };

export default function PreviewFrame({ initialConfig, data, mode, embedded, banner }: {
  initialConfig: SiteConfig; data: SiteData; mode: 'preview' | 'demo'; embedded: boolean; banner?: PreviewBanner;
}) {
  const [config, setConfig] = useState(initialConfig);
  const [page, setPage] = useState<SitePage>('home');
  const pendingScroll = useRef<string | null>(null);

  useEffect(() => {
    if (!embedded || window.parent === window) return;
    const origin = window.location.origin;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== window.parent) return;
      const m = e.data as { source?: string; type?: string; config?: unknown; page?: unknown; sectionId?: unknown };
      if (!m || m.source !== STUDIO_MSG) return;
      if (m.type === 'config' && m.config) setConfig(normalizeSiteConfig(m.config, data));
      if (m.type === 'page' && isPage(m.page)) setPage(m.page);
      if (m.type === 'scrollTo' && typeof m.sectionId === 'string') {
        pendingScroll.current = m.sectionId;
        setPage('home');
        // After the home page has rendered.
        window.setTimeout(() => {
          const id = pendingScroll.current;
          pendingScroll.current = null;
          if (id) document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ source: PREVIEW_MSG, type: 'ready' }, origin);
    return () => window.removeEventListener('message', onMessage);
  }, [embedded, data]);

  const onNavigate = (p: SitePage) => {
    setPage(p);
    if (embedded && window.parent !== window) window.parent.postMessage({ source: PREVIEW_MSG, type: 'page', page: p }, window.location.origin);
  };

  return (
    <>
      {!embedded && banner && <Bar banner={banner} />}
      <SiteRenderer mode={mode} config={config} data={data} page={page} onNavigate={onNavigate} />
    </>
  );
}

function Bar({ banner }: { banner: PreviewBanner }) {
  if (banner.kind === 'draft') {
    return (
      <div className="relative z-50 flex flex-wrap items-center justify-between gap-2 bg-gray-950 px-4 py-2 text-[13px] text-white">
        <span className="inline-flex items-center gap-2"><Eye className="h-4 w-4 text-amber-300" aria-hidden /> Draft preview. Visitors still see your published website.</span>
        <Link href="/website-studio" className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 font-medium hover:bg-white/20"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to Website Studio</Link>
      </div>
    );
  }
  const theme = getStudioTheme(banner.themeId);
  return (
    <div className="relative z-50 flex flex-wrap items-center justify-between gap-2 bg-gray-950 px-4 py-2 text-[13px] text-white">
      <span className="inline-flex items-center gap-2"><Sparkles className="h-4 w-4 text-amber-300" aria-hidden /> Demo of the <strong className="font-semibold">{theme.name}</strong> theme · sample restaurant, not a real business</span>
      <span className="flex flex-wrap items-center gap-1.5">
        <Link href="/website-themes" className="rounded-md px-2.5 py-1 font-medium text-white/80 hover:bg-white/10 hover:text-white">All themes</Link>
        <Link href={`/website-themes/${theme.id}/customize`} className="rounded-md bg-white/10 px-2.5 py-1 font-medium hover:bg-white/20">Try customizing</Link>
        <Link href="/auth/register" className="rounded-md bg-white px-2.5 py-1 font-semibold text-gray-900 hover:bg-gray-100">Get this for your cafe</Link>
      </span>
    </div>
  );
}
