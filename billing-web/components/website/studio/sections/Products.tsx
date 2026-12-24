'use client';

import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { FeaturedSectionV2, PopularSectionV2, CategoriesSectionV2, MenuSectionV2 } from '@/lib/website/studio/types';
import { useSite, SiteLink, pickProducts, useCategories, categoryAnchor } from '../SiteContext';
import { ProductGrid } from '../ProductCard';
import { SectionShell } from './Shell';
import { cn } from '@/lib/ui/cn';

// Sections built from the tenant's real products: Featured, Popular, Categories and a menu preview.
// No separate product list exists for the website — these read the same rows as POS and checkout.

function ViewMenu({ label = 'View full menu' }: { label?: string }) {
  return <SiteLink page="menu" className="s-btn s-btn-ghost text-current">{label}<ArrowRight className="h-4 w-4" /></SiteLink>;
}

export function FeaturedProducts({ section }: { section: FeaturedSectionV2 | PopularSectionV2 }) {
  const { data, config, theme } = useSite();
  const products = pickProducts(data.products, section.data.productIds, section.data.limit);
  if (!products.length) return null;
  // Cards follow the menu layout, except list/compact menus: featured items deserve a picture.
  const layout = config.menu.layout === 'list' || config.menu.layout === 'compact' ? (theme.skin === 'urban' ? 'image' : 'grid') : config.menu.layout;
  return (
    <SectionShell section={section} action={<ViewMenu />}>
      <ProductGrid products={products} layout={layout} badge={section.type === 'popular' ? 'Bestseller' : 'Favourite'} />
    </SectionShell>
  );
}

export function Categories({ section }: { section: CategoriesSectionV2 }) {
  const { data, theme } = useSite();
  const categories = useCategories();
  const info = useMemo(() => categories.map((c) => {
    const items = data.products.filter((p) => (p.category || 'Other') === c);
    return { name: c, count: items.length, image: items.find((p) => p.imageUrl)?.imageUrl || null };
  }), [categories, data.products]);
  if (!info.length) return null;

  if (section.data.style === 'chips') {
    return (
      <SectionShell section={section}>
        <div className="flex flex-wrap gap-3">
          {info.map((c) => (
            <SiteLink key={c.name} page="menu" hash={categoryAnchor(c.name)}
              className={cn('group inline-flex items-center gap-3 border border-[var(--site-line)] bg-[var(--site-surface)] py-2 pl-2 pr-5 text-[var(--site-text)] transition hover:border-[var(--site-primary)]',
                theme.skin === 'urban' ? 'rounded-[var(--site-radius)] border-2 border-[var(--site-text)] font-bold uppercase' : 'rounded-full')}>
              {c.image ? <img src={c.image} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span className="h-10 w-10 rounded-full bg-[var(--site-alt)]" />}
              <span className="font-semibold">{c.name}</span>
              <span className="text-[0.8em] text-[var(--site-muted)]">{c.count}</span>
            </SiteLink>
          ))}
        </div>
      </SectionShell>
    );
  }
  return (
    <SectionShell section={section}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {info.slice(0, 8).map((c) => (
          <SiteLink key={c.name} page="menu" hash={categoryAnchor(c.name)}
            className="group relative block aspect-[4/5] overflow-hidden rounded-[var(--site-radius-card)] bg-[var(--site-alt)] text-white">
            {c.image && <img src={c.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="s-heading text-[1.25em] font-semibold leading-tight">{c.name}</p>
              <p className="text-[0.8em] text-white/80">{c.count} {c.count === 1 ? 'item' : 'items'}</p>
            </div>
          </SiteLink>
        ))}
      </div>
    </SectionShell>
  );
}

export function MenuPreview({ section }: { section: MenuSectionV2 }) {
  const { data, config, theme } = useSite();
  const categories = useCategories();
  const [active, setActive] = useState<string | null>(null);
  const current = active && categories.includes(active) ? active : categories[0];
  if (!current) return null;
  const items = data.products.filter((p) => (p.category || 'Other') === current).slice(0, section.data.limitPerCategory);
  const pills = theme.skin === 'urban' || config.menu.categoryNav === 'pills';
  return (
    <SectionShell section={section} wide={config.menu.layout !== 'list'}>
      <div role="tablist" aria-label="Menu categories" className={cn('-mx-6 mb-8 flex gap-2 overflow-x-auto px-6 pb-1', (theme.skin === 'royal' || theme.skin === 'heritage' || theme.skin === 'cozy') && 'sm:justify-center')}>
        {categories.map((c) => {
          const on = c === current;
          return (
            <button key={c} role="tab" aria-selected={on} type="button" onClick={() => setActive(c)}
              className={cn('shrink-0 whitespace-nowrap px-4 py-2 text-[0.9em] font-semibold transition',
                pills
                  ? cn('rounded-[var(--site-radius-btn)] border', on ? 'border-[var(--site-btn-bg)] bg-[var(--site-btn-bg)] text-[var(--site-btn-text)]' : 'border-[var(--site-line)] hover:border-[var(--site-primary)]')
                  : cn('border-b-2', on ? 'border-[var(--site-primary)] text-[var(--site-primary)]' : 'border-transparent s-muted hover:text-current'))}>
              {c}
            </button>
          );
        })}
      </div>
      <div className={cn(config.menu.layout === 'list' && 'mx-auto max-w-3xl')}>
        <ProductGrid products={items} layout={config.menu.layout} />
      </div>
      <div className="mt-10 flex justify-center"><ViewMenu /></div>
    </SectionShell>
  );
}
