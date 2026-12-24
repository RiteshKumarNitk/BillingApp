'use client';

import { createContext, useContext, type ReactNode, type MouseEvent } from 'react';
import Link from 'next/link';
import type { SiteConfig, SiteData, SiteMode, SitePage, CtaTarget, SiteProduct } from '@/lib/website/studio/types';
import { getStudioTheme, type StudioTheme } from '@/lib/website/studio/themes';
import { orderedCategories } from '@/lib/website/studio/defaults';

// What every themed component needs: the config, the business data, the theme, and how links work
// in the current mode. Live sites use real URLs (/site/<slug>/menu…). The Studio preview and the
// demo showcase switch pages in memory instead, so the preview keeps showing the unsaved draft and
// a demo never leaves its sandbox.

interface SiteContextValue {
  config: SiteConfig;
  data: SiteData;
  theme: StudioTheme;
  mode: SiteMode;
  page: SitePage;
  navigate: (page: SitePage, hash?: string) => void;
}

const Ctx = createContext<SiteContextValue | null>(null);

export function SiteProvider({ value, children }: { value: SiteContextValue; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSite() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSite must be used inside SiteProvider');
  return { ...v, theme: v.theme ?? getStudioTheme(v.config.theme) };
}

const PAGE_PATH: Record<SitePage, string> = { home: '', menu: '/shop', about: '/about', contact: '/contact' };

export function pageHref(slug: string, page: SitePage, hash?: string) {
  return `/site/${slug}${PAGE_PATH[page]}${hash ? `#${hash}` : ''}`;
}

/** A link to another page of the site that works in live, preview and demo modes. */
export function SiteLink({ page, hash, className, style, children, onClick, ariaLabel, current }: {
  page: SitePage; hash?: string; className?: string; style?: React.CSSProperties; children: ReactNode; onClick?: () => void; ariaLabel?: string;
  /** Marks the link to the page being shown (aria-current="page"). */
  current?: boolean;
}) {
  const { mode, data, navigate } = useSite();
  const ariaCurrent = current ? ('page' as const) : undefined;
  if (mode === 'live') {
    return <Link href={pageHref(data.slug, page, hash)} className={className} style={style} onClick={onClick} aria-label={ariaLabel} aria-current={ariaCurrent}>{children}</Link>;
  }
  const handle = (e: MouseEvent) => { e.preventDefault(); onClick?.(); navigate(page, hash); };
  return <a href={`#${page}${hash ? `-${hash}` : ''}`} className={className} style={style} onClick={handle} aria-label={ariaLabel} aria-current={ariaCurrent}>{children}</a>;
}

export function digits(s: string) {
  return s.replace(/[^\d+]/g, '');
}

export function directionsUrl(config: SiteConfig, data: SiteData): string | null {
  if (config.contact.mapsLink) return config.contact.mapsLink;
  if (data.latitude != null && data.longitude != null) return `https://www.google.com/maps/dir/?api=1&destination=${data.latitude},${data.longitude}`;
  const q = config.contact.address || [data.address, data.city].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

/** Where a call-to-action goes: a site page, or an external tel:/wa.me/maps link. */
export function useCta() {
  const { config, data } = useSite();
  return (target: CtaTarget): { page?: SitePage; hash?: string; href?: string } => {
    switch (target) {
      case 'menu': return { page: 'menu' };
      case 'about': return config.pages.about ? { page: 'about' } : { page: 'home', hash: 'about' };
      case 'contact': return config.pages.contact ? { page: 'contact' } : { page: 'home', hash: 'contact' };
      case 'call': return config.contact.phone ? { href: `tel:${digits(config.contact.phone)}` } : { page: 'contact' };
      case 'whatsapp': {
        const w = digits(config.contact.whatsapp || config.contact.phone).replace(/^\+/, '');
        return w ? { href: `https://wa.me/${w.length === 10 ? `91${w}` : w}` } : { page: 'contact' };
      }
      case 'directions': {
        const url = directionsUrl(config, data);
        return url ? { href: url } : { page: 'contact' };
      }
    }
  };
}

export function CtaLink({ target, className, style, children }: { target: CtaTarget; className?: string; style?: React.CSSProperties; children: ReactNode }) {
  const resolve = useCta();
  const r = resolve(target);
  if (r.href) {
    const external = r.href.startsWith('http');
    return <a href={r.href} className={className} style={style} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
  }
  return <SiteLink page={r.page!} hash={r.hash} className={className} style={style}>{children}</SiteLink>;
}

export function formatPrice(value: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: value % 1 === 0 ? 0 : 2 }).format(value);
}

export function priceOf(p: SiteProduct): { amount: number; from: boolean } {
  if (p.variants && p.variants.length > 0) return { amount: Math.min(...p.variants.map((v) => v.salePrice)), from: p.variants.length > 1 };
  return { amount: p.salePrice, from: false };
}

/** Picked products in the picked order, else featured ones, else the first few. */
export function pickProducts(products: SiteProduct[], ids: string[], limit: number): SiteProduct[] {
  if (ids.length) {
    const byId = new Map(products.map((p) => [p.id, p]));
    const picked = ids.map((id) => byId.get(id)).filter((p): p is SiteProduct => !!p);
    if (picked.length) return picked.slice(0, limit);
  }
  const featured = products.filter((p) => p.isFeatured);
  return (featured.length ? featured : products).slice(0, limit);
}

export function useCategories() {
  const { data, config } = useSite();
  return orderedCategories(data.products, config.menu.categoryOrder);
}

export function categoryAnchor(category: string) {
  return `cat-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}
