'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu as MenuIcon, X, ShoppingBag, Phone, MapPin, Mail } from 'lucide-react';
import type { SitePage } from '@/lib/website/studio/types';
import { useCart } from '@/components/website/CartContext';
import { useSite, SiteLink, digits, directionsUrl } from './SiteContext';
import { SocialIcons, HoursInline, formatTime } from './sections/Info';
import { DAYS } from '@/lib/website/studio/defaults';
import { cn } from '@/lib/ui/cn';

// Site header (six layouts) and footer (five layouts). The Order button and the Menu link are the
// path to checkout, so the header never ends up with neither: hiding the nav keeps the Order button.

const YEAR = new Date().getFullYear();

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return scrolled;
}

function Brand({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const { config, data, theme } = useSite();
  const logo = config.brand.logoUrl || data.logoUrl;
  const name = config.brand.siteName || data.name;
  const showName = config.header.showName || !logo;
  const text = {
    royal: 's-heading tracking-[0.06em] uppercase sm:tracking-[0.12em]',
    cozy: 's-heading font-semibold',
    urban: 's-heading uppercase tracking-wide',
    fresh: 's-heading font-semibold tracking-tight',
    heritage: 's-heading tracking-wide',
    minimal: 'font-semibold uppercase tracking-[0.16em] sm:tracking-[0.3em]',
  }[theme.skin];
  // Smaller on phones so a typical cafe name fits beside the cart and menu buttons.
  const sz = theme.skin === 'urban'
    ? { sm: 'text-[1.6em]', md: 'text-[1.6em] sm:text-[1.9em]', lg: 'text-[1.9em] md:text-[2.4em]' }[size]
    : theme.skin === 'minimal' ? { sm: 'text-[0.85em]', md: 'text-[0.85em] sm:text-[0.9em]', lg: 'text-[1em]' }[size]
      : { sm: 'text-[1.15em]', md: 'text-[1.15em] sm:text-[1.35em]', lg: 'text-[1.4em] md:text-[1.9em]' }[size];
  return (
    <SiteLink page="home" className={cn('flex min-w-0 items-center gap-3', className)} ariaLabel={`${name} home`}>
      {logo && <img src={logo} alt={showName ? '' : name} className={cn('w-auto object-contain', size === 'lg' ? 'h-14' : 'h-10')} />}
      {showName && <span className={cn('truncate leading-none', text, sz)}>{name}</span>}
    </SiteLink>
  );
}

function useLinks() {
  const { config } = useSite();
  const links: { page: SitePage; label: string }[] = [
    { page: 'home', label: 'Home' },
    { page: 'menu', label: 'Menu' },
    ...(config.pages.about ? [{ page: 'about' as const, label: 'About' }] : []),
    ...(config.pages.contact ? [{ page: 'contact' as const, label: 'Contact' }] : []),
  ];
  return links;
}

function CartButton({ variant = 'icon' }: { variant?: 'icon' | 'text' }) {
  const { cartCount, setShowCart } = useCart();
  if (variant === 'text') {
    return <button type="button" onClick={() => setShowCart(true)} className="text-[0.78em] font-semibold uppercase tracking-[0.18em]">Cart ({cartCount})</button>;
  }
  return (
    <button type="button" onClick={() => setShowCart(true)} className="relative flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-current/10" aria-label={cartCount === 1 ? 'Open cart, 1 item' : `Open cart, ${cartCount} items`}>
      <ShoppingBag className="h-5 w-5" />
      {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--site-accent)] px-1 text-[10px] font-bold text-[var(--site-on-accent)]">{cartCount}</span>}
    </button>
  );
}

function OrderButton({ className }: { className?: string }) {
  const { config } = useSite();
  const { cartCount } = useCart();
  return (
    <SiteLink page="menu" className={cn('s-btn !py-2.5 text-[0.9em]', className)}>
      {config.header.orderButtonText || 'Order now'}
      {cartCount > 0 && <span className="rounded-full bg-black/15 px-1.5 text-[0.8em]">{cartCount}</span>}
    </SiteLink>
  );
}

