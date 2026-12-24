'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, UtensilsCrossed } from 'lucide-react';
import type { SiteSection, AboutSectionV2, GallerySectionV2, ContactSectionV2 } from '@/lib/website/studio/types';
import { useSite, useCategories, categoryAnchor, SiteLink } from './SiteContext';
import { ProductGrid } from './ProductCard';
import Hero from './sections/Hero';
import { FeaturedProducts, Categories, MenuPreview } from './sections/Products';
import { Offers, About, Gallery, Hours, Contact, Location, Social, ContactCards, ContactForm, HoursTable, MapEmbed, hasHours } from './sections/Info';
import { SectionTitle } from './sections/Shell';
import { cn } from '@/lib/ui/cn';

// The four pages of a tenant site. Home renders the configured sections in order; Menu is the full
// ordering page; About and Contact reuse the same section components with page framing.

export function HomePage() {
  const { config, mode } = useSite();
  const sections = config.sections.filter((s) => s.visible);
  // In the Studio preview each section gets an anchor, so picking a section in the editor can
  // scroll the preview to it. Live pages don't need them.
  return <>{sections.map((s) => (
    <Fragment key={s.id}>
      {mode !== 'live' && <span id={`sec-${s.id}`} aria-hidden className="block h-0 scroll-mt-28" />}
      <SectionView section={s} />
    </Fragment>
  ))}</>;
}

export function SectionView({ section }: { section: SiteSection }) {
  switch (section.type) {
    case 'hero': return <Hero section={section} />;
    case 'featured':
    case 'popular': return <FeaturedProducts section={section} />;
    case 'categories': return <Categories section={section} />;
    case 'menu': return <MenuPreview section={section} />;
    case 'offers': return <Offers section={section} />;
    case 'about': return <About section={section} />;
    case 'gallery': return <Gallery section={section} />;
    case 'hours': return <Hours section={section} />;
    case 'contact': return <Contact section={section} />;
    case 'location': return <Location section={section} />;
    case 'social': return <Social section={section} />;
  }
}

function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  const { theme, config, data } = useSite();
  const skin = theme.skin;
  if (skin === 'urban') {
    return (
      <div className="bg-[var(--site-primary)] px-6 py-12 text-[var(--site-on-primary)]">
        <div className="mx-auto max-w-7xl">
          <h1 className="s-heading text-[clamp(3rem,8vw,5.5rem)] uppercase leading-none tracking-wide">{title}</h1>
          {subtitle && <p className="mt-3 max-w-xl font-medium opacity-90">{subtitle}</p>}
          {children}
        </div>
      </div>
    );
  }
  if (skin === 'minimal') {
    return (
      <div className="mx-auto max-w-7xl px-6 pb-6 pt-14">
        <h1 className="s-heading text-[clamp(3rem,8vw,6rem)] leading-none tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="mt-4 max-w-xl text-[var(--site-muted)]">{subtitle}</p>}
        {children}
      </div>
    );
  }
  return (
    <div className={cn('px-6 py-14 text-center md:py-20', skin === 'royal' ? 'bg-[var(--site-surface)]' : 's-bg-alt')}>
      {skin === 'royal' && <p className="s-eyebrow mb-4 justify-center text-[0.72em] uppercase tracking-[0.35em] text-[var(--site-primary)]">{config.brand.siteName || data.name}</p>}
      <h1 className={cn('s-heading text-[clamp(2.4rem,6vw,4rem)] leading-tight', (skin === 'fresh' || skin === 'cozy') && 'font-semibold')}>{title}</h1>
      {skin === 'heritage' && <div className="s-ornament mt-5" aria-hidden />}
      {subtitle && <p className="s-muted mx-auto mt-4 max-w-xl">{subtitle}</p>}
      {children}
    </div>
  );
}

