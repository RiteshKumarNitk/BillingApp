'use client';

import { useMemo, useState } from 'react';
import { ChevronRight, Eye, EyeOff, Plus, RotateCcw, Trash2, Search, Star, PanelTop, PanelBottom, Lock } from 'lucide-react';
import type {
  SiteSection, SiteSectionType, HeroSectionV2, FeaturedSectionV2, PopularSectionV2, GallerySectionV2, AboutSectionV2,
  CtaTarget, HeroLayout, SectionBackground, SectionSpacing, SiteHeaderConfig, SiteFooterConfig, HeaderLayout, FooterLayout,
} from '@/lib/website/studio/types';
import { SECTION_TYPES } from '@/lib/website/studio/types';
import { defaultSection, resetSection } from '@/lib/website/studio/defaults';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { PanelSection, TextInput, TextArea, Toggle, Segmented, SelectField, ImageField, MoveButtons, move, Notice, type Option } from '../controls';
import { updateSection, withData, SECTION_LABELS, type PanelProps } from '../shared';
import type { StudioTab } from '../tabs';
import { cn } from '@/lib/ui/cn';

const CTA_OPTIONS: Option<CtaTarget>[] = [
  { value: 'menu', label: 'Open the menu' }, { value: 'about', label: 'About page' }, { value: 'contact', label: 'Contact page' },
  { value: 'call', label: 'Call the restaurant' }, { value: 'whatsapp', label: 'WhatsApp chat' }, { value: 'directions', label: 'Get directions' },
];
const HERO_LAYOUTS: Option<HeroLayout>[] = [
  { value: 'cinematic', label: 'Cinematic: full-screen photo' }, { value: 'split', label: 'Split: text beside a photo' },
  { value: 'promo', label: 'Promo: bold colour block' }, { value: 'fresh', label: 'Fresh: airy with category chips' },
  { value: 'banner', label: 'Banner: framed panel over a photo' }, { value: 'editorial', label: 'Editorial: big headline, wide photo' },
];
const BACKGROUNDS: Option<SectionBackground>[] = [{ value: 'default', label: 'Plain' }, { value: 'alt', label: 'Tinted' }, { value: 'primary', label: 'Brand' }, { value: 'dark', label: 'Dark' }];
const SPACINGS: Option<SectionSpacing>[] = [{ value: 'compact', label: 'Compact' }, { value: 'normal', label: 'Normal' }, { value: 'spacious', label: 'Spacious' }];
const HEADER_LAYOUTS: Option<HeaderLayout>[] = [
  { value: 'classic', label: 'Classic: logo left, menu right' }, { value: 'centered', label: 'Centered logo, split menu' },
  { value: 'bar', label: 'Bold colour bar' }, { value: 'airy', label: 'Airy and spacious' },
  { value: 'stacked', label: 'Stacked: info row, logo, menu' }, { value: 'editorial', label: 'Editorial: thin and minimal' },
];
const FOOTER_LAYOUTS: Option<FooterLayout>[] = [
  { value: 'columns', label: 'Columns' }, { value: 'centered', label: 'Centered' }, { value: 'bold', label: 'Bold call to action' },
  { value: 'minimal', label: 'Minimal single row' }, { value: 'editorial', label: 'Editorial with large name' },
];

/** Sections that must not be hidden or removed: the hero is the top of the site. */
const LOCKED: SiteSectionType[] = ['hero'];
/** Content edited elsewhere — the section only decides placement and look. */
const EDITED_IN: Partial<Record<SiteSectionType, { tab: StudioTab; label: string }>> = {
  offers: { tab: 'offers', label: 'Edit the offers in Offers & promotions' },
  hours: { tab: 'content', label: 'Set your timings in Website content' },
  location: { tab: 'content', label: 'Set your address and map link in Website content' },
  social: { tab: 'content', label: 'Add your social links in Website content' },
  contact: { tab: 'content', label: 'Set your phone and email in Website content' },
  categories: { tab: 'menu', label: 'Change the category order in Menu & categories' },
  menu: { tab: 'menu', label: 'Change how items look in Menu & categories' },
};

