"use client";

import { useCart } from './CartContext';
import { ShoppingCart, X, Trash2, Plus, Minus, MapPin, ExternalLink, LogIn, Mail, Lock, Phone, User } from 'lucide-react';
import { getDirectionsUrl } from '@/lib/website/directions';
import type { MenuTheme } from '@/lib/website/menuTheme';

// Falls back to the same near-black used before these components took a real theme color, so
// pages that don't pass one (or a site with no primary color configured) look unchanged.
const DEFAULT_ACCENT = '#111827';

// Website Studio sites set --site-* CSS variables on an ancestor (components/website/studio), so the
// cart, checkout and confirmation take the site's own colors, fonts and corner radius. Classic-builder
// sites don't define them and every var() falls back to the original look.
const SURFACE = 'bg-[var(--site-surface,#fff)] text-[var(--site-text,#111827)]';
const LINE = 'border-[var(--site-line,#f3f4f6)]';
const MUTED = 'text-[var(--site-muted,#6b7280)]';
const BTN_RADIUS = 'rounded-[var(--site-radius-btn,0.75rem)]';
const bodyFont = { fontFamily: 'var(--site-font-body, inherit)' } as const;
const headingFont = { fontFamily: 'var(--site-font-heading, inherit)' } as const;
const btn = (primaryColor: string) => ({ backgroundColor: `var(--site-btn-bg, ${primaryColor})`, color: 'var(--site-btn-text, #fff)' });

export function OrderSuccessToast({ theme }: { theme?: MenuTheme }) {
  const { orderSuccess, dismissOrderSuccess } = useCart();
  if (!orderSuccess) return null;
  // Same 8-char reference the Kitchen Queue / Order Requests screens show staff.
  const orderRef = orderSuccess.id ? orderSuccess.id.slice(0, 8) : null;
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-sm bg-gray-900 text-white px-5 py-4 rounded-2xl shadow-xl animate-slide-up" role="status" style={bodyFont}>
      <button onClick={dismissOrderSuccess} className="absolute top-3 right-3 p-1 text-gray-400 hover:text-white" aria-label="Dismiss">
        <X className="w-4 h-4" />
      </button>
      <div className="flex items-center gap-2 mb-2">
        <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
        <span className="text-sm font-black">{orderSuccess.demo ? 'Demo order placed' : 'Order placed! The store will review it shortly.'}</span>
      </div>
      {orderSuccess.demo && (
        <p className="text-xs text-gray-300">
          This is a preview, so nothing was sent{orderSuccess.netAmount > 0 && <> (₹{orderSuccess.netAmount.toFixed(2)})</>}. On a live site the order goes straight to the cafe&apos;s order queue.
        </p>
      )}
      {orderRef && (
        <p className="text-xs text-gray-300">
          Order <span className="font-mono font-bold text-white">#{orderRef}</span>
          {orderSuccess.netAmount > 0 && <> · ₹{orderSuccess.netAmount.toFixed(2)}</>}
        </p>
      )}
      {!orderSuccess.demo && <p className="text-xs text-gray-400 mt-1">
        {orderSuccess.isGuest
          ? 'Show this order number at the counter.'
          : <>Also in <a href="/customer/orders" className="underline text-white">My Orders</a>.</>}
      </p>}
      {orderSuccess.trackUrl && (
        <a href={orderSuccess.trackUrl} className="mt-3 inline-block rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-gray-900 hover:bg-gray-100">
          Track your order →
        </a>
      )}
    </div>
  );
}

