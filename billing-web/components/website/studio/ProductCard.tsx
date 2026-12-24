'use client';

import { Plus, Minus, Trash2, UtensilsCrossed } from 'lucide-react';
import type { SiteProduct, MenuLayout, ThemeSkin, AddButtonStyle } from '@/lib/website/studio/types';
import { useCart } from '@/components/website/CartContext';
import { isOutOfStock } from '@/lib/products/availability';
import { thumbnailUrl } from '@/lib/utils/imageUrl';
import { useSite, formatPrice, priceOf } from './SiteContext';
import { cn } from '@/lib/ui/cn';

// Product cards for every theme. The theme's skin decides the card's character (Royal's framed
// image and gold leader line, Urban's chunky image card, Heritage's double rule…); the tenant's menu
// settings decide the layout (grid, list, image-first, compact) and what is shown. Add-to-cart uses
// the same cart as the rest of the storefront — in demo mode that cart never places a real order.

type V = NonNullable<SiteProduct['variants']>[number];

function stockFor(p: SiteProduct, v?: V): number {
  if (p.productType === 'SERVICE' || p.productType === 'COMBO' || p.inventoryMode === 'ALWAYS_AVAILABLE') return Infinity;
  return Number((v ? v.stock : p.stock) ?? 0);
}

export function soldOut(p: SiteProduct, v?: V): boolean {
  if (v) return isOutOfStock(Number(v.stock ?? 0), p.inventoryMode);
  if (p.variants && p.variants.length > 0) return p.variants.every((x) => isOutOfStock(Number(x.stock ?? 0), p.inventoryMode));
  if (p.productType === 'VARIANT' || p.productType === 'SERVICE' || p.productType === 'COMBO') return false;
  return isOutOfStock(Number(p.stock ?? 0), p.inventoryMode);
}

export function FoodDot({ type }: { type?: string | null }) {
  if (!type) return null;
  const veg = type === 'VEG' || type === 'VEGAN' || type === 'JAIN';
  return (
    <span title={veg ? 'Vegetarian' : 'Non-vegetarian'} aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}
      className={cn('inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border', veg ? 'border-green-600' : 'border-red-600')}>
      <span className={cn('h-1.5 w-1.5 rounded-full', veg ? 'bg-green-600' : 'bg-red-600')} />
    </span>
  );
}

