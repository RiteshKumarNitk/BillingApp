'use client';

import type { ReactNode } from 'react';
import type { SiteSection, ThemeSkin } from '@/lib/website/studio/types';
import { useSite } from '../SiteContext';
import { cn } from '@/lib/ui/cn';

// Section frame: background preset, spacing preset, anchor, and the theme's heading treatment.

const BG = { default: '', alt: 's-bg-alt', primary: 's-bg-primary', dark: 's-bg-dark' } as const;

export function SectionTitle({ title, subtitle, skin, align, action }: { title: string; subtitle?: string; skin: ThemeSkin; align?: 'left' | 'center'; action?: ReactNode }) {
  if (!title && !subtitle) return null;
  if (skin === 'minimal') {
    return (
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-t border-current pt-4">
        <h2 className="text-[0.8em] font-semibold uppercase tracking-[0.22em]">{title}</h2>
        <div className="flex items-center gap-6">{subtitle && <p className="s-muted text-[0.9em]">{subtitle}</p>}{action}</div>
      </div>
    );
  }
  if (skin === 'urban') {
    return (
      <div className={cn('mb-10 flex flex-wrap items-end justify-between gap-4', align === 'center' && 'flex-col items-center text-center')}>
        <div>
          <h2 className="s-heading text-[clamp(2.4rem,5vw,3.6rem)] uppercase leading-none tracking-wide">
            <span className="bg-[linear-gradient(transparent_62%,var(--site-secondary)_62%)] px-1">{title}</span>
          </h2>
          {subtitle && <p className="s-muted mt-3 text-[1em] font-medium">{subtitle}</p>}
        </div>
        {action}
      </div>
    );
  }
  const centered = align ? align === 'center' : skin === 'royal' || skin === 'heritage' || skin === 'cozy';
  return (
    <div className={cn('mb-12', centered ? 'text-center' : 'flex flex-wrap items-end justify-between gap-4')}>
      <div>
        {skin === 'royal' && subtitle && <p className="s-eyebrow mb-4 justify-center text-[0.72em] uppercase tracking-[0.35em] text-[var(--site-primary)]">{subtitle}</p>}
        <h2 className={cn('s-heading text-[clamp(2rem,4vw,3rem)] leading-tight', skin === 'fresh' && 'font-semibold tracking-tight', skin === 'cozy' && 'font-semibold')}>{title}</h2>
        {skin === 'heritage' && <div className="s-ornament mt-4" aria-hidden />}
        {skin !== 'royal' && subtitle && <p className={cn('s-muted mt-3 text-[1.02em]', centered && 'mx-auto max-w-xl', skin === 'heritage' && 'italic')}>{subtitle}</p>}
      </div>
      {action && <div className={cn(centered && 'mt-6 flex justify-center')}>{action}</div>}
    </div>
  );
}

export function SectionShell({ section, children, wide, action, align }: { section: SiteSection; children: ReactNode; wide?: boolean; action?: ReactNode; align?: 'left' | 'center' }) {
  const { theme } = useSite();
  return (
    <section id={section.type} data-section={section.type} data-spacing={section.spacing} className={cn('s-section scroll-mt-24', BG[section.background])}>
      <div className={cn('mx-auto px-6', wide ? 'max-w-7xl' : 'max-w-6xl')}>
        <SectionTitle title={section.title} subtitle={section.subtitle} skin={theme.skin} action={action} align={align} />
        {children}
      </div>
    </section>
  );
}
