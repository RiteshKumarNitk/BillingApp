'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, MapPin, Clock, ChevronDown, Leaf, Star } from 'lucide-react';
import type { HeroSectionV2 } from '@/lib/website/studio/types';
import { useSite, CtaLink, SiteLink, formatPrice, priceOf, pickProducts, useCategories, categoryAnchor } from '../SiteContext';
import { cn } from '@/lib/ui/cn';
import { useTodayHours } from './Info';

// Six hero compositions — one per theme by default, any of them selectable in the Studio.
// cinematic: full-bleed photo, centered serif type, gold hairlines (Royal Dining)
// split:     copy left, rounded photo right with a floating product card (Cozy Cafe)
// promo:     color block, giant type, rotated photo and a price sticker (Urban Fast Food)
// fresh:     airy light layout, organic photo shape, category chips (Fresh Organic)
// banner:    photo behind a framed, ornamented panel (Indian Heritage)
// editorial: oversized headline above a wide photo with a caption rail (Modern Minimal)

const HEIGHT = { medium: 'min-h-[62vh]', large: 'min-h-[80vh]', full: 'min-h-[100svh]' } as const;

function useSlides(urls: string[]) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (urls.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % urls.length), 5500);
    return () => clearInterval(t);
  }, [urls.length]);
  return urls.length ? i % urls.length : 0;
}

function Photo({ urls, active, className, overlay = 0 }: { urls: string[]; active: number; className?: string; overlay?: number }) {
  return (
    <div className={cn('relative overflow-hidden bg-[var(--site-alt)]', className)}>
      {urls.map((u, idx) => (
        <img key={u + idx} src={u} alt="" aria-hidden={idx !== active} fetchPriority={idx === 0 ? 'high' : 'auto'}
          className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-1000', idx === active ? 'opacity-100' : 'opacity-0')} />
      ))}
      {overlay > 0 && <div className="absolute inset-0 bg-black" style={{ opacity: overlay / 100 }} />}
    </div>
  );
}

function Buttons({ d, light, center }: { d: HeroSectionV2['data']; light?: boolean; center?: boolean }) {
  return (
    <div className={cn('mt-9 flex flex-wrap gap-3', center && 'justify-center')}>
      {d.ctaText && <CtaLink target={d.ctaTarget} className="s-btn">{d.ctaText}<ArrowRight className="h-4 w-4" /></CtaLink>}
      {d.secondaryText && (
        <CtaLink target={d.secondaryTarget} className={cn('s-btn s-btn-ghost', light ? 'text-white' : 'text-[var(--site-text)]')}>{d.secondaryText}</CtaLink>
      )}
    </div>
  );
}

