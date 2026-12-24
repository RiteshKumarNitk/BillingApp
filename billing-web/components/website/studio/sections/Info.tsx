'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Phone, Mail, MapPin, MessageCircle, Clock, Navigation, Send, CheckCircle2 } from 'lucide-react';
import type {
  OffersSectionV2, AboutSectionV2, GallerySectionV2, HoursSectionV2, ContactSectionV2, LocationSectionV2, SocialSectionV2, DayKey, SiteContact,
} from '@/lib/website/studio/types';
import { DAYS } from '@/lib/website/studio/defaults';
import { getMapEmbedUrl } from '@/lib/website/directions';
import { useSite, SiteLink, digits, directionsUrl } from '../SiteContext';
import { SectionShell } from './Shell';
import { cn } from '@/lib/ui/cn';

// Simple brand glyphs (lucide-react no longer ships brand icons).
type IconProps = { className?: string };
const Instagram = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>
);
const Facebook = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z" /></svg>
);
const Youtube = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden><rect x="2.5" y="5" width="19" height="14" rx="4" /><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none" /></svg>
);
const Twitter = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className={className} aria-hidden><path d="M4 4l16 16M20 4L4 20" /></svg>
);

const DAY_LABEL: Record<DayKey, string> = { monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday' };

export function formatTime(t: string) {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  if (!m) return t;
  const h = Number(m[1]);
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m[2] === '00' ? '' : `:${m[2]}`} ${suffix}`;
}

function hoursText(hours: SiteContact['hours'], day: DayKey): string | null {
  const h = hours[day];
  if (!h) return null;
  if (h.closed) return 'Closed today';
  if (!h.open || !h.close) return null;
  return `Open today ${formatTime(h.open)} – ${formatTime(h.close)}`;
}

/** Today's day key, known only after mount (the server's clock and time zone are not the visitor's). */
export function useToday(): DayKey | null {
  const [day, setDay] = useState<DayKey | null>(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDay(DAYS[(new Date().getDay() + 6) % 7]));
    return () => cancelAnimationFrame(id);
  }, []);
  return day;
}

export function useTodayHours(hours: SiteContact['hours']): string | null {
  const day = useToday();
  return day ? hoursText(hours, day) : null;
}

export function hasHours(hours: SiteContact['hours']) {
  return DAYS.some((d) => hours[d] && (hours[d]!.closed || (hours[d]!.open && hours[d]!.close)));
}

export function Offers({ section }: { section: OffersSectionV2 }) {
  const { theme } = useSite();
  const items = section.data.items.filter((o) => o.title);
  if (!items.length) return null;
  const skin = theme.skin;
  return (
    <SectionShell section={section}>
      <div className={cn('grid gap-5', items.length === 1 ? 'md:grid-cols-1' : items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3')}>
        {items.map((o, i) => (
          <SiteLink key={o.id} page="menu"
            className={cn('group relative flex min-h-[220px] overflow-hidden rounded-[var(--site-radius-card)] text-left',
              skin === 'urban' ? cn('border-2 border-black/80 p-6', i % 3 === 0 ? 'bg-[var(--site-secondary)] text-[var(--site-on-secondary)]' : i % 3 === 1 ? 'bg-[var(--site-accent)] text-[var(--site-on-accent)]' : 'bg-[var(--site-surface)] text-[var(--site-text)]')
                : 's-card text-[var(--site-text)]')}>
            {o.imageUrl && skin !== 'urban' && (
              <>
                <img src={o.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/5" />
              </>
            )}
            {o.imageUrl && skin === 'urban' && <img src={o.imageUrl} alt="" loading="lazy" className="absolute -bottom-6 -right-6 h-40 w-40 rounded-full border-4 border-black/80 object-cover transition group-hover:rotate-6" />}
            <div className={cn('relative mt-auto max-w-[85%] p-6', o.imageUrl && skin !== 'urban' && 'text-white', skin === 'urban' && 'p-0')}>
              {o.badge && (
                <span className={cn('mb-3 inline-block px-3 py-1 text-[0.78em] font-bold uppercase tracking-wide',
                  skin === 'urban' ? '-rotate-2 bg-black text-white' : 'rounded-full bg-[var(--site-accent)] text-[var(--site-on-accent)]')}>{o.badge}</span>
              )}
              <h3 className={cn('s-heading leading-tight', skin === 'urban' ? 'text-[2.1em] uppercase' : 'text-[1.45em] font-semibold')}>{o.title}</h3>
              {o.description && <p className={cn('mt-2 text-[0.95em]', o.imageUrl && skin !== 'urban' ? 'text-white/85' : 's-muted')}>{o.description}</p>}
            </div>
          </SiteLink>
        ))}
      </div>
    </SectionShell>
  );
}

export function About({ section, standalone }: { section: AboutSectionV2; standalone?: boolean }) {
  const { theme } = useSite();
  const d = section.data;
  const paragraphs = d.body.split(/\n\s*\n/).filter(Boolean);
  const title = section.title || 'About us';
  const text = (
    <div>
      {theme.skin === 'royal' && <p className="s-eyebrow mb-4 text-[0.72em] uppercase tracking-[0.35em] text-[var(--site-primary)]">Since the beginning</p>}
      {theme.skin === 'minimal' ? <h2 className="mb-6 text-[0.8em] font-semibold uppercase tracking-[0.22em]">{title}</h2>
        : <h2 className={cn('s-heading mb-6 text-[clamp(2rem,4vw,3rem)] leading-tight', theme.skin === 'fresh' && 'font-semibold', theme.skin === 'urban' && 'uppercase')}>{title}</h2>}
      {theme.skin === 'heritage' && <div className={cn('s-ornament mb-6', d.layout !== 'centered' && 'mx-0')} aria-hidden />}
      <div className={cn('space-y-4 text-[1.04em] leading-relaxed', theme.skin === 'minimal' ? 'text-[1.25em] leading-snug' : 's-muted')}>
        {paragraphs.map((t, i) => <p key={i} className={cn(theme.skin === 'minimal' && i === 0 && 's-heading text-[1.35em]')}>{t}</p>)}
      </div>
      {!standalone && <SiteLink page="menu" className="s-btn mt-8">See the menu</SiteLink>}
    </div>
  );
  const Tag = standalone ? 'div' : 'section';
  const props = standalone ? {} : { id: 'about', 'data-spacing': section.spacing, className: cn('s-section scroll-mt-24', { default: '', alt: 's-bg-alt', primary: 's-bg-primary', dark: 's-bg-dark' }[section.background]) };
  if (d.layout === 'centered' || !d.imageUrl) {
    return (
      <Tag {...props}>
        <div className="mx-auto max-w-3xl px-6 text-center">
          {d.imageUrl && <img src={d.imageUrl} alt="" loading="lazy" className="s-frame mx-auto mb-10 aspect-[16/9] w-full rounded-[var(--site-radius-card)] object-cover" />}
          {text}
        </div>
      </Tag>
    );
  }
  return (
    <Tag {...props}>
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 md:grid-cols-2">
        <div className={cn('relative', d.layout === 'image-right' && 'md:order-2')}>
          <img src={d.imageUrl} alt="" loading="lazy" className={cn('aspect-[4/5] w-full object-cover', theme.skin === 'royal' ? 'ring-1 ring-[color-mix(in_srgb,var(--site-primary)_40%,transparent)] ring-offset-8 ring-offset-[var(--site-bg)]' : 'rounded-[var(--site-radius-card)]', theme.skin === 'cozy' && 'shadow-xl')} />
        </div>
        {text}
      </div>
    </Tag>
  );
}

export function Gallery({ section }: { section: GallerySectionV2 }) {
  const images = section.data.images.filter((i) => i.url);
  if (!images.length) return null;
  if (section.data.layout === 'strip') {
    return (
      <SectionShell section={section} wide>
        <div className="-mx-6 flex snap-x gap-4 overflow-x-auto px-6 pb-2">
          {images.map((img, i) => (
            <figure key={i} className="w-[78%] shrink-0 snap-start sm:w-[40%] lg:w-[30%]">
              <img src={img.url} alt={img.caption || ''} loading="lazy" className="aspect-[4/5] w-full rounded-[var(--site-radius-card)] object-cover" />
              {img.caption && <figcaption className="s-muted mt-2 text-[0.82em]">{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </SectionShell>
    );
  }
  if (section.data.layout === 'masonry') {
    return (
      <SectionShell section={section} wide>
        <div className="columns-2 gap-4 md:columns-3 [&>figure]:mb-4">
          {images.map((img, i) => (
            <figure key={i} className="break-inside-avoid">
              <img src={img.url} alt={img.caption || ''} loading="lazy" className={cn('w-full rounded-[var(--site-radius-card)] object-cover', i % 3 === 0 ? 'aspect-[3/4]' : i % 3 === 1 ? 'aspect-square' : 'aspect-[4/3]')} />
              {img.caption && <figcaption className="s-muted mt-2 text-[0.82em]">{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </SectionShell>
    );
  }
  return (
    <SectionShell section={section} wide>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {images.map((img, i) => (
          <figure key={i} className={cn('relative overflow-hidden rounded-[var(--site-radius-card)]', i === 0 && images.length > 3 && 'col-span-2 row-span-2')}>
            <img src={img.url} alt={img.caption || ''} loading="lazy" className="aspect-square h-full w-full object-cover" />
            {img.caption && <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-[0.8em] text-white">{img.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </SectionShell>
  );
}

export function HoursTable({ compact }: { compact?: boolean }) {
  const { config } = useSite();
  const today = useToday();
  const hours = config.contact.hours;
  return (
    <dl className={cn('divide-y divide-[var(--site-line)]', compact ? 'text-[0.9em]' : 'text-[1em]')}>
      {DAYS.map((d) => {
        const h = hours[d];
        const value = !h ? '—' : h.closed ? 'Closed' : h.open && h.close ? `${formatTime(h.open)} – ${formatTime(h.close)}` : '—';
        return (
          <div key={d} className={cn('flex justify-between gap-6 py-2.5', today === d && 'font-semibold text-[var(--site-primary)]')}>
            <dt>{DAY_LABEL[d]}{today === d && <span className="ml-2 text-[0.75em] uppercase tracking-wide">Today</span>}</dt>
            <dd className={cn(h?.closed && 's-muted')}>{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export function Hours({ section }: { section: HoursSectionV2 }) {
  const { config } = useSite();
  if (!hasHours(config.contact.hours)) return null;
  return (
    <SectionShell section={section} align="center">
      <div className="s-card mx-auto max-w-md px-6 py-4 text-[var(--site-text)]"><HoursTable /></div>
    </SectionShell>
  );
}

export function ContactCards() {
  const { config, data } = useSite();
  const c = config.contact;
  const maps = directionsUrl(config, data);
  const wa = digits(c.whatsapp).replace(/^\+/, '');
  const items = [
    c.phone && { icon: Phone, label: 'Call', value: c.phone, href: `tel:${digits(c.phone)}` },
    wa && { icon: MessageCircle, label: 'WhatsApp', value: c.whatsapp, href: `https://wa.me/${wa.length === 10 ? `91${wa}` : wa}` },
    c.email && { icon: Mail, label: 'Email', value: c.email, href: `mailto:${c.email}` },
    c.address && { icon: MapPin, label: 'Address', value: c.address, href: maps },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href: string | null }[];
  if (!items.length) return null;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
      {items.map(({ icon: Icon, label, value, href }) => (
        <a key={label} href={href || undefined} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="s-card flex min-w-0 items-start gap-4 p-5 text-[var(--site-text)] transition hover:-translate-y-0.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--site-radius-btn)] bg-[var(--site-primary)] text-[var(--site-on-primary)]"><Icon className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block text-[0.75em] font-semibold uppercase tracking-wide text-[var(--site-muted)]">{label}</span>
            <span className="mt-0.5 block font-medium [overflow-wrap:anywhere]">{value}</span>
          </span>
        </a>
      ))}
    </div>
  );
}

