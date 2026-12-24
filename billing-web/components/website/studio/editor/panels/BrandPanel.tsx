'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { SiteColors, SiteAppearance, FontScale, Radius, ButtonStyle, CardStyle } from '@/lib/website/studio/types';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { FONT_PRESETS, HEADING_FONTS, BODY_FONTS, type FontId } from '@/lib/website/studio/fonts';
import { contrastWarnings } from '@/lib/website/studio/tokens';
import { resetAppearance } from '@/lib/website/studio/defaults';
import { PanelSection, TextInput, ImageField, ColorField, Segmented, Notice } from '../controls';
import type { PanelProps } from '../shared';
import { cn } from '@/lib/ui/cn';

const COLOR_GROUPS: { title: string; keys: { key: keyof SiteColors; label: string }[] }[] = [
  { title: 'Brand', keys: [{ key: 'primary', label: 'Primary' }, { key: 'secondary', label: 'Secondary' }, { key: 'accent', label: 'Accent' }] },
  { title: 'Page', keys: [{ key: 'background', label: 'Background' }, { key: 'surface', label: 'Cards' }, { key: 'text', label: 'Text' }, { key: 'muted', label: 'Soft text' }] },
  { title: 'Buttons', keys: [{ key: 'buttonBg', label: 'Button' }, { key: 'buttonText', label: 'Button text' }] },
];

function FontPicker({ label, value, options, onChange }: { label: string; value: FontId; options: FontId[]; onChange: (f: FontId) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-gray-700">{label}</p>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-1.5">
        {options.map((id) => {
          const f = FONT_PRESETS[id];
          return (
            <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}
              className={cn('rounded-lg border px-2.5 py-2 text-left transition', value === id ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500' : 'border-gray-200 bg-white hover:border-gray-300')}>
              <span className="block truncate text-[17px] leading-6 text-gray-900" style={{ fontFamily: `var(${f.cssVar}), ${f.family}` }}>Aa Masala Chai</span>
              <span className="block text-[11px] text-gray-500">{f.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function BrandPanel({ config, update, data }: PanelProps) {
  const theme = getStudioTheme(config.theme);
  const a = config.appearance;
  const setA = (patch: Partial<SiteAppearance>) => update((c) => ({ ...c, appearance: { ...c.appearance, ...patch } }));
  const setColor = (key: keyof SiteColors, v: string) => update((c) => ({ ...c, appearance: { ...c.appearance, colors: { ...c.appearance.colors, [key]: v } } }));
  const warnings = contrastWarnings(config);

  return (
    <div>
      <PanelSection title="Name & logo" description="Shown in the header, footer and browser tab.">
        <TextInput label="Restaurant name" value={config.brand.siteName} maxLength={80} placeholder={data.name}
          onChange={(v) => update((c) => ({ ...c, brand: { ...c.brand, siteName: v } }))} />
        <TextInput label="Tagline" value={config.brand.tagline} maxLength={160} placeholder="Fresh coffee & all-day breakfast"
          onChange={(v) => update((c) => ({ ...c, brand: { ...c.brand, tagline: v } }))} />
        <ImageField label="Logo" aspect="square" value={config.brand.logoUrl} hint="PNG with a transparent background works best. Without a logo, your name is shown."
          onChange={(v) => update((c) => ({ ...c, brand: { ...c.brand, logoUrl: v } }))} />
        <ImageField label="Favicon (browser tab icon)" aspect="square" value={config.brand.faviconUrl} hint="A square image, at least 64 × 64 px."
          onChange={(v) => update((c) => ({ ...c, brand: { ...c.brand, faviconUrl: v } }))} />
      </PanelSection>

      <PanelSection title="Colours" description={`Start from a ${theme.name} palette, then fine-tune.`}
        action={<button type="button" onClick={() => update(resetAppearance)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Theme defaults</button>}>
        <div className="grid grid-cols-3 gap-2">
          {[{ name: 'Original', colors: theme.appearance.colors }, ...theme.palettes].slice(0, 6).map((p) => {
            const colors = { ...theme.appearance.colors, ...p.colors };
            const active = (Object.keys(colors) as (keyof SiteColors)[]).every((k) => colors[k].toUpperCase() === a.colors[k].toUpperCase());
            return (
              <button key={p.name} type="button" onClick={() => setA({ colors })} aria-pressed={active}
                className={cn('overflow-hidden rounded-lg border text-left transition', active ? 'border-primary-500 ring-1 ring-primary-500' : 'border-gray-200 hover:border-gray-300')}>
                <span className="flex h-8">
                  {[colors.background, colors.primary, colors.secondary, colors.text].map((col, i) => <span key={i} className="flex-1" style={{ background: col }} />)}
                </span>
                <span className="block truncate px-2 py-1 text-[11px] font-medium text-gray-700">{p.name}</span>
              </button>
            );
          })}
        </div>
        {COLOR_GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">{g.title}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {g.keys.map(({ key, label }) => <ColorField key={key} label={label} value={a.colors[key]} onChange={(v) => setColor(key, v)} />)}
            </div>
          </div>
        ))}
        {warnings.length > 0 && (
          <Notice tone="warning" icon={<AlertTriangle className="h-4 w-4" aria-hidden />}>
            <p className="font-medium">Some text may be hard to read</p>
            <ul className="mt-0.5 list-disc pl-4 text-xs">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </Notice>
        )}
      </PanelSection>

      <PanelSection title="Typography" description="Fonts are loaded only for the styles you pick.">
        <FontPicker label="Headings" value={a.headingFont} options={HEADING_FONTS} onChange={(f) => setA({ headingFont: f })} />
        <FontPicker label="Body text" value={a.bodyFont} options={BODY_FONTS} onChange={(f) => setA({ bodyFont: f })} />
        <Segmented<FontScale> label="Text size" value={a.fontScale} onChange={(v) => setA({ fontScale: v })}
          options={[{ value: 'sm', label: 'Compact' }, { value: 'md', label: 'Standard' }, { value: 'lg', label: 'Large' }]} />
      </PanelSection>

      <PanelSection title="Shapes & style">
        <Segmented<Radius> label="Corner rounding" value={a.radius} onChange={(v) => setA({ radius: v })}
          options={[{ value: 'none', label: 'Square' }, { value: 'sm', label: 'S' }, { value: 'md', label: 'M' }, { value: 'lg', label: 'L' }, { value: 'xl', label: 'XL' }]} />
        <Segmented<ButtonStyle> label="Buttons" value={a.buttonStyle} onChange={(v) => setA({ buttonStyle: v })}
          options={[{ value: 'solid', label: 'Solid' }, { value: 'outline', label: 'Outline' }, { value: 'pill', label: 'Pill' }, { value: 'sharp', label: 'Sharp' }]} />
        <Segmented<CardStyle> label="Cards" value={a.cardStyle} onChange={(v) => setA({ cardStyle: v })}
          options={[{ value: 'elevated', label: 'Shadow' }, { value: 'bordered', label: 'Border' }, { value: 'flat', label: 'Flat' }]} />
      </PanelSection>
    </div>
  );
}