export default function Hero({ section }: { section: HeroSectionV2 }) {
  const { config, data } = useSite();
  const categories = useCategories();
  const d = section.data;
  const urls = [d.imageUrl, ...d.slides].filter(Boolean);
  const active = useSlides(urls);
  const brand = config.brand.siteName || data.name;
  const tagline = config.brand.tagline || data.tagline || '';
  const star = pickProducts(data.products, [], 1)[0];
  const hours = useTodayHours(config.contact.hours);
  const center = d.align === 'center';

  if (d.layout === 'cinematic') {
    return (
      <section className={cn('relative -mt-[var(--site-hero-pull)] flex items-center pt-[var(--site-hero-pull)] text-white', HEIGHT[d.height])}>
        <Photo urls={urls} active={active} className="!absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/80" />
        <div className="absolute inset-0 bg-black" style={{ opacity: d.overlay / 200 }} />
        <div className={cn('relative mx-auto w-full max-w-6xl px-6 py-24', center ? 'text-center' : 'text-left')}>
          {tagline && <p className={cn('s-eyebrow mb-6 text-[0.78em] uppercase tracking-[0.35em] text-[var(--site-primary)]', center && 'justify-center')}>{tagline}</p>}
          <h1 className={cn('s-heading s-display max-w-4xl text-[clamp(2.6rem,6.5vw,5.6rem)] leading-[1.02]', center && 'mx-auto')}>{d.heading}</h1>
          {d.subheading && <p className={cn('mt-6 max-w-2xl text-[1.08em] leading-relaxed text-white/80', center && 'mx-auto')}>{d.subheading}</p>}
          <Buttons d={d} light center={center} />
        </div>
        <ChevronDown className="absolute bottom-8 left-1/2 h-6 w-6 -translate-x-1/2 animate-bounce text-white/60" aria-hidden />
      </section>
    );
  }

  if (d.layout === 'split') {
    return (
      <section className="relative overflow-hidden">
        <div className={cn('mx-auto grid max-w-6xl items-center gap-12 px-6 py-14 md:py-20 lg:grid-cols-[1.05fr_1fr]', d.height === 'full' && 'min-h-[calc(100svh-var(--site-header-h))]')}>
          <div className={cn(center && 'text-center lg:text-left')}>
            {tagline && <span className="inline-flex items-center gap-2 rounded-full bg-[var(--site-secondary)] px-4 py-1.5 text-[0.82em] font-semibold text-[var(--site-on-secondary)]">{tagline}</span>}
            <h1 className="s-heading s-display mt-6 text-[clamp(2.5rem,5.4vw,4.4rem)] leading-[1.05]">{d.heading}</h1>
            {d.subheading && <p className="mt-5 max-w-xl text-[1.08em] leading-relaxed text-[var(--site-muted)]">{d.subheading}</p>}
            <Buttons d={d} center={center} />
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[0.88em] text-[var(--site-muted)]">
              {hours && <span className="inline-flex items-center gap-2"><Clock className="h-4 w-4 text-[var(--site-primary)]" />{hours}</span>}
              {config.contact.address && <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-[var(--site-primary)]" />{config.contact.address.split(',').slice(0, 2).join(',')}</span>}
            </div>
          </div>
          <div className="relative">
            <Photo urls={urls} active={active} className={cn('aspect-[4/5] w-full rounded-[calc(var(--site-radius-card)*1.6)] shadow-2xl sm:aspect-[5/5]', d.height === 'medium' && 'sm:aspect-[5/4]')} overlay={d.overlay} />
            {star && (
              <div className="absolute -bottom-5 left-4 flex max-w-[16rem] items-center gap-3 rounded-[var(--site-radius-card)] bg-[var(--site-surface)] p-3 pr-5 text-[var(--site-text)] shadow-xl sm:-left-6">
                {star.imageUrl && <img src={star.imageUrl} alt="" className="h-14 w-14 rounded-[calc(var(--site-radius-card)-6px)] object-cover" />}
                <div className="min-w-0">
                  <p className="text-[0.72em] font-semibold uppercase tracking-wide text-[var(--site-muted)]">Customer favourite</p>
                  <p className="s-heading truncate font-semibold">{star.name}</p>
                  <p className="text-[0.9em] font-bold text-[var(--site-primary)]">{formatPrice(priceOf(star).amount, data.currency)}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (d.layout === 'promo') {
    const cheapest = data.products.length ? Math.min(...data.products.map((p) => priceOf(p).amount)) : null;
    return (
      <section className={cn('relative overflow-hidden bg-[var(--site-primary)] text-[var(--site-on-primary)]', HEIGHT[d.height === 'full' ? 'full' : 'medium'])}>
        <div className="absolute -right-24 top-0 h-full w-[55%] -skew-x-12 bg-[var(--site-secondary)] opacity-95 max-lg:hidden" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-2 lg:py-20">
          <div className={cn(center && 'text-center lg:text-left')}>
            {tagline && <p className="mb-4 inline-block -rotate-2 bg-[var(--site-secondary)] px-3 py-1 text-[0.8em] font-bold uppercase tracking-wider text-[var(--site-on-secondary)]">{tagline}</p>}
            <h1 className="s-heading text-[clamp(3.4rem,9vw,7.5rem)] uppercase leading-[0.88] tracking-wide">{d.heading}</h1>
            {d.subheading && <p className="mt-5 max-w-lg text-[1.1em] font-medium opacity-90">{d.subheading}</p>}
            <div className={cn('mt-8 flex flex-wrap gap-3', center && 'justify-center lg:justify-start')}>
              {d.ctaText && <CtaLink target={d.ctaTarget} className="s-btn !bg-[var(--site-secondary)] !text-[var(--site-on-secondary)] !px-8 !py-4 text-[1.05em] uppercase shadow-[4px_4px_0_rgba(0,0,0,0.35)]">{d.ctaText}<ArrowRight className="h-5 w-5" /></CtaLink>}
              {d.secondaryText && <CtaLink target={d.secondaryTarget} className="s-btn s-btn-ghost !px-7 !py-4 uppercase text-current">{d.secondaryText}</CtaLink>}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <Photo urls={urls} active={active} className="aspect-square w-full rotate-3 rounded-[calc(var(--site-radius-card)*1.5)] border-[6px] border-[var(--site-surface)] shadow-[10px_10px_0_rgba(0,0,0,0.25)]" overlay={d.overlay} />
            {cheapest != null && (
              <div className="absolute -left-4 -top-4 flex h-28 w-28 -rotate-12 flex-col items-center justify-center rounded-full bg-[var(--site-accent)] text-center text-[var(--site-on-accent)] shadow-lg">
                <span className="text-[0.7em] font-bold uppercase">From</span>
                <span className="s-heading text-[2.1em] leading-none">{formatPrice(cheapest, data.currency)}</span>
              </div>
            )}
          </div>
        </div>
        {categories.length > 0 && (
          <div className="relative overflow-hidden border-y-2 border-black/80 bg-[var(--site-text)] py-3 text-[var(--site-bg)]">
            <div className="s-marquee flex w-max gap-10 whitespace-nowrap s-heading text-[1.6em] uppercase tracking-wider">
              {[...categories, ...categories, ...categories].map((c, i) => <span key={i} className="inline-flex items-center gap-10">{c}<Star className="h-4 w-4 fill-current text-[var(--site-secondary)]" /></span>)}
            </div>
          </div>
        )}
      </section>
    );
  }

  if (d.layout === 'fresh') {
    return (
      <section className="relative overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[var(--site-secondary)] opacity-70 blur-3xl" aria-hidden />
        <div className={cn('relative mx-auto grid max-w-6xl items-center gap-14 px-6 py-16 lg:grid-cols-2 lg:py-24', d.height === 'full' && 'min-h-[calc(100svh-var(--site-header-h))]')}>
          <div className={cn(center && 'text-center lg:text-left')}>
            <span className="inline-flex items-center gap-2 text-[0.85em] font-semibold text-[var(--site-primary)]"><Leaf className="h-4 w-4" />{tagline || 'Made fresh, every day'}</span>
            <h1 className="s-heading mt-5 text-[clamp(2.6rem,5.6vw,4.6rem)] font-semibold leading-[1.04] tracking-tight">{d.heading}</h1>
            {d.subheading && <p className="mt-6 max-w-lg text-[1.08em] leading-relaxed text-[var(--site-muted)]">{d.subheading}</p>}
            <Buttons d={d} center={center} />
            {categories.length > 0 && (
              <div className={cn('mt-10 flex flex-wrap gap-2', center && 'justify-center lg:justify-start')}>
                {categories.slice(0, 5).map((c) => (
                  <SiteLink key={c} page="menu" hash={categoryAnchor(c)} className="rounded-full border border-[var(--site-line)] bg-[var(--site-surface)] px-4 py-2 text-[0.85em] font-medium hover:border-[var(--site-primary)]">{c}</SiteLink>
                ))}
              </div>
            )}
          </div>
          <div className="relative">
            <Photo urls={urls} active={active} overlay={d.overlay} className="aspect-square w-full rounded-[42%_58%_55%_45%/45%_45%_55%_55%] shadow-xl" />
            {star && (
              <div className="absolute bottom-6 right-0 rounded-[var(--site-radius-card)] bg-[var(--site-surface)]/95 p-4 shadow-lg backdrop-blur sm:-right-4">
                <p className="text-[0.72em] uppercase tracking-wide text-[var(--site-muted)]">Fresh pick</p>
                <p className="s-heading font-semibold">{star.name}</p>
                <p className="text-[0.9em] font-semibold text-[var(--site-primary)]">{formatPrice(priceOf(star).amount, data.currency)}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (d.layout === 'banner') {
    return (
      <section className={cn('relative -mt-[var(--site-hero-pull)] flex items-center justify-center px-4 pb-16 pt-[calc(var(--site-hero-pull)+4rem)]', HEIGHT[d.height])}>
        <Photo urls={urls} active={active} className="!absolute inset-0" overlay={d.overlay} />
        <div className={cn('s-frame relative w-full max-w-3xl bg-[color-mix(in_srgb,var(--site-bg)_92%,transparent)] px-6 py-12 text-[var(--site-text)] shadow-2xl backdrop-blur-sm sm:px-14 sm:py-16', center ? 'text-center' : 'text-left')}>
          {tagline && <p className="text-[0.8em] font-semibold uppercase tracking-[0.3em] text-[var(--site-accent)]">{tagline}</p>}
          <h1 className="s-heading mt-4 text-[clamp(2.2rem,5vw,3.9rem)] leading-[1.1] text-[var(--site-primary)]">{d.heading}</h1>
          <div className={cn('s-ornament my-6', !center && 'mx-0')} aria-hidden />
          {d.subheading && <p className={cn('max-w-xl text-[1.05em] leading-relaxed text-[var(--site-muted)]', center && 'mx-auto')}>{d.subheading}</p>}
          <Buttons d={d} center={center} />
        </div>
      </section>
    );
  }

  // editorial
  return (
    <section className="mx-auto max-w-7xl px-6 pb-16 pt-12 md:pt-20">
      <div className={cn('grid gap-8 md:grid-cols-[1.6fr_1fr] md:items-end', center && 'text-center md:text-left')}>
        <h1 className="s-heading text-[clamp(3rem,8.5vw,7.8rem)] leading-[0.92] tracking-[-0.02em]">{d.heading}</h1>
        <div className="md:pb-3">
          {d.subheading && <p className="text-[1.05em] leading-relaxed text-[var(--site-muted)]">{d.subheading}</p>}
          <div className={cn('mt-6 flex flex-wrap gap-3', center && 'justify-center md:justify-start')}>
            {d.ctaText && <CtaLink target={d.ctaTarget} className="s-btn">{d.ctaText}<ArrowRight className="h-4 w-4" /></CtaLink>}
            {d.secondaryText && <CtaLink target={d.secondaryTarget} className="s-btn s-btn-ghost text-[var(--site-text)]">{d.secondaryText}</CtaLink>}
          </div>
        </div>
      </div>
      <Photo urls={urls} active={active} overlay={d.overlay} className={cn('mt-12 w-full', d.height === 'medium' ? 'aspect-[21/8]' : d.height === 'full' ? 'aspect-[16/9]' : 'aspect-[21/10]')} />
      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[var(--site-text)] pt-4 text-[0.78em] uppercase tracking-[0.16em] md:grid-cols-4">
        <span>{brand}</span>
        <span className="text-[var(--site-muted)]">{config.contact.address?.split(',').slice(-1)[0]?.trim() || data.city || ''}</span>
        <span className="text-[var(--site-muted)]">{hours || ''}</span>
        <SiteLink page="menu" className="text-right underline-offset-4 hover:underline">Menu →</SiteLink>
      </div>
    </section>
  );
}
