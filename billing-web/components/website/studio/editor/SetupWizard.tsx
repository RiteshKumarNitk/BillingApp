'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ExternalLink, PartyPopper, Monitor, Smartphone, Tablet } from 'lucide-react';
import type { StudioThemeId, HeroSectionV2, AboutSectionV2, FeaturedSectionV2, DayKey } from '@/lib/website/studio/types';
import { STUDIO_THEMES, getStudioTheme, recommendThemes } from '@/lib/website/studio/themes';
import { applyTheme, DAYS, orderedCategories } from '@/lib/website/studio/defaults';
import { FONT_PRESETS, HEADING_FONTS } from '@/lib/website/studio/fonts';
import { publishProblems } from '@/lib/website/studio/checks';
import { Button } from '@/components/ui/Button';
import { TextInput, TextArea, ImageField, SelectField, Notice, type Option } from './controls';
import { ThemeCard, ThemePreviewDialog } from './ThemeGallery';
import { ProductPicker } from './panels/SectionsPanel';
import { updateSection, withData, type PanelProps } from './shared';
import type { StudioStatus, StudioActions } from './panels/StatusPanels';
import { cn } from '@/lib/ui/cn';

// Guided first-time setup. Each step edits the same draft as the full editor; "Next" saves the
// draft (with the step number) so an owner can stop and continue later from any device.

const STEPS = ['Restaurant', 'Theme', 'Brand', 'Content', 'Menu', 'Preview', 'Publish'] as const;

const STYLES: Option<string>[] = [
  { value: 'cafe', label: 'Cafe or coffee shop' }, { value: 'bakery', label: 'Bakery or desserts' }, { value: 'restaurant', label: 'Restaurant' },
  { value: 'fine-dining', label: 'Fine dining or hotel' }, { value: 'fast-food', label: 'Fast food or cloud kitchen' }, { value: 'healthy', label: 'Healthy food or juice bar' },
  { value: 'indian', label: 'Indian or family restaurant' },
];