export function SiteHeader() {
  const { config, data, page, theme } = useSite();
  const h = config.header;
  const links = useLinks();
  const scrolled = useScrolled();
  const [open, setOpen] = useState(false);
  const showOrder = h.showOrderButton || !h.showNav;
  const firstHero = config.sections.find((s) => s.visible);
  const overHero = page === 'home' && h.background === 'transparent' && firstHero?.type === 'hero' && (firstHero.data.layout === 'cinematic' || firstHero.data.layout === 'banner');
  const clear = overHero && !scrolled && !open;
  const tone = clear ? 'bg-transparent text-white' : h.background === 'primary' || h.layout === 'bar' ? 'bg-[var(--site-primary)] text-[var(--site-on-primary)] shadow-sm' : 'bg-[color-mix(in_srgb,var(--site-bg)_94%,transparent)] text-[var(--site-text)] backdrop-blur-md';
  const linkCls = (p: SitePage) => cn('relative py-1 transition hover:opacity-100', page === p ? 'opacity-100' : 'opacity-75',
    theme.skin === 'minimal' ? 'text-[0.75em] font-semibold uppercase tracking-[0.2em]' : theme.skin === 'royal' ? 'text-[0.78em] uppercase tracking-[0.22em]' : theme.skin === 'urban' ? 's-heading text-[1.3em] uppercase tracking-wide' : 'text-[0.95em] font-medium',
    page === p && theme.skin !== 'urban' && 'after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:bg-current');
  const nav = (items = links) => h.showNav && items.map((l) => <SiteLink key={l.page} page={l.page} current={page === l.page} className={linkCls(l.page)}>{l.label}</SiteLink>);
  const contactBtn = h.showContactButton && (config.contact.phone
    ? <a href={`tel:${digits(config.contact.phone)}`} className="hidden items-center gap-2 text-[0.88em] font-medium opacity-90 hover:opacity-100 lg:inline-flex"><Phone className="h-4 w-4" />{config.contact.phone}</a>
    : <SiteLink page="contact" className="hidden text-[0.88em] font-medium lg:inline">Contact</SiteLink>);
  const burger = (
    <button type="button" onClick={() => setOpen(!open)} className="flex h-10 w-10 items-center justify-center md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
      {open ? <X className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
    </button>
  );

  let bar: React.ReactNode;
  if (h.layout === 'centered') {
    const half = Math.ceil(links.length / 2);
    bar = (
      <div className="mx-auto grid h-20 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-6">
        <div className="flex items-center gap-7">{burger}<nav className="hidden items-center gap-7 md:flex" aria-label="Main">{nav(links.slice(0, half))}</nav></div>
        <Brand size="md" className="justify-center" />
        <div className="flex items-center justify-end gap-6">
          <nav className="hidden items-center gap-7 md:flex" aria-label="More">{nav(links.slice(half))}</nav>
          {showOrder && <OrderButton className="hidden lg:inline-flex" />}
          <CartButton />
        </div>
      </div>
    );
  } else if (h.layout === 'bar') {
    bar = (
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Brand size="md" />
        <nav className="ml-6 hidden items-center gap-6 md:flex" aria-label="Main">{nav()}</nav>
        <div className="ml-auto flex items-center gap-2">
          {contactBtn}
          <CartButton />
          {showOrder && <OrderButton className="hidden !bg-[var(--site-secondary)] !text-[var(--site-on-secondary)] uppercase sm:inline-flex" />}
          {burger}
        </div>
      </div>
    );
  } else if (h.layout === 'stacked') {
    bar = (
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex h-20 items-center justify-between gap-4 md:h-24 md:justify-center">
          <div className="md:hidden">{burger}</div>
          <Brand size="lg" className="md:justify-center" />
          <div className="md:hidden"><CartButton /></div>
        </div>
        <div className="hidden items-center justify-center gap-8 border-t border-current/15 py-3 md:flex">
          <nav className="flex items-center gap-8" aria-label="Main">{nav()}</nav>
          <span className="h-4 w-px bg-current/25" aria-hidden />
          <CartButton />
          {showOrder && <OrderButton />}
        </div>
      </div>
    );
  } else if (h.layout === 'editorial') {
    bar = (
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 border-b border-current/80 px-6">
        <Brand size="md" />
        <div className="flex shrink-0 items-center gap-2 sm:gap-8">
          <nav className="hidden items-center gap-8 md:flex" aria-label="Main">{nav()}</nav>
          {showOrder && <SiteLink page="menu" className="hidden text-[0.75em] font-semibold uppercase tracking-[0.2em] underline underline-offset-4 sm:inline">{h.orderButtonText || 'Order'}</SiteLink>}
          <span className="hidden sm:inline"><CartButton variant="text" /></span>
          <span className="sm:hidden"><CartButton /></span>
          {burger}
        </div>
      </div>
    );
  } else {
    // classic / airy
    const airy = h.layout === 'airy';
    bar = (
      <div className={cn('mx-auto flex max-w-7xl items-center gap-6 px-6', airy ? 'h-24' : 'h-20')}>
        <Brand size="md" />
        <nav className={cn('hidden items-center md:flex', airy ? 'ml-auto gap-9' : 'mx-auto gap-7')} aria-label="Main">{nav()}</nav>
        <div className={cn('flex items-center gap-2', !airy && 'ml-auto md:ml-0', airy && 'ml-auto md:ml-4')}>
          {contactBtn}
          <CartButton />
          {showOrder && <OrderButton className="hidden sm:inline-flex" />}
          {burger}
        </div>
      </div>
    );
  }

  return (
    <header className={cn('z-40 w-full transition-colors duration-300', h.sticky ? 'sticky top-0' : 'relative', tone)} data-header={h.layout}>
      {h.announcement && !clear && (
        <div className={cn('px-4 py-2 text-center text-[0.8em] font-semibold', h.layout === 'bar' ? 'bg-[var(--site-secondary)] text-[var(--site-on-secondary)] uppercase tracking-wide' : 'bg-[var(--site-dark)] text-[var(--site-on-dark)]')}>{h.announcement}</div>
      )}
      {h.layout === 'stacked' && !clear && (config.contact.phone || config.contact.address) && (
        <div className="hidden bg-[var(--site-primary)] text-[var(--site-on-primary)] md:block">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-6 py-1.5 text-[0.78em]">
            {config.contact.phone && <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{config.contact.phone}</span>}
            <HoursInline />
            {config.contact.address && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{config.contact.address.split(',').slice(0, 2).join(',')}</span>}
          </div>
        </div>
      )}
      {bar}
      {open && (
        <div className="border-t border-current/15 bg-[var(--site-bg)] text-[var(--site-text)] md:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-6 py-4" aria-label="Mobile">
            {links.map((l) => <SiteLink key={l.page} page={l.page} current={page === l.page} onClick={() => setOpen(false)} className={cn('border-b border-[var(--site-line)] py-3 text-[1.05em] font-medium', page === l.page && 'text-[var(--site-primary)]')}>{l.label}</SiteLink>)}
            {showOrder && <SiteLink page="menu" onClick={() => setOpen(false)} className="s-btn mt-4 w-full">{h.orderButtonText || 'Order now'}</SiteLink>}
            {config.contact.phone && <a href={`tel:${digits(config.contact.phone)}`} className="mt-3 inline-flex items-center justify-center gap-2 py-2 text-[0.95em] text-[var(--site-muted)]"><Phone className="h-4 w-4" />{config.contact.phone}</a>}
          </nav>
        </div>
      )}
      <span className="sr-only">{data.name}</span>
    </header>
  );
}

export function SiteFooter() {
  const { config, data, theme } = useSite();
  const f = config.footer;
  const links = useLinks();
  const name = config.brand.siteName || data.name;
  const logo = config.brand.logoUrl || data.logoUrl;
  const c = config.contact;
  const maps = directionsUrl(config, data);
  const copyright = f.copyright || `© ${YEAR} ${name}. All rights reserved.`;
  const bg = { dark: 'bg-[var(--site-dark)] text-[var(--site-on-dark)]', primary: 'bg-[var(--site-primary)] text-[var(--site-on-primary)]', surface: 'bg-[var(--site-surface)] text-[var(--site-text)] border-t border-[var(--site-line)]' }[f.background];
  const hoursRows = DAYS.filter((d) => c.hours[d]);
  const contactList = (
    <ul className="space-y-2.5 text-[0.92em] opacity-85">
      {f.showAddress && c.address && <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span>{c.address}</span></li>}
      {f.showPhone && c.phone && <li><a href={`tel:${digits(c.phone)}`} className="flex gap-2.5 hover:underline"><Phone className="mt-0.5 h-4 w-4 shrink-0" />{c.phone}</a></li>}
      {f.showEmail && c.email && <li><a href={`mailto:${c.email}`} className="flex gap-2.5 break-all hover:underline"><Mail className="mt-0.5 h-4 w-4 shrink-0" />{c.email}</a></li>}
      {f.showMapLink && maps && <li><a href={maps} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Get directions</a></li>}
    </ul>
  );
  const hoursList = f.showHours && hoursRows.length > 0 && (
    <ul className="space-y-1.5 text-[0.9em] opacity-85">
      {hoursRows.map((d) => {
        const h = c.hours[d]!;
        return <li key={d} className="flex justify-between gap-6"><span className="capitalize">{d.slice(0, 3)}</span><span>{h.closed ? 'Closed' : h.open && h.close ? `${formatTime(h.open)} – ${formatTime(h.close)}` : '—'}</span></li>;
      })}
    </ul>
  );
  const nav = <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[0.92em]" aria-label="Footer">{links.map((l) => <SiteLink key={l.page} page={l.page} className="opacity-85 hover:opacity-100 hover:underline">{l.label}</SiteLink>)}</nav>;
  // New tab: keeps the cafe's visitors (and the editor's preview frame) on the cafe's site.
  const credit = <Link href="/" target="_blank" rel="noopener" className="opacity-60 hover:opacity-100">Website by CafeOS</Link>;
  const title = (t: string) => <h3 className={cn('mb-4 text-[0.75em] font-semibold uppercase tracking-[0.2em]', theme.skin === 'royal' && 'text-[var(--site-primary)]')}>{t}</h3>;

  if (f.layout === 'centered') {
    return (
      <footer className={cn('px-6 py-16 text-center', bg)}>
        {f.showLogo && logo ? <img src={logo} alt={name} className="mx-auto mb-4 h-14 w-auto" /> : <p className="s-heading text-[2em]">{name}</p>}
        {config.brand.tagline && <p className="mt-2 opacity-75">{config.brand.tagline}</p>}
        {theme.skin === 'heritage' && <div className="s-ornament my-6 opacity-70" aria-hidden />}
        <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-x-8 gap-y-2 text-[0.92em] opacity-85">
          {f.showAddress && c.address && <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" />{c.address}</span>}
          {f.showPhone && c.phone && <a href={`tel:${digits(c.phone)}`} className="inline-flex items-center gap-2 hover:underline"><Phone className="h-4 w-4" />{c.phone}</a>}
          {f.showEmail && c.email && <a href={`mailto:${c.email}`} className="inline-flex items-center gap-2 hover:underline"><Mail className="h-4 w-4" />{c.email}</a>}
        </div>
        <div className="mt-6 flex justify-center">{nav}</div>
        {f.showSocial && <SocialIcons className="mt-6 justify-center" />}
        <div className="mx-auto mt-10 flex max-w-5xl flex-wrap items-center justify-center gap-4 border-t border-current/15 pt-6 text-[0.8em] opacity-80"><span>{copyright}</span><span aria-hidden>·</span>{credit}</div>
      </footer>
    );
  }
  if (f.layout === 'bold') {
    return (
      <footer className={cn('px-6 pb-8 pt-16', bg)}>
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b-2 border-current/30 pb-10">
            <p className="s-heading text-[clamp(3rem,8vw,6rem)] uppercase leading-[0.85]">{name}</p>
            <SiteLink page="menu" className="s-btn !bg-[var(--site-secondary)] !px-8 !py-4 text-[1.05em] uppercase !text-[var(--site-on-secondary)]">{config.header.orderButtonText || 'Order now'}</SiteLink>
          </div>
          <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>{title('Visit')}{contactList}</div>
            {hoursList && <div>{title('Hours')}{hoursList}</div>}
            <div>{title('Explore')}{nav}</div>
            {f.showSocial && <div>{title('Follow')}<SocialIcons /></div>}
          </div>
          <div className="flex flex-wrap justify-between gap-4 text-[0.8em] opacity-80"><span>{copyright}</span>{credit}</div>
        </div>
      </footer>
    );
  }
  if (f.layout === 'minimal') {
    return (
      <footer className={cn('px-6 py-10', bg)}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6">
          <p className="s-heading text-[1.3em] font-semibold">{name}</p>
          {nav}
          {f.showSocial && <SocialIcons />}
        </div>
        <div className="mx-auto mt-6 flex max-w-7xl flex-wrap justify-between gap-4 border-t border-current/10 pt-6 text-[0.82em] opacity-75">
          <span>{[f.showAddress && c.address, f.showPhone && c.phone, f.showEmail && c.email].filter(Boolean).join(' · ')}</span>
          <span className="flex gap-4"><span>{copyright}</span>{credit}</span>
        </div>
      </footer>
    );
  }
  if (f.layout === 'editorial') {
    return (
      <footer className={cn('px-6 pb-8 pt-14', bg)}>
        <div className="mx-auto max-w-7xl">
          <p className="s-heading break-words text-[clamp(3rem,11vw,9rem)] leading-[0.9] tracking-[-0.02em]">{name}</p>
          <div className="mt-10 grid gap-8 border-t border-current pt-6 text-[0.9em] sm:grid-cols-2 lg:grid-cols-4">
            <div>{title('Address')}{contactList}</div>
            {hoursList && <div>{title('Hours')}{hoursList}</div>}
            <div>{title('Pages')}{nav}</div>
            {f.showSocial && <div>{title('Elsewhere')}<SocialIcons /></div>}
          </div>
          <div className="mt-10 flex flex-wrap justify-between gap-4 text-[0.75em] uppercase tracking-[0.16em] opacity-70"><span>{copyright}</span>{credit}</div>
        </div>
      </footer>
    );
  }
  // columns
  return (
    <footer className={cn('px-6 pb-8 pt-16', bg)}>
      <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          {f.showLogo && logo ? <img src={logo} alt={name} className="mb-4 h-12 w-auto" /> : <p className="s-heading text-[1.7em] tracking-wide">{name}</p>}
          {config.brand.tagline && <p className="mt-3 max-w-xs opacity-75">{config.brand.tagline}</p>}
          {f.showSocial && <SocialIcons className="mt-6" />}
        </div>
        <div>{title('Visit us')}{contactList}</div>
        {hoursList ? <div>{title('Hours')}{hoursList}</div> : <div />}
        <div>{title('Explore')}<div className="[&_nav]:flex-col [&_nav]:gap-y-2.5">{nav}</div></div>
      </div>
      <div className={cn('mx-auto mt-12 flex max-w-7xl flex-wrap justify-between gap-4 border-t pt-6 text-[0.8em] opacity-75', theme.skin === 'royal' ? 'border-[color-mix(in_srgb,var(--site-primary)_35%,transparent)]' : 'border-current/15')}>
        <span>{copyright}</span>{credit}
      </div>
    </footer>
  );
}
