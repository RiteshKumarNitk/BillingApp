'use client';

import { Copy } from 'lucide-react';
import type { SiteContact, DayKey, DayHours, AboutSectionV2 } from '@/lib/website/studio/types';
import { DAYS } from '@/lib/website/studio/defaults';
import { PanelSection, TextInput, TextArea, Toggle, Notice } from '../controls';
import { updateSection, withData, type PanelProps } from '../shared';
import { cn } from '@/lib/ui/cn';

const DAY_LABEL: Record<DayKey, string> = { monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday' };
const URL_HINT = 'Paste the full link, starting with https://';

function isLink(v: string) {
  if (!v) return true;
  try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

export default function ContentPanel({ config, update, data, demo }: PanelProps) {
  const c = config.contact;
  const set = (patch: Partial<SiteContact>) => update((x) => ({ ...x, contact: { ...x.contact, ...patch } }));
  const setDay = (day: DayKey, patch: Partial<DayHours>) => update((x) => {
    const current = x.contact.hours[day] ?? { closed: false, open: '09:00', close: '22:00' };
    return { ...x, contact: { ...x.contact, hours: { ...x.contact.hours, [day]: { ...current, ...patch } } } };
  });
  const copyMonday = () => update((x) => {
    const mon = x.contact.hours.monday ?? { closed: false, open: '09:00', close: '22:00' };
    return { ...x, contact: { ...x.contact, hours: Object.fromEntries(DAYS.map((d) => [d, { ...mon }])) } };
  });
  const about = config.sections.find((s) => s.type === 'about') as AboutSectionV2 | undefined;
  const fullAddress = [data.address, data.city].filter(Boolean).join(', ');
  const canFill = !demo && ((data.phone && !c.phone) || (data.email && !c.email) || (fullAddress && !c.address));
  const emailOk = !c.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email);

  return (
    <div>
      <PanelSection title="Contact details" description="Shown on the Contact page, in the footer and behind the Call / WhatsApp / Directions buttons.">
        {canFill && (
          <button type="button" onClick={() => set({ phone: c.phone || data.phone || '', email: c.email || data.email || '', address: c.address || fullAddress })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Copy className="h-3.5 w-3.5" aria-hidden /> Fill in from my business details
          </button>
        )}
        <TextArea label="Address" rows={2} value={c.address} maxLength={400} onChange={(v) => set({ address: v })} />
        <div className="grid grid-cols-2 gap-2.5">
          <TextInput label="Phone" type="tel" value={c.phone} maxLength={40} placeholder="+91 98765 43210" onChange={(v) => set({ phone: v })} />
          <TextInput label="WhatsApp" type="tel" value={c.whatsapp} maxLength={40} placeholder="Same as phone" onChange={(v) => set({ whatsapp: v })} />
        </div>
        <TextInput label="Email" type="email" value={c.email} maxLength={200} onChange={(v) => set({ email: v.trim() })} hint={emailOk ? undefined : 'This email looks incomplete.'} />
        <TextInput label="Google Maps link" type="url" value={c.mapsLink} maxLength={2000} placeholder="https://maps.app.goo.gl/…" hint={isLink(c.mapsLink) ? 'Used for the map and the Directions button. Without it, your address is used.' : URL_HINT} onChange={(v) => set({ mapsLink: v.trim() })} />
      </PanelSection>

      <PanelSection title="Opening hours" description="Visitors see today’s timings highlighted."
        action={<button type="button" onClick={copyMonday} className="rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100">Copy Monday to all</button>}>
        <ul className="space-y-1.5">
          {DAYS.map((d) => {
            const h = c.hours[d];
            const closed = h?.closed ?? false;
            return (
              <li key={d} className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-[13px] text-gray-700">{DAY_LABEL[d]}</span>
                <input type="time" aria-label={`${DAY_LABEL[d]} opening time`} value={h?.open ?? ''} disabled={closed} onChange={(e) => setDay(d, { open: e.target.value })}
                  className={cn('h-8 min-w-0 flex-1 rounded-md border border-gray-300 px-1.5 text-xs outline-none focus:border-primary-500', closed && 'opacity-40')} />
                <span className="text-xs text-gray-400">to</span>
                <input type="time" aria-label={`${DAY_LABEL[d]} closing time`} value={h?.close ?? ''} disabled={closed} onChange={(e) => setDay(d, { close: e.target.value })}
                  className={cn('h-8 min-w-0 flex-1 rounded-md border border-gray-300 px-1.5 text-xs outline-none focus:border-primary-500', closed && 'opacity-40')} />
                <label className="flex shrink-0 items-center gap-1 text-[11px] text-gray-600">
                  <input type="checkbox" checked={closed} onChange={(e) => setDay(d, { closed: e.target.checked })} className="h-3.5 w-3.5 rounded border-gray-300 text-primary-600" /> Closed
                </label>
              </li>
            );
          })}
        </ul>
        {DAYS.every((d) => !c.hours[d]) && <Notice tone="info">No hours yet: the Opening hours section stays hidden until you add them.</Notice>}
      </PanelSection>

      <PanelSection title="Social links" description="Only the links you add are shown.">
        {(['instagram', 'facebook', 'youtube', 'twitter'] as const).map((k) => (
          <TextInput key={k} label={k === 'twitter' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1)} type="url" value={c.socialLinks[k]} maxLength={2000}
            placeholder={`https://${k === 'twitter' ? 'x' : k}.com/yourpage`} hint={isLink(c.socialLinks[k]) ? undefined : URL_HINT}
            onChange={(v) => set({ socialLinks: { ...c.socialLinks, [k]: v.trim() } })} />
        ))}
      </PanelSection>

      {about && (
        <PanelSection title="About your restaurant" description="Used in the About section and on the About page.">
          <TextArea label="Your story" rows={6} value={about.data.body} maxLength={3000} placeholder={data.aboutText || ''}
            onChange={(v) => update((x) => updateSection(x, about.id, (s) => withData(s as AboutSectionV2, { body: v })))} />
          <Toggle label="Show the About page" checked={config.pages.about} onChange={(v) => update((x) => ({ ...x, pages: { ...x.pages, about: v } }))} />
        </PanelSection>
      )}
    </div>
  );
}