export default function SetupWizard({ config, update, data, selectable, status, actions, onSaveStep, onExit, published }: PanelProps & {
  selectable: StudioThemeId[];
  status: StudioStatus;
  actions: StudioActions;
  onSaveStep: (step: number) => Promise<boolean>;
  onExit: () => void;
  published: boolean;
}) {
  const [step, setStep] = useState(() => { const s = config.meta?.setupStep ?? 0; return s >= STEPS.length ? 0 : Math.max(s, 0); });
  const [preview, setPreview] = useState<StudioThemeId | null>(null);
  const [saving, setSaving] = useState(false);
  const style = config.meta?.businessStyle ?? 'cafe';
  const recommended = recommendThemes(style);
  const hero = config.sections.find((s) => s.type === 'hero') as HeroSectionV2 | undefined;
  const about = config.sections.find((s) => s.type === 'about') as AboutSectionV2 | undefined;
  const featured = config.sections.find((s) => s.type === 'featured') as FeaturedSectionV2 | undefined;
  const problems = publishProblems(config, data.products.length);
  const theme = getStudioTheme(config.theme);

  const go = async (next: number) => {
    setSaving(true);
    // The parent records the step in the draft and saves its latest config.
    const ok = await onSaveStep(next);
    setSaving(false);
    if (ok) setStep(next);
  };

  const setHero = (patch: Partial<HeroSectionV2['data']>) => hero && update((c) => updateSection(c, hero.id, (s) => withData(s as HeroSectionV2, patch)));
  const firstHours = config.contact.hours.monday;
  const setAllHours = (open: string, close: string) => update((c) => ({ ...c, contact: { ...c.contact, hours: Object.fromEntries(DAYS.map((d) => [d, { closed: c.contact.hours[d]?.closed ?? false, open, close }])) as Record<DayKey, { closed: boolean; open: string; close: string }> } }));

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-gray-100 px-5 pb-4 pt-5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-700">Guided setup · step {step + 1} of {STEPS.length}</p>
          <button type="button" onClick={onExit} className="text-xs font-medium text-gray-500 hover:text-gray-900">Open full editor</button>
        </div>
        <ol className="mt-3 flex gap-1" aria-label="Setup progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex-1">
              <button type="button" disabled={i > step} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined} title={label}
                className={cn('block h-1.5 w-full rounded-full transition', i < step ? 'bg-primary-600' : i === step ? 'bg-primary-400' : 'bg-gray-200')}>
                <span className="sr-only">{label}{i < step ? ' (done)' : ''}</span>
              </button>
            </li>
          ))}
        </ol>
        <h2 className="mt-4 text-lg font-semibold text-gray-900">
          {['Tell us about your restaurant', 'Choose a theme', 'Make it yours', 'Add your story', 'Your menu', 'Check every screen', 'Go live'][step]}
        </h2>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {step === 0 && (
          <>
            <p className="text-[13px] text-gray-600">We filled in what we already know from your account. Check it and change anything you like.</p>
            <TextInput label="Restaurant name" value={config.brand.siteName} maxLength={80} placeholder={data.name} onChange={(v) => update((c) => ({ ...c, brand: { ...c.brand, siteName: v } }))} />
            <SelectField label="What kind of place is it?" value={style} options={STYLES} hint="We use this to suggest themes."
              onChange={(v) => update((c) => ({ ...c, meta: { ...c.meta, businessStyle: v } }))} />
            <div className="grid grid-cols-2 gap-2.5">
              <TextInput label="Phone" type="tel" value={config.contact.phone} maxLength={40} onChange={(v) => update((c) => ({ ...c, contact: { ...c.contact, phone: v } }))} />
              <TextInput label="Email" type="email" value={config.contact.email} maxLength={200} onChange={(v) => update((c) => ({ ...c, contact: { ...c.contact, email: v.trim() } }))} />
            </div>
            <TextArea label="Address" rows={2} value={config.contact.address} maxLength={400} onChange={(v) => update((c) => ({ ...c, contact: { ...c.contact, address: v } }))} />
          </>
        )}

        {step === 1 && (
          <>
            <p className="text-[13px] text-gray-600">Suggested for you first. Open a full preview to see a complete demo restaurant in that style; you can switch themes any time later.</p>
            <div className="grid gap-4">
              {[...STUDIO_THEMES].sort((a, b) => Number(recommended.includes(b.id)) - Number(recommended.includes(a.id))).map((t) => (
                <ThemeCard key={t.id} theme={t} compact recommended={recommended.includes(t.id)} status={config.theme === t.id ? 'draft' : undefined}
                  lockedReason={selectable.includes(t.id) ? undefined : 'Not on your plan'} onPreview={() => setPreview(t.id)}
                  onApply={() => update((c) => applyTheme(c, t.id))} applyLabel="Choose" />
              ))}
            </div>
            {preview && <ThemePreviewDialog themeId={preview} onClose={() => setPreview(null)} lockedReason={selectable.includes(preview) ? undefined : 'Not on your plan'}
              onApply={config.theme === preview ? undefined : () => { update((c) => applyTheme(c, preview)); setPreview(null); }} applyLabel={`Choose ${getStudioTheme(preview).name}`} />}
          </>
        )}

        {step === 2 && (
          <>
            <ImageField label="Logo" aspect="square" value={config.brand.logoUrl} hint="Optional. Without a logo your name is shown in the theme's font." onChange={(v) => update((c) => ({ ...c, brand: { ...c.brand, logoUrl: v } }))} />
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-gray-700">Colours</p>
              <div className="grid grid-cols-2 gap-2">
                {[{ name: `${theme.name} original`, colors: theme.appearance.colors }, ...theme.palettes].map((p) => {
                  const colors = { ...theme.appearance.colors, ...p.colors };
                  const on = colors.primary === config.appearance.colors.primary && colors.background === config.appearance.colors.background;
                  return (
                    <button key={p.name} type="button" aria-pressed={on} onClick={() => update((c) => ({ ...c, appearance: { ...c.appearance, colors } }))}
                      className={cn('overflow-hidden rounded-lg border text-left', on ? 'border-primary-500 ring-1 ring-primary-500' : 'border-gray-200 hover:border-gray-300')}>
                      <span className="flex h-9">{[colors.background, colors.primary, colors.secondary, colors.text].map((col, i) => <span key={i} className="flex-1" style={{ background: col }} />)}</span>
                      <span className="block truncate px-2 py-1 text-[11px] font-medium text-gray-700">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <SelectField label="Heading font" value={config.appearance.headingFont} options={HEADING_FONTS.map((f) => ({ value: f, label: FONT_PRESETS[f].label }))}
              onChange={(v) => update((c) => ({ ...c, appearance: { ...c.appearance, headingFont: v } }))} />
            <p className="text-xs text-gray-500">Every colour, font and shape can be fine-tuned later in Brand identity.</p>
          </>
        )}

        {step === 3 && hero && (
          <>
            <TextInput label="Headline" value={hero.data.heading} maxLength={120} placeholder={`Welcome to ${config.brand.siteName || data.name}`} onChange={(v) => setHero({ heading: v })} />
            <TextArea label="A line under the headline" rows={2} value={hero.data.subheading} maxLength={300} onChange={(v) => setHero({ subheading: v })} />
            <ImageField label="Banner photo" value={hero.data.imageUrl} hint="A wide photo of your food or your place. Until you add one, the theme's sample photo is used." onChange={(v) => setHero({ imageUrl: v })} />
            {about && <TextArea label="About your restaurant" rows={4} value={about.data.body} maxLength={3000} placeholder="How it started, what you cook, what makes it special…"
              onChange={(v) => update((c) => updateSection(c, about.id, (s) => withData(s as AboutSectionV2, { body: v })))} />}
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-gray-700">Opening hours <span className="font-normal text-gray-400">(same every day; adjust single days later)</span></p>
              <div className="flex items-center gap-2">
                <input type="time" aria-label="Opening time" value={firstHours?.open ?? ''} onChange={(e) => setAllHours(e.target.value, firstHours?.close ?? '22:00')} className="h-9 flex-1 rounded-lg border border-gray-300 px-2 text-sm" />
                <span className="text-xs text-gray-400">to</span>
                <input type="time" aria-label="Closing time" value={firstHours?.close ?? ''} onChange={(e) => setAllHours(firstHours?.open ?? '09:00', e.target.value)} className="h-9 flex-1 rounded-lg border border-gray-300 px-2 text-sm" />
              </div>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-gray-50 py-3"><p className="text-xl font-semibold tabular-nums">{data.products.length}</p><p className="text-[11px] text-gray-500">items available online</p></div>
              <div className="rounded-lg bg-gray-50 py-3"><p className="text-xl font-semibold tabular-nums">{orderedCategories(data.products, config.menu.categoryOrder).length}</p><p className="text-[11px] text-gray-500">categories</p></div>
            </div>
            {data.products.length === 0
              ? <Notice tone="warning">Your menu is empty. Add products on the <a href="/products" target="_blank" rel="noopener noreferrer" className="font-medium underline">Products page</a> (it opens in a new tab), then come back. They appear here straight away after a refresh.</Notice>
              : <p className="text-[13px] text-gray-600">Your website uses your real menu: prices, photos and stock always match your POS. Pick a few dishes to feature on the homepage.</p>}
            {featured && <ProductPicker data={data} selected={featured.data.productIds} onChange={(ids) => update((c) => updateSection(c, featured.id, (s) => withData(s as FeaturedSectionV2, { productIds: ids })))} />}
          </>
        )}

        {step === 5 && (
          <>
            <p className="text-[13px] text-gray-600">The preview shows your website exactly as visitors will see it. Try it at each size and click through the pages and the cart. Checkout in the preview is a test: no order is placed.</p>
            <ul className="space-y-2 text-[13px] text-gray-700">
              <li className="flex items-center gap-2"><Monitor className="h-4 w-4 text-gray-400" aria-hidden /> Desktop: the full layout</li>
              <li className="flex items-center gap-2"><Tablet className="h-4 w-4 text-gray-400" aria-hidden /> Tablet: menus and cards reflow</li>
              <li className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-gray-400" aria-hidden /> Mobile: how most customers will see it</li>
            </ul>
            <p className="text-xs text-gray-500">Use the device buttons and page switcher above the preview.</p>
          </>
        )}

        {step === 6 && (
          published ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <PartyPopper className="mx-auto h-8 w-8 text-emerald-600" aria-hidden />
              <p className="mt-2 text-base font-semibold text-emerald-900">Your website is live</p>
              <p className="mt-1 break-all font-mono text-xs text-emerald-800">{status.siteUrl}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <a href={status.siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800">Open live website <ExternalLink className="h-4 w-4" aria-hidden /></a>
                <button type="button" onClick={onExit} className="inline-flex h-9 items-center rounded-lg border border-emerald-300 bg-white px-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100">Keep customizing</button>
              </div>
            </div>
          ) : (
            <>
              {problems.length > 0
                ? <Notice tone="danger"><p className="font-medium">A few things are missing</p><ul className="mt-0.5 list-disc pl-4 text-xs">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>
                : <Notice tone="success" icon={<Check className="h-4 w-4" aria-hidden />}>Everything needed is in place. Publishing puts your website online at the address below.</Notice>}
              <p className="break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-800">{status.siteUrl}</p>
              <Button className="w-full" loading={status.busy === 'publish'} disabled={problems.length > 0 || !!status.busy} onClick={actions.publish}>Publish my website</Button>
            </>
          )
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-gray-100 px-5 py-3">
        <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" aria-hidden />} disabled={step === 0 || saving} onClick={() => setStep(step - 1)}>Back</Button>
        {step < STEPS.length - 1 && (
          <Button size="sm" loading={saving} onClick={() => void go(step + 1)}>Save &amp; continue <ArrowRight className="h-4 w-4" aria-hidden /></Button>
        )}
      </div>
    </div>
  );
}