export function AddControl({ product, variant, style, label }: { product: SiteProduct; variant?: V; style: AddButtonStyle; label?: string }) {
  const { addToCart, removeFromCart, updateQuantity, getCartQty } = useCart();
  const vid = variant?.id;
  const qty = getCartQty(product.id, vid);
  const stock = stockFor(product, variant);

  if (soldOut(product, variant)) {
    return <span className="rounded-[var(--site-radius-btn)] border border-[var(--site-line)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--site-muted)]">Sold out</span>;
  }
  const name = `${product.name}${variant ? ` (${variant.name})` : ''}`;
  if (qty === 0) {
    if (style === 'icon') {
      return (
        <button type="button" onClick={() => addToCart(product, variant)} aria-label={`Add ${name}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--site-btn-bg)] text-[var(--site-btn-text)] transition hover:brightness-110 active:scale-95">
          <Plus className="h-4 w-4" />
        </button>
      );
    }
    return (
      <button type="button" onClick={() => addToCart(product, variant)} aria-label={`Add ${name}`}
        className={cn('inline-flex items-center gap-1 rounded-[var(--site-radius-btn)] px-3.5 py-1.5 text-xs font-semibold transition active:scale-95',
          style === 'outline'
            ? 'border border-[var(--site-btn-bg)] text-[var(--site-btn-bg)] hover:bg-[var(--site-btn-bg)] hover:text-[var(--site-btn-text)]'
            : 'bg-[var(--site-btn-bg)] text-[var(--site-btn-text)] hover:brightness-110')}>
        <Plus className="h-3.5 w-3.5" /> {label || 'Add'}
      </button>
    );
  }
  return (
    <div className="inline-flex items-center overflow-hidden rounded-[var(--site-radius-btn)] bg-[var(--site-btn-bg)] text-[var(--site-btn-text)]" role="group" aria-label={`${name} quantity`}>
      <button type="button" onClick={() => (qty === 1 ? removeFromCart(product.id, vid) : updateQuantity(product.id, -1, vid))}
        className="flex h-8 w-8 items-center justify-center hover:bg-black/10" aria-label={qty === 1 ? `Remove ${name}` : `One less ${name}`}>
        {qty === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
      </button>
      <span className="min-w-[1.5rem] text-center text-xs font-bold" aria-live="polite">{qty}</span>
      <button type="button" onClick={() => updateQuantity(product.id, 1, vid)} disabled={qty >= stock}
        className="flex h-8 w-8 items-center justify-center hover:bg-black/10 disabled:opacity-40" aria-label={`One more ${name}`}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function Variants({ product }: { product: SiteProduct }) {
  const { config, data } = useSite();
  if (!product.variants?.length) return null;
  return (
    <div className="mt-2 space-y-1.5">
      {product.variants.map((v) => (
        <div key={v.id} className="flex items-center justify-between gap-2 text-sm">
          <span className="min-w-0 truncate text-[var(--site-muted)]">{v.name} · <span className="font-semibold text-[var(--site-text)]">{formatPrice(v.salePrice, data.currency)}</span></span>
          <AddControl product={product} variant={v} style={config.menu.addButton === 'icon' ? 'icon' : config.menu.addButton} />
        </div>
      ))}
    </div>
  );
}

function Price({ p, className }: { p: SiteProduct; className?: string }) {
  const { data, config } = useSite();
  if (!config.menu.showPrices) return null;
  const { amount, from } = priceOf(p);
  const mrp = !p.variants?.length && p.mrp && p.mrp > p.salePrice ? p.mrp : null;
  return (
    <span className={cn('whitespace-nowrap', className)}>
      {from && <span className="mr-1 text-[0.8em] font-normal opacity-70">from</span>}
      {formatPrice(amount, data.currency)}
      {mrp && <span className="ml-1.5 text-[0.8em] font-normal line-through opacity-50">{formatPrice(mrp, data.currency)}</span>}
    </span>
  );
}

function Img({ p, w, className }: { p: SiteProduct; w: number; className?: string }) {
  if (!p.imageUrl) {
    return (
      <div className={cn('flex items-center justify-center bg-[var(--site-alt)]', className)}>
        <UtensilsCrossed className="h-6 w-6 text-[var(--site-muted)] opacity-50" aria-hidden />
      </div>
    );
  }
  return <img src={thumbnailUrl(p.imageUrl, w)} alt={p.name} loading="lazy" decoding="async" className={cn('object-cover', className)} />;
}

const NAME: Record<ThemeSkin, string> = {
  royal: 's-heading text-[1.15em] font-medium tracking-wide',
  cozy: 's-heading text-[1.08em] font-semibold',
  urban: 's-heading text-[1.5em] uppercase leading-none tracking-wide',
  fresh: 's-heading text-[1.02em] font-semibold',
  heritage: 's-heading text-[1.1em]',
  minimal: 'text-[0.82em] font-semibold uppercase tracking-[0.14em]',
};
const PRICE: Record<ThemeSkin, string> = {
  royal: 'text-[var(--site-primary)] font-medium',
  cozy: 'font-bold text-[var(--site-primary)]',
  urban: 's-heading text-[1.5em] leading-none text-[var(--site-primary)]',
  fresh: 'font-semibold text-[var(--site-primary)]',
  heritage: 'font-semibold text-[var(--site-primary)]',
  minimal: 'text-[0.85em] tabular-nums',
};

export function ProductCard({ p, layout, featuredBadge }: { p: SiteProduct; layout: MenuLayout; featuredBadge?: string }) {
  const { theme, config } = useSite();
  const skin = theme.skin;
  const showImg = config.menu.showImages;
  const showDesc = config.menu.showDescriptions && !!p.description;
  const add = <AddControl product={p} style={config.menu.addButton} label={skin === 'urban' ? 'Add' : undefined} />;
  const hasVariants = !!p.variants?.length;
  const desc = showDesc ? <p className="mt-1 line-clamp-2 text-[0.86em] leading-relaxed text-[var(--site-muted)]">{p.description}</p> : null;

  if (layout === 'compact') {
    return (
      <div className="py-3">
        <div className="flex items-baseline gap-2">
          <FoodDot type={p.foodType} />
          <h3 className={cn('min-w-0 flex-1 truncate', skin === 'minimal' ? NAME.minimal : 'font-semibold')}>{p.name}</h3>
          <Price p={p} className={PRICE[skin === 'urban' ? 'fresh' : skin]} />
          {!hasVariants && <div className="ml-2">{add}</div>}
        </div>
        {showDesc && <p className="ml-5 mt-0.5 line-clamp-1 text-[0.82em] text-[var(--site-muted)]">{p.description}</p>}
        {hasVariants && <div className="ml-5"><Variants product={p} /></div>}
      </div>
    );
  }

  if (layout === 'list') {
    return (
      <div className={cn('flex gap-4 py-5', skin === 'heritage' && 'px-1')}>
        {showImg && p.imageUrl && (
          <Img p={p} w={240} className={cn('h-20 w-20 shrink-0 sm:h-24 sm:w-24',
            skin === 'royal' ? 'rounded-none ring-1 ring-[color-mix(in_srgb,var(--site-primary)_50%,transparent)] ring-offset-4 ring-offset-[var(--site-bg)]'
              : skin === 'heritage' ? 'rounded-full border-2 border-[var(--site-accent)]' : 'rounded-[var(--site-radius-card)]')} />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-3">
            <FoodDot type={p.foodType} />
            <h3 className={cn('min-w-0', NAME[skin], skin === 'urban' && 'text-[1.3em]')}>{p.name}</h3>
            {(skin === 'royal' || skin === 'heritage' || skin === 'minimal') && <span className="mb-1 hidden flex-1 border-b border-dotted border-[var(--site-line)] sm:block" aria-hidden />}
            {!hasVariants && <Price p={p} className={cn('ml-auto', PRICE[skin], skin === 'urban' && 'text-[1.25em]')} />}
          </div>
          {desc}
          {hasVariants ? <Variants product={p} /> : <div className="mt-2.5">{add}</div>}
        </div>
      </div>
    );
  }

  if (layout === 'image') {
    return (
      <article className={cn('s-card group flex flex-col overflow-hidden', skin === 'urban' && 'border-2 border-[var(--site-text)]/90 shadow-[4px_4px_0_var(--site-text)]')}>
        {showImg && (
          <div className="relative aspect-[4/3] overflow-hidden">
            <Img p={p} w={640} className="h-full w-full transition duration-500 group-hover:scale-105" />
            {featuredBadge && p.isFeatured && (
              <span className={cn('absolute left-3 top-3 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide',
                skin === 'urban' ? '-rotate-3 bg-[var(--site-secondary)] text-[var(--site-on-secondary)]' : 'rounded-full bg-[var(--site-surface)] text-[var(--site-text)]')}>{featuredBadge}</span>
            )}
          </div>
        )}
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className={cn('min-w-0', NAME[skin])}>{p.name}</h3>
            <FoodDot type={p.foodType} />
          </div>
          {desc}
          <div className="mt-auto flex items-center justify-between gap-3 pt-4">
            {!hasVariants ? <><Price p={p} className={PRICE[skin]} />{add}</> : <div className="w-full"><Price p={p} className={PRICE[skin]} /><Variants product={p} /></div>}
          </div>
        </div>
      </article>
    );
  }

  // grid
  if (skin === 'royal') {
    return (
      <article className="group text-center">
        {showImg && <div className="mx-auto mb-5 aspect-square w-full overflow-hidden ring-1 ring-[color-mix(in_srgb,var(--site-primary)_45%,transparent)] ring-offset-[6px] ring-offset-[var(--site-bg)]"><Img p={p} w={480} className="h-full w-full transition duration-700 group-hover:scale-105" /></div>}
        <h3 className={NAME.royal}>{p.name}</h3>
        {desc}
        <div className="mt-3 flex items-center justify-center gap-4"><Price p={p} className={PRICE.royal} />{!hasVariants && add}</div>
        {hasVariants && <div className="mx-auto max-w-xs text-left"><Variants product={p} /></div>}
      </article>
    );
  }
  if (skin === 'minimal') {
    return (
      <article className="group">
        {showImg && <div className="mb-4 aspect-[4/5] overflow-hidden bg-[var(--site-surface)]"><Img p={p} w={520} className="h-full w-full transition duration-700 group-hover:scale-[1.03]" /></div>}
        <div className="flex items-baseline justify-between gap-3 border-t border-[var(--site-text)] pt-3">
          <h3 className={NAME.minimal}>{p.name}</h3>
          <Price p={p} className={PRICE.minimal} />
        </div>
        {desc}
        <div className="mt-3">{hasVariants ? <Variants product={p} /> : add}</div>
      </article>
    );
  }
  return (
    <article className={cn('s-card group flex flex-col overflow-hidden',
      skin === 'heritage' && 'border border-[color-mix(in_srgb,var(--site-primary)_35%,transparent)] p-1.5',
      skin === 'urban' && 'border-2 border-[var(--site-text)]/90')}>
      {showImg && (
        <div className={cn('relative aspect-[4/3] overflow-hidden', skin === 'cozy' && 'm-2 mb-0 rounded-[calc(var(--site-radius-card)-6px)]', skin === 'fresh' && 'm-2 mb-0 rounded-[calc(var(--site-radius-card)-4px)]')}>
          <Img p={p} w={560} className="h-full w-full transition duration-500 group-hover:scale-105" />
        </div>
      )}
      <div className={cn('flex flex-1 flex-col p-4', skin === 'heritage' && 'border border-[color-mix(in_srgb,var(--site-primary)_20%,transparent)] border-t-0')}>
        <div className="flex items-start gap-2">
          <FoodDot type={p.foodType} />
          <h3 className={cn('min-w-0 flex-1', NAME[skin])}>{p.name}</h3>
        </div>
        {desc}
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          {!hasVariants ? <><Price p={p} className={PRICE[skin]} />{add}</> : <div className="w-full"><Price p={p} className={PRICE[skin]} /><Variants product={p} /></div>}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, layout, badge }: { products: SiteProduct[]; layout: MenuLayout; badge?: string }) {
  if (layout === 'list') return <div className="divide-y divide-[var(--site-line)]">{products.map((p) => <ProductCard key={p.id} p={p} layout="list" />)}</div>;
  if (layout === 'compact') return <div className="grid gap-x-10 divide-y divide-[var(--site-line)] md:grid-cols-2 md:divide-y-0">{products.map((p) => <div key={p.id} className="border-[var(--site-line)] md:border-b"><ProductCard p={p} layout="compact" /></div>)}</div>;
  if (layout === 'image') return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{products.map((p) => <ProductCard key={p.id} p={p} layout="image" featuredBadge={badge} />)}</div>;
  return <div className="grid grid-cols-1 gap-x-6 gap-y-10 min-[420px]:grid-cols-2 lg:grid-cols-3">{products.map((p) => <ProductCard key={p.id} p={p} layout="grid" />)}</div>;
}
