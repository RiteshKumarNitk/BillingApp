'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import type { SiteConfig, SiteData, SiteMode, SitePage } from '@/lib/website/studio/types';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { siteCssVars } from '@/lib/website/studio/tokens';
import { CartProvider, useCart } from '@/components/website/CartContext';
import { CartDrawer, AuthModal, OrderSuccessToast } from '@/components/website/CartComponents';
import { SiteProvider, formatPrice } from './SiteContext';
import { SiteHeader, SiteFooter } from './Chrome';
import { HomePage, MenuPage, AboutPage, ContactPage, DisabledPage } from './Pages';
import VisitTracker from '@/components/website/VisitTracker';
import { SITE_FONT_CLASSES } from './siteFonts';
import { cn } from '@/lib/ui/cn';

// One renderer for every Website Studio site: the live public site, the Studio's draft preview and
// the demo showcase all go through here, so what an owner previews is exactly what visitors get.
//
//   live    — real URLs; cart/checkout from the /site layout (real orders)
//   preview — the owner's unsaved draft inside the Studio iframe; pages switch in memory; the cart
//             runs in demo mode (no order, auth or visit calls)
//   demo    — showcase restaurants; same sandbox as preview

/** Root element carrying the theme's CSS variables and data attributes (also used by the /site layout). */
export function SiteFrame({ config, heroPull = false, className, children }: { config: SiteConfig; heroPull?: boolean; className?: string; children: ReactNode }) {
  const theme = getStudioTheme(config.theme);
  return (
    <div
      className={cn('studio-site', SITE_FONT_CLASSES, className)}
      style={siteCssVars(config)}
      data-skin={theme.skin}
      data-btn={config.appearance.buttonStyle}
      data-card={config.appearance.cardStyle}
      data-header-layout={config.header.layout}
      data-announce={config.header.announcement ? 'true' : 'false'}
      data-sticky={config.header.sticky ? 'true' : 'false'}
      data-hero-pull={heroPull ? 'true' : 'false'}
    >
      {children}
    </div>
  );
}

function FloatingCart() {
  const { cartCount, cartTotal, setShowCart, showCart } = useCart();
  if (cartCount === 0 || showCart) return null;
  return (
    <button type="button" onClick={() => setShowCart(true)}
      className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-[var(--site-radius-btn)] bg-[var(--site-btn-bg)] px-5 py-3.5 text-left text-[var(--site-btn-text)] shadow-2xl transition hover:brightness-110">
      <ShoppingBag className="h-5 w-5 shrink-0" />
      <span className="flex-1 text-[0.95em] font-semibold">{cartCount} {cartCount === 1 ? 'item' : 'items'} · {formatPrice(cartTotal)}</span>
      <span className="inline-flex items-center gap-1 text-[0.9em] font-semibold">View order <ArrowRight className="h-4 w-4" /></span>
    </button>
  );
}

function heroPullFor(config: SiteConfig, page: SitePage) {
  const first = config.sections.find((s) => s.visible);
  return page === 'home' && config.header.background === 'transparent' && first?.type === 'hero' && (first.data.layout === 'cinematic' || first.data.layout === 'banner');
}

interface Props {
  config: SiteConfig;
  data: SiteData;
  mode: SiteMode;
  /** Live: the page of the current route. Preview/demo: the page to show (parent-controlled). */
  page?: SitePage;
  onNavigate?: (page: SitePage) => void;
  /** Extra content for the page (live About/Contact keep their own server-rendered bits). */
  children?: ReactNode;
}

function Inner({ config, data, mode, page: pageProp = 'home', onNavigate }: Props) {
  const theme = getStudioTheme(config.theme);
  const [state, setState] = useState<{ page: SitePage; hash?: string }>({ page: pageProp });
  // A parent (the Studio toolbar) can switch the previewed page.
  const [lastProp, setLastProp] = useState(pageProp);
  if (pageProp !== lastProp) {
    setLastProp(pageProp);
    // Our own navigate() already moved there (keeping its #hash); only follow outside changes.
    if (pageProp !== state.page) setState({ page: pageProp });
  }
  const page = mode === 'live' ? pageProp : state.page;

  const navigate = (p: SitePage, hash?: string) => {
    if (mode === 'live') return;
    setState({ page: p, hash });
    onNavigate?.(p);
    if (!hash) window.scrollTo({ top: 0 });
    else if (p === state.page) document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (mode === 'live' || !state.hash) return;
    const id = requestAnimationFrame(() => document.getElementById(state.hash!)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [mode, state]);

  const pageEl = page === 'menu' ? <MenuPage initialHash={mode === 'live' ? undefined : state.hash} />
    : page === 'about' ? (config.pages.about ? <AboutPage /> : <DisabledPage label="About" />)
      : page === 'contact' ? (config.pages.contact ? <ContactPage /> : <DisabledPage label="Contact" />)
        : <HomePage />;

  return (
    <SiteProvider value={{ config, data, theme, mode, page, navigate }}>
      <SiteFrame config={config} heroPull={heroPullFor(config, page)} className="flex min-h-screen flex-col">
        <a href="#site-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-black">Skip to content</a>
        <SiteHeader />
        <main id="site-main" className="flex-1">{pageEl}</main>
        <SiteFooter />
        <FloatingCart />
        {/* Visits count on the real site only, never for previews or the showcase. */}
        {mode === 'live' && <VisitTracker tenantId={data.tenantId} pageTitle={config.seo.metaTitle || config.brand.siteName || data.name} />}
        {mode !== 'live' && (
          <>
            <CartDrawer tenant={{ address: config.contact.address, name: config.brand.siteName || data.name }} primaryColor={config.appearance.colors.buttonBg} />
            <AuthModal primaryColor={config.appearance.colors.buttonBg} />
            <OrderSuccessToast />
          </>
        )}
      </SiteFrame>
    </SiteProvider>
  );
}

export default function SiteRenderer(props: Props) {
  if (props.mode === 'live') return <Inner {...props} />;
  // Preview and demo: a sandboxed cart that never calls the order, auth or table APIs.
  return (
    <CartProvider tenantId={props.data.tenantId} demo>
      <Inner {...props} />
    </CartProvider>
  );
}