export function ContactForm() {
  const { data, mode } = useSite();
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  const disabled = mode !== 'live';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/website/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: data.tenantId, ...form, phone: form.phone || undefined, source: 'website' }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not send your message.');
      setState('sent');
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Could not send your message.');
    }
  };

  if (state === 'sent') {
    return (
      <div className="s-card flex flex-col items-center gap-3 p-8 text-center text-[var(--site-text)]" role="status">
        <CheckCircle2 className="h-10 w-10 text-[var(--site-primary)]" />
        <p className="s-heading text-[1.3em] font-semibold">Message sent</p>
        <p className="text-[var(--site-muted)]">Thanks! We will get back to you soon.</p>
      </div>
    );
  }
  const input = 'w-full rounded-[var(--site-radius)] border border-[var(--site-line)] bg-[var(--site-bg)] px-4 py-3 text-[var(--site-text)] placeholder:text-[var(--site-muted)] focus:border-[var(--site-primary)] focus:outline-none';
  return (
    <form onSubmit={submit} className="s-card min-w-0 space-y-3 p-6 text-[var(--site-text)]" aria-label="Contact form">
      {disabled && <p className="rounded-[var(--site-radius)] bg-[var(--site-alt)] px-3 py-2 text-[0.85em] text-[var(--site-muted)]">Preview — messages are not sent from here.</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block min-w-0"><span className="sr-only">Your name</span><input required maxLength={200} placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} /></label>
        <label className="block min-w-0"><span className="sr-only">Email</span><input required type="email" maxLength={200} placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} /></label>
      </div>
      <label className="block"><span className="sr-only">Phone (optional)</span><input type="tel" maxLength={50} placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={input} /></label>
      <label className="block"><span className="sr-only">Message</span><textarea required maxLength={5000} rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={input} /></label>
      {state === 'error' && <p className="text-[0.85em] text-red-600" role="alert">{error}</p>}
      <button type="submit" disabled={disabled || state === 'sending'} className="s-btn w-full disabled:opacity-60">
        <Send className="h-4 w-4" />{state === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}

export function Contact({ section }: { section: ContactSectionV2 }) {
  return (
    <SectionShell section={section}>
      <div className={cn('grid grid-cols-1 gap-8', section.data.showForm && 'lg:grid-cols-2')}>
        <ContactCards />
        {section.data.showForm && <ContactForm />}
      </div>
    </SectionShell>
  );
}

export function MapEmbed({ className }: { className?: string }) {
  const { config, data } = useSite();
  const src = getMapEmbedUrl({ latitude: data.latitude, longitude: data.longitude, address: config.contact.address || data.address, name: config.brand.siteName || data.name });
  if (!config.contact.address && data.latitude == null && !data.address) return null;
  return <iframe src={src} title="Map" loading="lazy" className={cn('h-full w-full border-0', className)} referrerPolicy="no-referrer-when-downgrade" />;
}

export function Location({ section }: { section: LocationSectionV2 }) {
  const { config, data } = useSite();
  const maps = directionsUrl(config, data);
  if (!config.contact.address && data.latitude == null && !data.address) return null;
  return (
    <SectionShell section={section} wide>
      <div className="grid overflow-hidden rounded-[var(--site-radius-card)] border border-[var(--site-line)] md:grid-cols-[1fr_2fr]">
        <div className="flex flex-col justify-center gap-4 bg-[var(--site-surface)] p-8 text-[var(--site-text)]">
          <MapPin className="h-6 w-6 text-[var(--site-primary)]" />
          <p className="s-heading text-[1.4em] font-semibold">{config.brand.siteName || data.name}</p>
          <p className="text-[var(--site-muted)]">{config.contact.address || data.address}</p>
          {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="s-btn self-start"><Navigation className="h-4 w-4" />Get directions</a>}
        </div>
        <div className="aspect-[16/10] md:aspect-auto md:min-h-[360px]"><MapEmbed /></div>
      </div>
    </SectionShell>
  );
}

export function SocialIcons({ className }: { className?: string }) {
  const { config } = useSite();
  const s = config.contact.socialLinks;
  const links = [
    s.instagram && { icon: Instagram, label: 'Instagram', href: s.instagram },
    s.facebook && { icon: Facebook, label: 'Facebook', href: s.facebook },
    s.youtube && { icon: Youtube, label: 'YouTube', href: s.youtube },
    s.twitter && { icon: Twitter, label: 'X (Twitter)', href: s.twitter },
  ].filter(Boolean) as { icon: typeof Instagram; label: string; href: string }[];
  if (!links.length) return null;
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {links.map(({ icon: Icon, label, href }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-current/25 transition hover:bg-current/10">
          <Icon className="h-[18px] w-[18px]" />
        </a>
      ))}
    </div>
  );
}

export function Social({ section }: { section: SocialSectionV2 }) {
  const { config } = useSite();
  const s = config.contact.socialLinks;
  if (!s.instagram && !s.facebook && !s.youtube && !s.twitter) return null;
  return (
    <SectionShell section={section} align="center">
      <SocialIcons className="justify-center" />
    </SectionShell>
  );
}

export function HoursInline() {
  const { config } = useSite();
  const text = useTodayHours(config.contact.hours);
  if (!text) return null;
  return <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{text}</span>;
}
