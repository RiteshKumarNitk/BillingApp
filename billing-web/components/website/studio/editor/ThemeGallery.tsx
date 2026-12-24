'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Eye, Lock, Monitor, Smartphone, Tablet, X, Sparkles } from 'lucide-react';
import { STUDIO_THEMES, THEME_CATEGORY_LABELS, GALLERY_FILTERS, type StudioTheme, type ThemeCategory } from '@/lib/website/studio/themes';
import type { StudioThemeId } from '@/lib/website/studio/types';
import { FONT_PRESETS } from '@/lib/website/studio/fonts';
import DevicePreview, { type Device } from './DevicePreview';
import { cn } from '@/lib/ui/cn';

// Theme marketplace: cards with desktop + mobile screenshots of each theme's demo restaurant, a
// category filter, a full preview (the live demo site in a device frame) and Apply.

export function ThemeFilters({ value, onChange }: { value: 'all' | ThemeCategory; onChange: (v: 'all' | ThemeCategory) => void }) {
  return (
    <div role="tablist" aria-label="Filter themes" className="flex flex-wrap gap-1.5">
      {GALLERY_FILTERS.map((f) => (
        <button key={f} type="button" role="tab" aria-selected={value === f} onClick={() => onChange(f)}
          className={cn('rounded-full border px-3 py-1 text-xs font-medium transition', value === f ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900')}>
          {f === 'all' ? 'All themes' : THEME_CATEGORY_LABELS[f]}
        </button>
      ))}
    </div>
  );
}

export function filterThemes(filter: 'all' | ThemeCategory) {
  return filter === 'all' ? STUDIO_THEMES : STUDIO_THEMES.filter((t) => t.categories.includes(filter));
}

function Swatches({ theme }: { theme: StudioTheme }) {
  const c = theme.appearance.colors;
  return (
    <span className="flex -space-x-1" aria-hidden>
      {[c.primary, c.secondary, c.background, c.text].map((col, i) => <span key={i} className="h-4 w-4 rounded-full ring-2 ring-white" style={{ background: col }} />)}
    </span>
  );
}

export function ThemeCard({ theme, status, lockedReason, onPreview, onApply, applyLabel = 'Apply theme', compact = false, recommended = false }: {
  theme: StudioTheme;
  status?: 'live' | 'draft' | 'live-draft';
  lockedReason?: string;
  onPreview: () => void;
  onApply?: () => void;
  applyLabel?: string;
  compact?: boolean;
  recommended?: boolean;
}) {
  const heading = FONT_PRESETS[theme.appearance.headingFont];
  return (
    <article className={cn('group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md', status ? 'border-primary-500 ring-1 ring-primary-500' : 'border-gray-200')}>
      <button type="button" onClick={onPreview} className="relative block aspect-[16/10] overflow-hidden bg-gray-100 text-left" aria-label={`Preview the ${theme.name} theme`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={theme.screenshots.desktop} alt={`${theme.name} theme on a desktop screen`} loading="lazy" className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.02]" />
        {!compact && (
          <span className="absolute bottom-2 right-2 h-[46%] w-[17%] overflow-hidden rounded-md border-2 border-gray-900 bg-gray-900 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={theme.screenshots.mobile} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
          </span>
        )}
        <span className="absolute left-2 top-2 flex flex-wrap gap-1">
          {status === 'live' || status === 'live-draft' ? <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white shadow">Live</span> : null}
          {status === 'draft' || status === 'live-draft' ? <span className="rounded-full bg-primary-600 px-2 py-0.5 text-[11px] font-semibold text-white shadow">In your draft</span> : null}
          {recommended && <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-semibold text-amber-950 shadow"><Sparkles className="h-3 w-3" aria-hidden /> Suggested</span>}
        </span>
        <span className="absolute inset-0 flex items-center justify-center bg-gray-950/0 opacity-0 transition group-hover:bg-gray-950/30 group-hover:opacity-100">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-gray-900 shadow"><Eye className="h-3.5 w-3.5" aria-hidden /> Full preview</span>
        </span>
      </button>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-gray-900">{theme.name}</h3>
            <p className="text-xs text-gray-500">{theme.bestFor}</p>
          </div>
          <Swatches theme={theme} />
        </div>
        {!compact && <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-gray-600">{theme.description}</p>}
        <div className="mt-2 flex flex-wrap gap-1">
          {theme.categories.slice(0, 3).map((c) => <span key={c} className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">{THEME_CATEGORY_LABELS[c]}</span>)}
          <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500">{heading.label}</span>
        </div>
        <div className="mt-auto flex gap-2 pt-4">
          <button type="button" onClick={onPreview} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-800 hover:bg-gray-50">
            <Eye className="h-4 w-4" aria-hidden /> Preview
          </button>
          {onApply && (lockedReason ? (
            <span className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-gray-100 px-2 text-center text-xs font-medium text-gray-500" title={lockedReason}><Lock className="h-3.5 w-3.5" aria-hidden /> {lockedReason}</span>
          ) : status === 'draft' || status === 'live-draft' ? (
            <span className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary-50 text-sm font-semibold text-primary-700"><Check className="h-4 w-4" aria-hidden /> Selected</span>
          ) : (
            <button type="button" onClick={onApply} className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-gray-900 text-sm font-semibold text-white hover:bg-gray-800">{applyLabel}</button>
          ))}
        </div>
      </div>
    </article>
  );
}

const DEVICES: { id: Device; label: string; icon: typeof Monitor }[] = [
  { id: 'desktop', label: 'Desktop', icon: Monitor },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
];

export function DeviceSwitch({ value, onChange, dark = false }: { value: Device; onChange: (d: Device) => void; dark?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Preview device" className={cn('flex rounded-lg p-0.5', dark ? 'bg-white/10' : 'bg-gray-100')}>
      {DEVICES.map((d) => (
        <button key={d.id} type="button" role="radio" aria-checked={value === d.id} aria-label={d.label} title={d.label} onClick={() => onChange(d.id)}
          className={cn('flex h-7 w-8 items-center justify-center rounded-md transition', value === d.id ? (dark ? 'bg-white text-gray-900' : 'bg-white text-gray-900 shadow-sm') : (dark ? 'text-white/70 hover:text-white' : 'text-gray-500 hover:text-gray-900'))}>
          <d.icon className="h-4 w-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}

/** Full-screen preview of a theme's demo restaurant, with device switching and Apply. */
export function ThemePreviewDialog({ themeId, onClose, onApply, applyLabel = 'Apply this theme', lockedReason }: {
  themeId: StudioThemeId; onClose: () => void; onApply?: () => void; applyLabel?: string; lockedReason?: string;
}) {
  const theme = STUDIO_THEMES.find((t) => t.id === themeId)!;
  const [device, setDevice] = useState<Device>('desktop');
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={`${theme.name} theme preview`} className="fixed inset-0 z-[80] flex flex-col bg-gray-950/95">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{theme.name}</p>
          <p className="truncate text-xs text-white/60">{theme.tagline} · demo restaurant with sample menu</p>
        </div>
        <div className="flex items-center gap-2">
          <DeviceSwitch value={device} onChange={setDevice} dark />
          {onApply && (lockedReason
            ? <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs text-white/70"><Lock className="h-3.5 w-3.5" aria-hidden /> {lockedReason}</span>
            : <button type="button" onClick={onApply} className="inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-100">{applyLabel}</button>)}
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close preview" className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <DevicePreview src={`/website-themes/${theme.id}?embed=1`} device={device} title={`${theme.name} demo website`} />
      </div>
    </div>
  );
}
