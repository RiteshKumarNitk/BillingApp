'use client';

import { ExternalLink, Star } from 'lucide-react';
import type { SiteMenuConfig, MenuLayout, CategoryNav, AddButtonStyle } from '@/lib/website/studio/types';
import { orderedCategories } from '@/lib/website/studio/defaults';
import { PanelSection, Toggle, Segmented, MoveButtons, move, Notice } from '../controls';
import type { PanelProps } from '../shared';

// How the tenant's real products appear online. Products, prices, photos and stock are not edited
// here — they come straight from the Products page, so the website can never disagree with the POS.

export default function MenuPanel({ config, update, data, demo }: PanelProps) {
  const m = config.menu;
  const set = (patch: Partial<SiteMenuConfig>) => update((c) => ({ ...c, menu: { ...c.menu, ...patch } }));
  const categories = orderedCategories(data.products, m.categoryOrder);
  const counts = new Map<string, number>();
  for (const p of data.products) counts.set(p.category || 'Other', (counts.get(p.category || 'Other') ?? 0) + 1);
  const featured = data.products.filter((p) => p.isFeatured).length;

  return (
    <div>
      <PanelSection title="Your menu" description="Dishes, prices, photos and stock come from your Products page and update on the website automatically.">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-gray-50 px-2 py-2.5"><p className="text-lg font-semibold tabular-nums text-gray-900">{data.products.length}</p><p className="text-[11px] text-gray-500">items online</p></div>
          <div className="rounded-lg bg-gray-50 px-2 py-2.5"><p className="text-lg font-semibold tabular-nums text-gray-900">{categories.length}</p><p className="text-[11px] text-gray-500">categories</p></div>
          <div className="rounded-lg bg-gray-50 px-2 py-2.5"><p className="text-lg font-semibold tabular-nums text-gray-900">{featured}</p><p className="text-[11px] text-gray-500">featured</p></div>
        </div>
        {!demo && (
          <a href="/products" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 hover:underline">
            Manage products and mark featured <Star className="h-3 w-3" aria-hidden /> items <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        )}
        {data.products.length === 0 && <Notice tone="warning">No products are available for online ordering yet. Add products (and keep them in stock) to fill your menu.</Notice>}
      </PanelSection>

      <PanelSection title="Menu page layout">
        <Segmented<MenuLayout> label="Items shown as" value={m.layout} onChange={(v) => set({ layout: v })}
          options={[{ value: 'grid', label: 'Cards' }, { value: 'image', label: 'Big photos' }, { value: 'list', label: 'List' }, { value: 'compact', label: 'Compact' }]} />
        <Segmented<CategoryNav> label="Category navigation" value={m.categoryNav} onChange={(v) => set({ categoryNav: v })}
          hint={m.categoryNav === 'sidebar' ? 'A side list on large screens; a scrolling bar on phones.' : undefined}
          options={[{ value: 'pills', label: 'Pills' }, { value: 'tabs', label: 'Tabs' }, { value: 'sidebar', label: 'Sidebar' }]} />
        <Segmented<AddButtonStyle> label="Add to cart button" value={m.addButton} onChange={(v) => set({ addButton: v })}
          options={[{ value: 'solid', label: 'Solid' }, { value: 'outline', label: 'Outline' }, { value: 'icon', label: 'Plus icon' }]} />
        <Toggle label="Show product photos" checked={m.showImages} onChange={(v) => set({ showImages: v })} />
        <Toggle label="Show prices" description="Prices are always shown in the cart and at checkout." checked={m.showPrices} onChange={(v) => set({ showPrices: v })} />
        <Toggle label="Show descriptions" checked={m.showDescriptions} onChange={(v) => set({ showDescriptions: v })} />
      </PanelSection>

      <PanelSection title="Category order" description="The order of categories on the menu page and homepage.">
        {categories.length === 0 ? (
          <p className="text-xs text-gray-500">Categories appear here once your products have them.</p>
        ) : (
          <>
            <ul className="space-y-1">
              {categories.map((cat, i) => (
                <li key={cat} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white py-1 pl-1 pr-3">
                  <MoveButtons index={i} count={categories.length} label={cat} onMove={(a, b) => set({ categoryOrder: move(categories, a, b) })} />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-gray-900">{cat}</span>
                  <span className="text-[11px] tabular-nums text-gray-400">{counts.get(cat) ?? 0}</span>
                </li>
              ))}
            </ul>
            {m.categoryOrder.length > 0 && <button type="button" onClick={() => set({ categoryOrder: [] })} className="text-xs font-medium text-gray-600 hover:underline">Back to A–Z order</button>}
          </>
        )}
      </PanelSection>
    </div>
  );
}
