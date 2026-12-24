'use client';

import { Plus, Trash2, Eye, EyeOff, Info } from 'lucide-react';
import type { OffersSectionV2, OfferItem } from '@/lib/website/studio/types';
import { defaultSection, newSectionId } from '@/lib/website/studio/defaults';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { PanelSection, TextInput, TextArea, ImageField, MoveButtons, move, Notice } from '../controls';
import { updateSection, withData, type PanelProps } from '../shared';

export default function OffersPanel({ config, update, data, focusSection }: PanelProps & { focusSection: (id: string) => void }) {
  const offers = config.sections.find((s) => s.type === 'offers') as OffersSectionV2 | undefined;
  const announcement = config.header.announcement;

  const setItems = (items: OfferItem[]) => offers && update((c) => updateSection(c, offers.id, (s) => withData(s as OffersSectionV2, { items })));
  const setItem = (i: number, patch: Partial<OfferItem>) => offers && setItems(offers.data.items.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <div>
      <PanelSection title="Announcement bar" description="One line above your header on every page, e.g. a festival offer or new timings.">
        <TextInput label="Announcement" value={announcement} maxLength={140} placeholder="Weekend brunch 9 am – 1 pm" hint="Leave empty to hide it."
          onChange={(v) => update((c) => ({ ...c, header: { ...c.header, announcement: v } }))} />
      </PanelSection>

      <PanelSection title="Offers on your homepage" description="Up to 6 offer cards."
        action={offers && (
          <button type="button" onClick={() => { update((c) => updateSection(c, offers.id, (s) => ({ ...s, visible: !s.visible }))); focusSection(offers.id); }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100">
            {offers.visible ? <><Eye className="h-3.5 w-3.5" aria-hidden /> Shown</> : <><EyeOff className="h-3.5 w-3.5" aria-hidden /> Hidden</>}
          </button>
        )}>
        <Notice tone="info" icon={<Info className="h-4 w-4" aria-hidden />}>
          Offers here are shown as information. Online orders are charged at menu prices, so honour an offer by applying the discount at billing.
        </Notice>
        {!offers ? (
          <button type="button" onClick={() => {
            const s = { ...defaultSection('offers', getStudioTheme(config.theme), { name: config.brand.siteName || data.name }), visible: true };
            update((c) => ({ ...c, sections: [...c.sections, s] }));
            focusSection(s.id);
          }} className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800">
            <Plus className="h-3.5 w-3.5" aria-hidden /> Add an offers section
          </button>
        ) : (
          <>
            <TextInput label="Section title" value={offers.title} maxLength={120} onChange={(v) => update((c) => updateSection(c, offers.id, (s) => ({ ...s, title: v })))} />
            <ul className="space-y-3">
              {offers.data.items.map((o, i) => (
                <li key={o.id} className="flex gap-2 rounded-xl border border-gray-200 p-3">
                  <MoveButtons index={i} count={offers.data.items.length} label={o.title || `offer ${i + 1}`} onMove={(a, b) => setItems(move(offers.data.items, a, b))} />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="grid grid-cols-[1fr_7rem] gap-2">
                      <TextInput label="Offer" value={o.title} maxLength={80} placeholder="2 coffees for ₹249" onChange={(v) => setItem(i, { title: v })} />
                      <TextInput label="Badge" value={o.badge} maxLength={24} placeholder="Weekdays" onChange={(v) => setItem(i, { badge: v })} />
                    </div>
                    <TextArea label="Details" rows={2} value={o.description} maxLength={240} onChange={(v) => setItem(i, { description: v })} />
                    <ImageField label="Photo (optional)" value={o.imageUrl} onChange={(v) => setItem(i, { imageUrl: v })} />
                  </div>
                  <button type="button" onClick={() => setItems(offers.data.items.filter((_, j) => j !== i))} aria-label={`Remove ${o.title || 'offer'}`} className="self-start rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            {offers.data.items.length < 6 && (
              <button type="button" onClick={() => { setItems([...offers.data.items, { id: newSectionId('offer'), title: '', description: '', badge: '', imageUrl: '' }]); focusSection(offers.id); }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:border-gray-400 hover:bg-gray-50">
                <Plus className="h-3.5 w-3.5" aria-hidden /> Add offer
              </button>
            )}
            {offers.data.items.length === 0 && <p className="text-xs text-gray-500">The section stays hidden on your website until it has at least one offer.</p>}
          </>
        )}
      </PanelSection>
    </div>
  );
}