export function FloatingCartBar({ theme }: { theme?: MenuTheme }) {
  const { cartCount, cartTotal, setShowCart } = useCart();
  const isRestaurant = theme?.id === 'LIST';
  if (cartCount === 0) return null;

  return (
    <div className={`fixed bottom-0 left-0 right-0 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.15)] ${isRestaurant ? 'bg-orange-500' : 'bg-gray-900 border-t border-black/20'}`}>
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <ShoppingCart className={`w-5 h-5 ${isRestaurant ? 'text-white' : 'text-yellow-400'}`} />
            <span className="absolute -top-2 -right-2 bg-yellow-400 text-gray-900 text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">{cartCount}</span>
          </div>
          <div>
            <p className={`text-xs font-bold ${isRestaurant ? 'text-white' : 'text-white'}`}>{cartCount} item{cartCount > 1 ? 's' : ''}</p>
            <p className={`text-[10px] ${isRestaurant ? 'text-white opacity-75' : 'text-gray-400'}`}>₹{cartTotal.toFixed(2)}</p>
          </div>
        </div>
        <button onClick={() => setShowCart(true)}
          className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all active:scale-95 shadow-sm ${
            isRestaurant ? 'bg-white text-orange-500' : 'bg-yellow-400 text-gray-900'
          }`}>
          View {isRestaurant ? 'Order' : 'Cart'} →
        </button>
      </div>
    </div>
  );
}

export function CartDrawer({ tenant, theme, primaryColor = DEFAULT_ACCENT }: { tenant: any; theme?: MenuTheme; primaryColor?: string }) {
  const { cart, showCart, setShowCart, removeFromCart, updateQuantity, cartCount, cartTotal, handlePlaceOrder, submitting, isLoggedIn, guestInfo, tableLabel, isDemo } = useCart();
  if (!showCart) return null;

  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={() => setShowCart(false)} />
      <div role="dialog" aria-modal="true" aria-label="Your order" className={`absolute right-0 top-0 bottom-0 w-full max-w-md ${SURFACE} shadow-2xl flex flex-col animate-slide-in-right`} style={bodyFont}>
        {tableLabel && (
          <div className="px-5 py-2 text-xs font-bold text-center" style={btn(primaryColor)}>
            🍽️ Ordering for {tableLabel}
          </div>
        )}
        {isDemo && <div className="px-5 py-2 text-xs font-semibold text-center bg-amber-100 text-amber-900">Preview cart — checkout here never places a real order</div>}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${LINE}`}>
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            <h2 className="text-lg font-black" style={headingFont}>Your Order</h2>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={btn(primaryColor)}>{cartCount}</span>
          </div>
          <button onClick={() => setShowCart(false)} className="p-2 hover:bg-black/5 rounded-xl transition-colors" aria-label="Close cart">
            <X className={`w-5 h-5 ${MUTED}`} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {cart.length === 0 ? (
            <div className={`text-center py-16 ${MUTED}`}>
              <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="font-semibold">Cart is empty</p>
              <p className="text-xs mt-1">Add items from the menu</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map(item => (
                <div key={`${item.productId}:${item.variantId || ''}`} className="flex items-center gap-3 bg-[var(--site-alt,#f9fafb)] rounded-[var(--site-radius,0.75rem)] p-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{item.name}</p>
                    <p className={`text-[10px] ${MUTED}`}>₹{item.salePrice.toFixed(2)} each</p>
                  </div>
                  <div className="flex items-center gap-0 bg-black/5 rounded-xl overflow-hidden">
                    <button onClick={() => item.quantity === 1 ? removeFromCart(item.productId, item.variantId) : updateQuantity(item.productId, -1, item.variantId)}
                      className="w-8 h-8 flex items-center justify-center hover:bg-black/10" aria-label={item.quantity === 1 ? `Remove ${item.name}` : `One less ${item.name}`}>
                      {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                    </button>
                    <span className="text-xs font-black min-w-[24px] text-center">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.productId, 1, item.variantId)} disabled={item.quantity >= item.stock}
                      className="w-8 h-8 flex items-center justify-center hover:bg-black/10 disabled:opacity-30" aria-label={`One more ${item.name}`}>
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs font-black min-w-[50px] text-right">₹{(item.salePrice * item.quantity).toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
        {cart.length > 0 && (
          <div className={`border-t ${LINE} p-5 space-y-3`}>
            <div className={`flex justify-between text-xs ${MUTED}`}><span>Subtotal</span><span className="font-bold">₹{cartTotal.toFixed(2)}</span></div>
            <div className={`flex justify-between font-black pt-2 border-t ${LINE}`}><span>Total</span><span>₹{cartTotal.toFixed(2)}</span></div>
            {tenant.address && (
              <div className={`flex items-center gap-2 text-[10px] ${MUTED} bg-[var(--site-alt,#f9fafb)] rounded-xl px-3 py-2`}>
                <MapPin className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{tenant.address}</span>
                <a href={getDirectionsUrl(tenant)} target="_blank" rel="noopener noreferrer" className="font-bold whitespace-nowrap flex items-center gap-0.5">
                  Directions <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            )}
            <button onClick={handlePlaceOrder} disabled={submitting} style={btn(primaryColor)}
              className={`w-full py-3.5 ${BTN_RADIUS} font-black text-sm hover:opacity-90 disabled:opacity-50 transition-all shadow-md active:scale-[0.98]`}>
              {submitting ? 'Placing Order...' : (isLoggedIn || guestInfo) ? `Place Order — ₹${cartTotal.toFixed(2)}` : `Checkout — ₹${cartTotal.toFixed(2)}`}
            </button>
            <p className={`text-[10px] text-center ${MUTED}`}>Pick up from store. Tax calculated at checkout.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function AuthModal({ theme, primaryColor = DEFAULT_ACCENT }: { theme?: MenuTheme; primaryColor?: string }) {
  const isRestaurant = theme?.id === 'LIST';
  const {
    showAuthModal, setShowAuthModal, authMode, setAuthMode, authForm, setAuthForm, authError, authLoading, handleAuth,
    guestForm, setGuestForm, handleGuestCheckout, submitting,
  } = useCart();
  if (!showAuthModal) return null;

  const titles: Record<string, { title: string; subtitle: string }> = {
    guest: { title: 'Continue as Guest', subtitle: 'Just your name and phone — no account needed' },
    login: { title: 'Sign In to Order', subtitle: 'Sign in to place your order' },
    register: { title: 'Create Account', subtitle: 'Register to start ordering' },
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={() => setShowAuthModal(false)} />
      <div role="dialog" aria-modal="true" aria-label={titles[authMode].title} className={`relative ${SURFACE} rounded-[var(--site-radius-card,1.5rem)] shadow-2xl w-full max-w-sm p-6 animate-slide-up`} style={bodyFont}>
        <button onClick={() => setShowAuthModal(false)} className="absolute top-4 right-4 p-1 hover:bg-black/5 rounded-lg" aria-label="Close">
          <X className={`w-5 h-5 ${MUTED}`} />
        </button>
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-3" style={btn(primaryColor)}>
            <LogIn className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black" style={headingFont}>{titles[authMode].title}</h2>
          <p className={`text-xs ${MUTED} mt-1`}>{titles[authMode].subtitle}</p>
        </div>

        {authMode === 'guest' ? (
          <form onSubmit={handleGuestCheckout} className="space-y-3">
            {authError && (
              <div className="px-3 py-2 rounded-xl text-xs font-semibold border bg-red-50 border-red-200 text-red-600">
                {authError}
              </div>
            )}
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
              <input type="text" required placeholder="Your name" value={guestForm.name} onChange={(e) => setGuestForm(p => ({ ...p, name: e.target.value }))}
                className="w-full pl-9 pr-3 py-2.5 border border-[var(--site-line,#e5e7eb)] rounded-[var(--site-radius,0.75rem)] text-sm bg-[var(--site-bg,#f9fafb)] text-[var(--site-text,#111827)] focus:outline-none focus:ring-2 focus:ring-[var(--site-primary,#111827)]" />
            </div>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="tel" required placeholder="Phone number" value={guestForm.phone} onChange={(e) => setGuestForm(p => ({ ...p, phone: e.target.value }))}
                className="w-full pl-9 pr-3 py-2.5 border border-[var(--site-line,#e5e7eb)] rounded-[var(--site-radius,0.75rem)] text-sm bg-[var(--site-bg,#f9fafb)] text-[var(--site-text,#111827)] focus:outline-none focus:ring-2 focus:ring-[var(--site-primary,#111827)]" />
            </div>
            <button type="submit" disabled={submitting} style={btn(primaryColor)}
              className={`w-full py-3 ${BTN_RADIUS} font-black text-sm hover:opacity-90 disabled:opacity-50 transition-all shadow-md`}>
              {submitting ? 'Placing Order...' : 'Continue as Guest'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAuth} className="space-y-3">
            {authError && (
              <div className="px-3 py-2 rounded-xl text-xs font-semibold border bg-red-50 border-red-200 text-red-600">
                {authError}
              </div>
            )}
            {authMode === 'register' && (
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
                <input type="text" required placeholder="Your name" value={authForm.name} onChange={(e) => setAuthForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full pl-9 pr-3 py-2.5 border border-[var(--site-line,#e5e7eb)] rounded-[var(--site-radius,0.75rem)] text-sm bg-[var(--site-bg,#f9fafb)] text-[var(--site-text,#111827)] focus:outline-none focus:ring-2 focus:ring-[var(--site-primary,#111827)]" />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="email" required placeholder="Email" value={authForm.email} onChange={(e) => setAuthForm(p => ({ ...p, email: e.target.value }))}
                className="w-full pl-9 pr-3 py-2.5 border border-[var(--site-line,#e5e7eb)] rounded-[var(--site-radius,0.75rem)] text-sm bg-[var(--site-bg,#f9fafb)] text-[var(--site-text,#111827)] focus:outline-none focus:ring-2 focus:ring-[var(--site-primary,#111827)]" />
            </div>
            {authMode === 'register' && (
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="tel" placeholder="Phone (optional)" value={authForm.phone} onChange={(e) => setAuthForm(p => ({ ...p, phone: e.target.value }))}
                  className="w-full pl-9 pr-3 py-2.5 border border-[var(--site-line,#e5e7eb)] rounded-[var(--site-radius,0.75rem)] text-sm bg-[var(--site-bg,#f9fafb)] text-[var(--site-text,#111827)] focus:outline-none focus:ring-2 focus:ring-[var(--site-primary,#111827)]" />
              </div>
            )}
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="password" required minLength={6} placeholder="Password" value={authForm.password} onChange={(e) => setAuthForm(p => ({ ...p, password: e.target.value }))}
                className="w-full pl-9 pr-3 py-2.5 border border-[var(--site-line,#e5e7eb)] rounded-[var(--site-radius,0.75rem)] text-sm bg-[var(--site-bg,#f9fafb)] text-[var(--site-text,#111827)] focus:outline-none focus:ring-2 focus:ring-[var(--site-primary,#111827)]" />
            </div>
            <button type="submit" disabled={authLoading} style={btn(primaryColor)}
              className={`w-full py-3 ${BTN_RADIUS} font-black text-sm hover:opacity-90 disabled:opacity-50 transition-all shadow-md`}>
              {authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account & Sign In'}
            </button>
          </form>
        )}

        <div className={`mt-4 flex items-center justify-center gap-3 text-xs font-bold ${MUTED}`}>
          {authMode !== 'guest' && (
            <button onClick={() => setAuthMode('guest')} className="hover:text-gray-900">← Continue as guest</button>
          )}
          {authMode === 'guest' && (
            <button onClick={() => setAuthMode('login')} className="hover:text-gray-900">Have an account? Sign in</button>
          )}
          {authMode === 'login' && (
            <button onClick={() => setAuthMode('register')} className="hover:text-gray-900">· Register</button>
          )}
          {authMode === 'register' && (
            <button onClick={() => setAuthMode('login')} className="hover:text-gray-900">· Sign in instead</button>
          )}
        </div>
      </div>
    </div>
  );
}
