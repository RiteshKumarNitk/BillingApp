'use client';

import { RotateCcw, Eraser } from 'lucide-react';
import type { SiteSeo } from '@/lib/website/studio/types';
import { applyTheme, buildDefaultSiteConfig } from '@/lib/website/studio/defaults';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { PanelSection, TextInput, TextArea, Toggle, ImageField } from '../controls';
import type { PanelProps } from '../shared';

export default function SettingsPanel({ config, update, data, siteUrl, demo }: PanelProps & { siteUrl: string }) {
  const confirm = useConfirm();
  const seo = config.seo;
  const setSeo = (patch: Partial<SiteSeo>) => update((c) => ({ ...c, seo: { ...c.seo, ...patch } }));
  const theme = getStudioTheme(config.theme);
  const name = config.brand.siteName || data.name;
  const title = seo.metaTitle || name;
  const description = seo.metaDescription || config.brand.tagline || data.aboutText || `${name} — order online`;

  return (
    <div>
      <PanelSection title="Pages" description="Home and Menu are always on: they are how customers order.">
        <Toggle label="About page" checked={config.pages.about} onChange={(v) => update((c) => ({ ...c, pages: { ...c.pages, about: v } }))} />
        <Toggle label="Contact page" checked={config.pages.contact} onChange={(v) => update((c) => ({ ...c, pages: { ...c.pages, contact: v } }))} />
      </PanelSection>

      <PanelSection title="Website address">
        <p className="break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-800">{siteUrl}</p>
        {!demo && <p className="text-xs text-gray-500">The short name in the address is set by CafeOS support when your store is created. Contact us to change it.</p>}
      </PanelSection>

      <PanelSection title="Search engines & sharing" description="How your website appears on Google and when the link is shared on WhatsApp.">
        <TextInput label="Page title" value={seo.metaTitle} maxLength={120} placeholder={name} onChange={(v) => setSeo({ metaTitle: v })} />
        <TextArea label="Description" rows={3} value={seo.metaDescription} maxLength={320} placeholder="Freshly brewed coffee, all-day breakfast and desserts in Indiranagar, Bengaluru. Order online." onChange={(v) => setSeo({ metaDescription: v })} />
        <TextInput label="Keywords" value={seo.keywords} maxLength={300} placeholder="cafe, coffee, breakfast, Indiranagar" onChange={(v) => setSeo({ keywords: v })} />
        <ImageField label="Share image" value={seo.ogImageUrl} hint="Shown in link previews. Without one, your hero photo is used." onChange={(v) => setSeo({ ogImageUrl: v })} />
        <div className="rounded-lg border border-gray-200 bg-white p-3" aria-label="Search result preview">
          <p className="truncate text-[11px] text-emerald-700">{siteUrl}</p>
          <p className="truncate text-[15px] text-blue-800">{title}</p>
          <p className="line-clamp-2 text-xs text-gray-600">{description}</p>
        </div>
      </PanelSection>

      <PanelSection title="Start again" description="These only change your draft. Your live website stays as it is until you publish.">
        <button type="button" onClick={async () => {
          if (await confirm({ title: `Reset the ${theme.name} design?`, message: 'Colours, fonts, header, footer, menu layout and section order go back to the theme’s defaults. Your text, photos, offers and contact details are kept.', confirmLabel: 'Reset design' })) update((c) => applyTheme(c, c.theme));
        }} className="flex w-full items-start gap-2.5 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden />
          <span><span className="block text-[13px] font-medium text-gray-900">Reset theme design</span><span className="block text-xs text-gray-500">Keep your content, restore the theme’s look.</span></span>
        </button>
        <button type="button" onClick={async () => {
          if (await confirm({ title: 'Start from a blank template?', message: 'Every Website Studio setting in your draft is replaced with the theme’s starting template, including your texts, photos and offers. Your products are not affected.', confirmLabel: 'Start over', tone: 'danger' })) update((c) => buildDefaultSiteConfig(c.theme, data));
        }} className="flex w-full items-start gap-2.5 rounded-lg border border-red-200 p-3 text-left hover:bg-red-50">
          <Eraser className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden />
          <span><span className="block text-[13px] font-medium text-red-700">Start over</span><span className="block text-xs text-red-600/80">Replace the whole draft with the starting template.</span></span>
        </button>
      </PanelSection>
    </div>
  );
}