export function MenuPage({ initialHash }: { initialHash?: string }) {
  const { data, config, theme } = useSite();
  const categories = useCategories();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string>(categories[0] || '');
  const refs = useRef(new Map<string, HTMLElement>());
  const menuSection = config.sections.find((s) => s.type === 'menu');
  const nav = config.menu.categoryNav;

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.map((c) => ({
      category: c,
      items: data.products.filter((p) => (p.category || 'Other') === c && (!q || p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q) || c.toLowerCase().includes(q))),
    })).filter((g) => g.items.length);
  }, [categories, data.products, query]);

  // Highlight the category in view.
  useEffect(() => {
    const els = Array.from(refs.current.values());
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setActive(visible.target.getAttribute('data-category') || '');
    }, { rootMargin: '-140px 0px -60% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groups]);

  // Arriving with a category (#cat-…) scrolls to it.
  useEffect(() => {
    const hash = initialHash || (typeof window !== 'undefined' ? window.location.hash.slice(1) : '');
    if (!hash) return;
    const id = requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [initialHash]);

  const jump = (c: string) => {
    setActive(c);
    document.getElementById(categoryAnchor(c))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const title = menuSection?.title || (theme.skin === 'urban' ? 'Order online' : 'Menu');
  const search = (
    <div className={cn('relative mt-8 max-w-md', theme.skin !== 'urban' && theme.skin !== 'minimal' && 'mx-auto')}>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--site-muted)]" />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the menu" aria-label="Search the menu"
        className="w-full rounded-[var(--site-radius-btn)] border border-[var(--site-line)] bg-[var(--site-surface)] py-3 pl-11 pr-10 text-[var(--site-text)] placeholder:text-[var(--site-muted)] focus:border-[var(--site-primary)] focus:outline-none" />
      {query && <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--site-muted)]" aria-label="Clear search"><X className="h-4 w-4" /></button>}
    </div>
  );

  const chips = (
    <div className={cn('sticky top-[var(--site-header-sticky)] z-20 border-b border-[var(--site-line)] bg-[color-mix(in_srgb,var(--site-bg)_95%,transparent)] backdrop-blur', nav === 'sidebar' && 'lg:hidden')}>
      <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-6 py-3" role="tablist" aria-label="Menu categories">
        {groups.map(({ category }) => {
          const on = category === active;
          return (
            <button key={category} type="button" role="tab" aria-selected={on} onClick={() => jump(category)}
              className={cn('shrink-0 whitespace-nowrap text-[0.9em] font-semibold transition',
                nav === 'tabs' && theme.skin !== 'urban'
                  ? cn('border-b-2 px-3 py-1.5', on ? 'border-[var(--site-primary)] text-[var(--site-primary)]' : 'border-transparent text-[var(--site-muted)] hover:text-[var(--site-text)]')
                  : cn('rounded-[var(--site-radius-btn)] border px-4 py-1.5', on ? 'border-[var(--site-btn-bg)] bg-[var(--site-btn-bg)] text-[var(--site-btn-text)]' : 'border-[var(--site-line)] hover:border-[var(--site-primary)]'))}>
              {category}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader title={title} subtitle={menuSection?.subtitle || undefined}>{search}</PageHeader>
      {data.products.length === 0 ? (
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <UtensilsCrossed className="mx-auto h-10 w-10 text-[var(--site-muted)]" />
          <p className="s-heading mt-4 text-[1.4em] font-semibold">The menu is being updated</p>
          <p className="mt-2 text-[var(--site-muted)]">Please check back soon, or contact us to order.</p>
        </div>
      ) : (
        <>
          {groups.length > 0 && chips}
          <div className={cn('mx-auto max-w-7xl px-6 py-10', nav === 'sidebar' && 'lg:grid lg:grid-cols-[220px_1fr] lg:gap-12')}>
            {nav === 'sidebar' && groups.length > 0 && (
              <aside className="hidden lg:block">
                <nav className="sticky top-[calc(var(--site-header-sticky)+1.5rem)] space-y-1" aria-label="Menu categories">
                  {groups.map(({ category, items }) => (
                    <button key={category} type="button" onClick={() => jump(category)}
                      className={cn('flex w-full items-center justify-between rounded-[var(--site-radius)] px-3 py-2 text-left text-[0.95em] transition', category === active ? 'bg-[var(--site-primary)] text-[var(--site-on-primary)]' : 'hover:bg-[var(--site-alt)]')}>
                      <span className="truncate font-medium">{category}</span><span className="text-[0.8em] opacity-70">{items.length}</span>
                    </button>
                  ))}
                </nav>
              </aside>
            )}
            <div className="min-w-0 space-y-14">
              {groups.length === 0 && <p className="py-16 text-center text-[var(--site-muted)]">Nothing matches “{query}”. Try another word.</p>}
              {groups.map(({ category, items }) => (
                <section key={category} id={categoryAnchor(category)} data-category={category} ref={(el) => { if (el) refs.current.set(category, el); else refs.current.delete(category); }}
                  className="scroll-mt-[calc(var(--site-header-sticky)+4.5rem)]">
                  <SectionTitle title={category} subtitle={`${items.length} ${items.length === 1 ? 'item' : 'items'}`} skin={theme.skin} align={theme.skin === 'royal' || theme.skin === 'heritage' ? 'center' : 'left'} />
                  <div className={cn(config.menu.layout === 'list' && nav !== 'sidebar' && 'mx-auto max-w-3xl')}>
                    <ProductGrid products={items} layout={config.menu.layout} />
                  </div>
                </section>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function AboutPage() {
  const { config, data } = useSite();
  const about = config.sections.find((s) => s.type === 'about') as AboutSectionV2 | undefined;
  const gallery = config.sections.find((s) => s.type === 'gallery') as GallerySectionV2 | undefined;
  const section: AboutSectionV2 = about ?? { id: 'about', type: 'about', visible: true, title: 'About us', subtitle: '', background: 'default', spacing: 'normal', data: { body: data.aboutText || '', imageUrl: '', layout: 'image-left' } };
  return (
    <div>
      <PageHeader title={section.title || 'About us'} subtitle={config.brand.tagline || undefined} />
      <div className="s-section"><About section={section} standalone /></div>
      {gallery && gallery.data.images.length > 0 && <Gallery section={{ ...gallery, visible: true }} />}
      {hasHours(config.contact.hours) && (
        <section className="s-section s-bg-alt">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 md:grid-cols-2">
            <div className="s-card p-6 text-[var(--site-text)]"><h2 className="s-heading mb-4 text-[1.6em]">Opening hours</h2><HoursTable /></div>
            <div className="min-h-[300px] overflow-hidden rounded-[var(--site-radius-card)]"><MapEmbed className="min-h-[300px]" /></div>
          </div>
        </section>
      )}
    </div>
  );
}

/** Shown (in the site's own theme) when an owner has switched the About or Contact page off. */
export function DisabledPage({ label }: { label: string }) {
  return (
    <div>
      <PageHeader title="Page not available" subtitle={`The ${label} page isn't part of this website right now.`} />
      <section className="s-section">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-6 text-center text-[var(--site-text)]">
          <p className="s-muted">You can still browse the menu and place an order.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <SiteLink page="menu" className="s-btn">View menu</SiteLink>
            <SiteLink page="home" className="s-btn s-btn-ghost">Back to home</SiteLink>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const { config } = useSite();
  const contact = config.sections.find((s) => s.type === 'contact') as ContactSectionV2 | undefined;
  const showForm = contact ? contact.data.showForm : true;
  return (
    <div>
      <PageHeader title={contact?.title || 'Contact us'} subtitle={contact?.subtitle || undefined} />
      <section className="s-section">
        <div className={cn('mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6', showForm && 'lg:grid-cols-2')}>
          <div className="min-w-0 space-y-8">
            <ContactCards />
            {hasHours(config.contact.hours) && <div className="s-card p-6 text-[var(--site-text)]"><h2 className="s-heading mb-4 text-[1.5em]">Opening hours</h2><HoursTable compact /></div>}
          </div>
          {showForm && <ContactForm />}
        </div>
      </section>
      <div className="h-[380px] w-full border-t border-[var(--site-line)]"><MapEmbed /></div>
    </div>
  );
}