export default function SectionsPanel(props: PanelProps & { goTo: (tab: StudioTab) => void; focusSection: (id: string) => void }) {
  const { config, update, data, goTo, focusSection } = props;
  const [open, setOpen] = useState<string | null>(null);
  const theme = getStudioTheme(config.theme);
  const missing = SECTION_TYPES.filter((t) => !config.sections.some((s) => s.type === t));

  const toggle = (id: string) => {
    setOpen((o) => (o === id ? null : id));
    if (id !== 'header' && id !== 'footer' && open !== id) focusSection(id);
  };
  const setSection = (id: string, fn: (s: SiteSection) => SiteSection) => update((c) => updateSection(c, id, fn));

  return (
    <div>
      <PanelSection title="Homepage layout" description="Show, hide and reorder the parts of your homepage. Your menu page and online ordering are always available.">
        <ul className="space-y-1.5">
          <RowShell icon={<PanelTop className="h-4 w-4" aria-hidden />} label="Header" sub={HEADER_LAYOUTS.find((o) => o.value === config.header.layout)?.label ?? ''} open={open === 'header'} onToggle={() => toggle('header')}>
            <HeaderEditor value={config.header} onChange={(h) => update((c) => ({ ...c, header: h }))} />
          </RowShell>

          {config.sections.map((s, i) => {
            const meta = SECTION_LABELS[s.type];
            const locked = LOCKED.includes(s.type);
            return (
              <li key={s.id} className={cn('rounded-xl border bg-white transition', open === s.id ? 'border-gray-300 shadow-sm' : 'border-gray-200', !s.visible && 'bg-gray-50')}>
                <div className="flex items-center gap-1.5 py-1.5 pl-1 pr-2">
                  <MoveButtons index={i} count={config.sections.length} label={meta.label} onMove={(from, to) => update((c) => ({ ...c, sections: move(c.sections, from, to) }))} />
                  <button type="button" onClick={() => toggle(s.id)} aria-expanded={open === s.id} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left">
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-[13px] font-medium', s.visible ? 'text-gray-900' : 'text-gray-500')}>{meta.label}</span>
                      <span className="block truncate text-[11px] text-gray-500">{s.type === 'hero' ? s.data.heading || 'No headline yet' : s.title || meta.hint}</span>
                    </span>
                    <ChevronRight className={cn('h-4 w-4 shrink-0 text-gray-400 transition', open === s.id && 'rotate-90')} aria-hidden />
                  </button>
                  {locked ? (
                    <span className="flex h-8 w-8 items-center justify-center text-gray-300" title="The hero banner is always shown"><Lock className="h-3.5 w-3.5" aria-label="Always shown" /></span>
                  ) : (
                    <button type="button" onClick={() => setSection(s.id, (x) => ({ ...x, visible: !x.visible }))} aria-pressed={s.visible}
                      aria-label={s.visible ? `Hide ${meta.label}` : `Show ${meta.label}`} title={s.visible ? 'Shown — click to hide' : 'Hidden — click to show'}
                      className={cn('flex h-8 w-8 items-center justify-center rounded-md transition', s.visible ? 'text-gray-700 hover:bg-gray-100' : 'text-gray-400 hover:bg-gray-200')}>
                      {s.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                {open === s.id && (
                  <div className="space-y-4 border-t border-gray-100 px-4 py-4">
                    <SectionEditor section={s} {...props} onChange={(fn) => setSection(s.id, fn)} />
                    {EDITED_IN[s.type] && (
                      <button type="button" onClick={() => goTo(EDITED_IN[s.type]!.tab)} className="text-xs font-medium text-primary-700 hover:underline">{EDITED_IN[s.type]!.label} →</button>
                    )}
                    <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                      <button type="button" onClick={() => update((c) => resetSection(c, s.id, data))} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset section</button>
                      {!locked && (
                        <button type="button" onClick={() => { update((c) => ({ ...c, sections: c.sections.filter((x) => x.id !== s.id) })); setOpen(null); }}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove</button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}

          <RowShell icon={<PanelBottom className="h-4 w-4" aria-hidden />} label="Footer" sub={FOOTER_LAYOUTS.find((o) => o.value === config.footer.layout)?.label ?? ''} open={open === 'footer'} onToggle={() => toggle('footer')}>
            <FooterEditor value={config.footer} onChange={(f) => update((c) => ({ ...c, footer: f }))} />
          </RowShell>
        </ul>

        {missing.length > 0 && (
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-gray-500">Add a section</p>
            <div className="flex flex-wrap gap-1.5">
              {missing.map((t) => (
                <button key={t} type="button" onClick={() => {
                  const s = { ...defaultSection(t, theme, { name: config.brand.siteName || data.name, aboutText: data.aboutText }), visible: true };
                  update((c) => ({ ...c, sections: [...c.sections, s] }));
                  setOpen(s.id);
                  focusSection(s.id);
                }} className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-gray-400 hover:bg-gray-50">
                  <Plus className="h-3.5 w-3.5" aria-hidden /> {SECTION_LABELS[t].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </PanelSection>
    </div>
  );
}

function RowShell({ icon, label, sub, open, onToggle, children }: { icon: React.ReactNode; label: string; sub: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <li className={cn('rounded-xl border bg-white', open ? 'border-gray-300 shadow-sm' : 'border-dashed border-gray-300')}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
        <span className="text-gray-500">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium text-gray-900">{label}</span>
          <span className="block truncate text-[11px] text-gray-500">{sub}</span>
        </span>
        <ChevronRight className={cn('h-4 w-4 text-gray-400 transition', open && 'rotate-90')} aria-hidden />
      </button>
      {open && <div className="space-y-4 border-t border-gray-100 px-4 py-4">{children}</div>}
    </li>
  );
}

function HeaderEditor({ value: h, onChange }: { value: SiteHeaderConfig; onChange: (h: SiteHeaderConfig) => void }) {
  const set = (patch: Partial<SiteHeaderConfig>) => onChange({ ...h, ...patch });
  return (
    <>
      <SelectField<HeaderLayout> label="Layout" value={h.layout} options={HEADER_LAYOUTS} onChange={(v) => set({ layout: v })} />
      <Segmented<SiteHeaderConfig['background']> label="Background" value={h.background} onChange={(v) => set({ background: v })}
        hint={h.background === 'transparent' ? 'See-through over a full-screen hero photo, solid once visitors scroll.' : undefined}
        options={[{ value: 'solid', label: 'Page colour' }, { value: 'primary', label: 'Brand colour' }, { value: 'transparent', label: 'Over photo' }]} />
      <Toggle label="Show restaurant name" description="Next to the logo (always shown when there is no logo)." checked={h.showName} onChange={(v) => set({ showName: v })} />
      <Toggle label="Show navigation links" description="Home, Menu, About and Contact. Without them an Order button is always shown." checked={h.showNav} onChange={(v) => set({ showNav: v })} />
      <Toggle label="Show call button" checked={h.showContactButton} onChange={(v) => set({ showContactButton: v })} />
      <Toggle label="Show order button" checked={h.showOrderButton} onChange={(v) => set({ showOrderButton: v })} />
      {h.showOrderButton && <TextInput label="Order button text" value={h.orderButtonText} maxLength={30} placeholder="Order now" onChange={(v) => set({ orderButtonText: v })} />}
      <Toggle label="Keep header visible while scrolling" checked={h.sticky} onChange={(v) => set({ sticky: v })} />
      <TextInput label="Announcement bar" value={h.announcement} maxLength={140} placeholder="Free delivery above ₹499 · Open till 11 pm" hint="A thin strip above the header. Leave empty to hide it."
        onChange={(v) => set({ announcement: v })} />
    </>
  );
}

function FooterEditor({ value: f, onChange }: { value: SiteFooterConfig; onChange: (f: SiteFooterConfig) => void }) {
  const set = (patch: Partial<SiteFooterConfig>) => onChange({ ...f, ...patch });
  return (
    <>
      <SelectField<FooterLayout> label="Layout" value={f.layout} options={FOOTER_LAYOUTS} onChange={(v) => set({ layout: v })} />
      <Segmented<SiteFooterConfig['background']> label="Background" value={f.background} onChange={(v) => set({ background: v })}
        options={[{ value: 'dark', label: 'Dark' }, { value: 'primary', label: 'Brand colour' }, { value: 'surface', label: 'Light' }]} />
      <div className="grid gap-3">
        <Toggle label="Logo" checked={f.showLogo} onChange={(v) => set({ showLogo: v })} />
        <Toggle label="Address" checked={f.showAddress} onChange={(v) => set({ showAddress: v })} />
        <Toggle label="Phone" checked={f.showPhone} onChange={(v) => set({ showPhone: v })} />
        <Toggle label="Email" checked={f.showEmail} onChange={(v) => set({ showEmail: v })} />
        <Toggle label="Opening hours" checked={f.showHours} onChange={(v) => set({ showHours: v })} />
        <Toggle label="Social links" checked={f.showSocial} onChange={(v) => set({ showSocial: v })} />
        <Toggle label="Google Maps link" checked={f.showMapLink} onChange={(v) => set({ showMapLink: v })} />
      </div>
      <TextInput label="Copyright text" value={f.copyright} maxLength={200} placeholder="© Your restaurant. All rights reserved." hint="Leave empty for the standard line with your name and the year."
        onChange={(v) => set({ copyright: v })} />
    </>
  );
}

function SectionEditor({ section: s, onChange, data, config }: PanelProps & { section: SiteSection; onChange: (fn: (s: SiteSection) => SiteSection) => void }) {
  const common = (
    <>
      {s.type !== 'hero' && (
        <>
          <TextInput label="Section title" value={s.title} maxLength={120} onChange={(v) => onChange((x) => ({ ...x, title: v }))} />
          <TextInput label="Subtitle" value={s.subtitle} maxLength={240} onChange={(v) => onChange((x) => ({ ...x, subtitle: v }))} />
        </>
      )}
      <div className="grid gap-3">
        {s.type !== 'hero' && <Segmented label="Background" value={s.background} options={BACKGROUNDS} onChange={(v) => onChange((x) => ({ ...x, background: v }))} />}
        <Segmented label="Spacing" value={s.spacing} options={SPACINGS} onChange={(v) => onChange((x) => ({ ...x, spacing: v }))} />
      </div>
    </>
  );

  switch (s.type) {
    case 'hero': {
      const d = s.data;
      const set = (patch: Partial<HeroSectionV2['data']>) => onChange((x) => withData(x as HeroSectionV2, patch));
      return (
        <>
          <SelectField<HeroLayout> label="Layout" value={d.layout} options={HERO_LAYOUTS} onChange={(v) => set({ layout: v })} />
          <TextInput label="Headline" value={d.heading} maxLength={120} onChange={(v) => set({ heading: v })} />
          <TextArea label="Subheading" rows={2} value={d.subheading} maxLength={300} onChange={(v) => set({ subheading: v })} />
          <div className="grid grid-cols-2 gap-2.5">
            <TextInput label="Main button" value={d.ctaText} maxLength={40} placeholder="Order now" onChange={(v) => set({ ctaText: v })} />
            <SelectField<CtaTarget> label="Goes to" value={d.ctaTarget} options={CTA_OPTIONS} onChange={(v) => set({ ctaTarget: v })} />
            <TextInput label="Second button" value={d.secondaryText} maxLength={40} placeholder="Optional" onChange={(v) => set({ secondaryText: v })} />
            <SelectField<CtaTarget> label="Goes to" value={d.secondaryTarget} options={CTA_OPTIONS} onChange={(v) => set({ secondaryTarget: v })} />
          </div>
          {(d.ctaTarget === 'call' || d.ctaTarget === 'whatsapp' || d.secondaryTarget === 'call' || d.secondaryTarget === 'whatsapp') && !config.contact.phone && !config.contact.whatsapp && (
            <Notice tone="warning">Add a phone or WhatsApp number in Website content, or this button won&apos;t work.</Notice>
          )}
          <ImageField label="Banner photo" value={d.imageUrl} hint="Wide photo, at least 1600 px across." onChange={(v) => set({ imageUrl: v })} />
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-gray-700">Slideshow photos <span className="font-normal text-gray-400">(optional, up to 4)</span></p>
            <div className="space-y-2">
              {d.slides.map((url, i) => (
                <ImageField key={i} label={`Slide ${i + 2}`} value={url} onChange={(v) => set({ slides: v ? d.slides.map((x, j) => (j === i ? v : x)) : d.slides.filter((_, j) => j !== i) })} />
              ))}
              {d.slides.length < 4 && (
                <ImageField key={`new-${d.slides.length}`} label={d.slides.length ? 'Add another slide' : 'Add a slide'} value="" allowEmpty={false} onChange={(v) => v && set({ slides: [...d.slides, v] })} />
              )}
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor={`overlay-${s.id}`} className="text-[13px] font-medium text-gray-700">Photo darkening</label>
              <span className="text-xs tabular-nums text-gray-500">{d.overlay}%</span>
            </div>
            <input id={`overlay-${s.id}`} type="range" min={0} max={90} step={5} value={d.overlay} onChange={(e) => set({ overlay: Number(e.target.value) })} className="w-full accent-primary-600" />
            <p className="mt-1 text-xs text-gray-500">Darker keeps white text readable on busy photos.</p>
          </div>
          <Segmented label="Text alignment" value={d.align} onChange={(v) => set({ align: v })} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }]} />
          <Segmented label="Height" value={d.height} onChange={(v) => set({ height: v })} options={[{ value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }, { value: 'full', label: 'Full screen' }]} />
          {common}
        </>
      );
    }
    case 'featured':
    case 'popular': {
      const sec = s as FeaturedSectionV2 | PopularSectionV2;
      return (
        <>
          {common}
          <Segmented label="How many to show" value={String(sec.data.limit) as '4' | '6' | '8' | '12'} onChange={(v) => onChange((x) => withData(x as FeaturedSectionV2, { limit: Number(v) }))}
            options={[{ value: '4', label: '4' }, { value: '6', label: '6' }, { value: '8', label: '8' }, { value: '12', label: '12' }]} />
          <ProductPicker data={data} selected={sec.data.productIds} onChange={(ids) => onChange((x) => withData(x as FeaturedSectionV2, { productIds: ids }))} />
        </>
      );
    }
    case 'categories':
      return (
        <>
          {common}
          <Segmented label="Style" value={s.data.style} onChange={(v) => onChange((x) => ({ ...x, data: { style: v } } as SiteSection))}
            options={[{ value: 'tiles', label: 'Photo tiles' }, { value: 'chips', label: 'Simple chips' }]} />
        </>
      );
    case 'menu':
      return (
        <>
          {common}
          <Segmented label="Items per category" value={String(s.data.limitPerCategory) as '2' | '3' | '4' | '6'} onChange={(v) => onChange((x) => ({ ...x, data: { limitPerCategory: Number(v) } } as SiteSection))}
            options={[{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }, { value: '6', label: '6' }]} />
        </>
      );
    case 'about': {
      const set = (patch: Partial<AboutSectionV2['data']>) => onChange((x) => withData(x as AboutSectionV2, patch));
      return (
        <>
          {common}
          <TextArea label="Your story" rows={6} value={s.data.body} maxLength={3000} placeholder={data.aboutText || 'How the restaurant started, what you cook, what makes it special…'} onChange={(v) => set({ body: v })} />
          <ImageField label="Photo" value={s.data.imageUrl} onChange={(v) => set({ imageUrl: v })} />
          <Segmented label="Layout" value={s.data.layout} onChange={(v) => set({ layout: v })}
            options={[{ value: 'image-left', label: 'Photo left' }, { value: 'image-right', label: 'Photo right' }, { value: 'centered', label: 'Centered' }]} />
        </>
      );
    }
    case 'gallery':
      return <GalleryEditor section={s} onChange={onChange} common={common} />;
    case 'contact':
      return (
        <>
          {common}
          <Toggle label="Show a message form" description="Messages arrive in your Leads / enquiries list." checked={s.data.showForm} onChange={(v) => onChange((x) => ({ ...x, data: { showForm: v } } as SiteSection))} />
        </>
      );
    default:
      return common;
  }
}

function GalleryEditor({ section: s, onChange, common }: { section: GallerySectionV2; onChange: (fn: (s: SiteSection) => SiteSection) => void; common: React.ReactNode }) {
  const set = (patch: Partial<GallerySectionV2['data']>) => onChange((x) => withData(x as GallerySectionV2, patch));
  const images = s.data.images;
  return (
    <>
      {common}
      <Segmented label="Layout" value={s.data.layout} onChange={(v) => set({ layout: v })}
        options={[{ value: 'grid', label: 'Grid' }, { value: 'masonry', label: 'Mosaic' }, { value: 'strip', label: 'Scrolling strip' }]} />
      <div className="space-y-3">
        {images.map((img, i) => (
          <div key={`${i}-${img.url}`} className="flex gap-2 rounded-lg border border-gray-200 p-2">
            <MoveButtons index={i} count={images.length} label={`photo ${i + 1}`} onMove={(a, b) => set({ images: move(images, a, b) })} />
            <div className="min-w-0 flex-1 space-y-2">
              <ImageField label={`Photo ${i + 1}`} value={img.url} allowEmpty={false} onChange={(v) => set({ images: images.map((x, j) => (j === i ? { ...x, url: v } : x)) })} />
              <input value={img.caption} maxLength={120} placeholder="Caption (optional)" aria-label={`Caption for photo ${i + 1}`}
                onChange={(e) => set({ images: images.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) })}
                className="block w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20" />
            </div>
            <button type="button" onClick={() => set({ images: images.filter((_, j) => j !== i) })} aria-label={`Remove photo ${i + 1}`} className="self-start rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {images.length < 12 && (
          <ImageField key={`add-${images.length}`} label={images.length ? 'Add another photo' : 'Add a photo'} value="" allowEmpty={false} onChange={(v) => v && set({ images: [...images, { url: v, caption: '' }] })} />
        )}
      </div>
    </>
  );
}

export function ProductPicker({ data, selected, onChange }: { data: PanelProps['data']; selected: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState('');
  const products = data.products;
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = needle ? products.filter((p) => p.name.toLowerCase().includes(needle) || (p.category ?? '').toLowerCase().includes(needle)) : products;
    return [...filtered].sort((a, b) => Number(selected.includes(b.id)) - Number(selected.includes(a.id)));
  }, [products, q, selected]);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : selected.length >= 24 ? selected : [...selected, id]);

  if (products.length === 0) {
    return <Notice tone="info">Your menu has no available products yet. Add them on the Products page; they appear here automatically.</Notice>;
  }
  return (
    <div>
      <p className="mb-1 text-[13px] font-medium text-gray-700">Choose dishes <span className="font-normal text-gray-400">({selected.length} picked)</span></p>
      <p className="mb-2 text-xs text-gray-500">If you pick none, items marked <Star className="inline h-3 w-3 align-[-1px]" aria-hidden /> featured on the Products page are shown.</p>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your menu" aria-label="Search products"
          className="block w-full rounded-lg border border-gray-300 py-1.5 pl-8 pr-2 text-xs outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20" />
      </div>
      <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
        {list.map((p) => {
          const on = selected.includes(p.id);
          return (
            <li key={p.id}>
              <label className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg border px-2 py-1.5', on ? 'border-primary-300 bg-primary-50' : 'border-transparent hover:bg-gray-50')}>
                <input type="checkbox" checked={on} onChange={() => toggle(p.id)} className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
                {p.imageUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={p.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                  : <span className="h-8 w-8 shrink-0 rounded bg-gray-100" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-gray-900">{p.name} {p.isFeatured && <Star className="inline h-3 w-3 fill-amber-400 text-amber-400" aria-label="featured" />}</span>
                  <span className="block truncate text-[11px] text-gray-500">{p.category || 'Uncategorised'} · ₹{p.salePrice}</span>
                </span>
              </label>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-2 py-3 text-center text-xs text-gray-500">No products match “{q}”.</li>}
      </ul>
    </div>
  );
}
