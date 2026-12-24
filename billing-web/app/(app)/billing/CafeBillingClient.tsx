"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { getCafeMenu } from '@/lib/actions/products';
import { findCustomerByPhone } from '@/lib/actions/customers';
import { isValidPhone } from '@/lib/utils/phone';
import { newIdempotencyKey } from '@/lib/utils/idempotency';
import { computeBillTotals } from '@/lib/billing/totals';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import {
  ShoppingCart, Trash2, Plus, Minus, X, User, CreditCard, Banknote, Smartphone,
  PauseCircle, PlayCircle, UtensilsCrossed, ShoppingBag, Bike, Search, ChevronRight
} from 'lucide-react';
import CafeItemModal from './CafeItemModal';
import { thumbnailUrl } from '@/lib/utils/imageUrl';

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'CARD', label: 'Card', icon: CreditCard },
  { value: 'UPI', label: 'UPI', icon: Smartphone },
];

const ORDER_TYPES = [
  { value: 'TAKE_AWAY', label: 'Take Away', icon: ShoppingBag },
  { value: 'DINE_IN', label: 'Dine In', icon: UtensilsCrossed },
  { value: 'DELIVERY', label: 'Delivery', icon: Bike },
];

interface CartLine {
  cartId: string;
  productId: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  selectedAddOns: { id: string; name: string; price: number }[];
  // Cafe: what a COMBO line actually contains, for display only — always re-derived server-side
  // from the catalog at sale time, never trusted from this client payload (see buildItemsPayload).
  comboComponents: { name: string; variantName: string | null; quantity: number }[];
  unitPrice: number;
  quantity: number;
  productType: string;
  // GST lives on the Product, not the variant/add-on — a coffee's GST% is the same across sizes.
  gstRate: number | null;
  gstInclusive: boolean;
}

export default function CafeBillingClient() {
  const router = useRouter();
  const { addToast } = useToast();
  const confirm = useConfirm();

  const [menu, setMenu] = useState<any[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [menuSearch, setMenuSearch] = useState('');
  const [modalProduct, setModalProduct] = useState<any | null>(null);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKE_AWAY' | 'DELIVERY'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState('');

  const [customerPhone, setCustomerPhone] = useState('');
  const [customer, setCustomer] = useState<any | null>(null);
  const [customerLookupLoading, setCustomerLookupLoading] = useState(false);

  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountReceived, setAmountReceived] = useState('');

  const [showCart, setShowCart] = useState(false); // mobile toggle
  const [showHeld, setShowHeld] = useState(false);
  const [heldBills, setHeldBills] = useState<any[]>([]);
  const [resumingBillId, setResumingBillId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  // One idempotency key per checkout attempt — reused if the same order is retried (network error,
  // double tap), cleared once a sale succeeds, so the server can never record it twice.
  const checkoutKeyRef = useRef<string | null>(null);

  const loadMenu = () => {
    setLoadingMenu(true);
    setMenuError(false);
    getCafeMenu()
      .then((data) => { setMenu(data); setLoadingMenu(false); })
      .catch(() => { setMenuError(true); setLoadingMenu(false); });
  };
  useEffect(() => { loadMenu(); }, []);

  const refreshHeldBills = () => {
    fetch('/api/transactions/held').then(r => r.json()).then(d => setHeldBills(d.transactions || d.heldBills || [])).catch(() => {});
  };
  useEffect(() => { refreshHeldBills(); }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    menu.forEach(p => { if (p.category) set.add(p.category); });
    return ['All', ...Array.from(set).sort()];
  }, [menu]);

  // Typing searches the whole menu (a cashier looking for "latte" shouldn't first have to guess its
  // category); with an empty box the category chips filter as before.
  const visibleProducts = useMemo(() => {
    const term = menuSearch.trim().toLowerCase();
    if (term) return menu.filter(p => String(p.name || '').toLowerCase().includes(term));
    if (activeCategory === 'All') return menu;
    return menu.filter(p => p.category === activeCategory);
  }, [menu, activeCategory, menuSearch]);

  // Units of each product already in the order, shown as a badge on its menu card so a second tap
  // is a deliberate choice, not an accidental double add.
  const cartQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) map.set(line.productId, (map.get(line.productId) || 0) + line.quantity);
    return map;
  }, [cart]);
  const cartItemCount = useMemo(() => cart.reduce((sum, l) => sum + l.quantity, 0), [cart]);

  const handleProductTap = (product: any) => {
    if (resumingBillId) return; // cart locked while resuming a held bill
    const hasChoices = (product.variants && product.variants.length > 0)
      || (product.addOns && product.addOns.length > 0)
      || (product.productType === 'COMBO' && product.comboComponents && product.comboComponents.length > 0);
    if (hasChoices) {
      setModalProduct(product);
    } else {
      addToCart(product, { variantId: null, variantName: null, unitPrice: product.salePrice, selectedAddOns: [], quantity: 1 });
    }
  };

  const addToCart = (product: any, selection: { variantId: string | null; variantName: string | null; unitPrice: number; selectedAddOns: { id: string; name: string; price: number }[]; quantity: number }) => {
    setCart(prev => {
      const addOnKey = selection.selectedAddOns.map(a => a.id).sort().join(',');
      const existingIdx = prev.findIndex(l =>
        l.productId === product.id &&
        l.variantId === selection.variantId &&
        l.selectedAddOns.map(a => a.id).sort().join(',') === addOnKey
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + selection.quantity };
        return next;
      }
      return [...prev, {
        cartId: Math.random().toString(36).slice(2),
        productId: product.id,
        name: product.name,
        variantId: selection.variantId,
        variantName: selection.variantName,
        selectedAddOns: selection.selectedAddOns,
        comboComponents: (product.comboComponents || []).map((c: any) => ({
          name: c.component?.name || '',
          variantName: c.componentVariant?.name || null,
          quantity: c.quantity,
        })),
        unitPrice: selection.unitPrice,
        quantity: selection.quantity,
        productType: product.productType,
        gstRate: product.gstRate ?? null,
        gstInclusive: product.gstInclusive === true,
      }];
    });
    setModalProduct(null);
  };

  const updateQuantity = (cartId: string, delta: number) => {
    setCart(prev => prev.flatMap(l => {
      if (l.cartId !== cartId) return [l];
      const nextQty = l.quantity + delta;
      if (nextQty <= 0) return [];
      return [{ ...l, quantity: nextQty }];
    }));
  };

  const removeLine = (cartId: string) => setCart(prev => prev.filter(l => l.cartId !== cartId));

  // Same function the server uses to record the sale (lib/billing/totals.ts): GST is charged on
  // the discounted value; GST-inclusive items already carry tax inside unitPrice (shown as an
  // "Incl. GST" note), only exclusive-rate items add tax on top.
  const discountValue = Math.min(100, Math.max(0, parseFloat(discount) || 0));
  const totals = computeBillTotals({
    lines: cart.map((l) => ({ lineNet: l.unitPrice * l.quantity, gstRate: l.gstRate, gstInclusive: l.gstInclusive })),
    billDiscountPercent: discountValue,
  });
  const subtotal = totals.subtotal;
  const discountAmount = totals.billDiscount;
  const exclusiveTaxAmount = totals.exclusiveTax;
  const inclusiveTaxAmount = totals.inclusiveTax;
  const netAmount = totals.netAmount;
  const changeAmount = Math.max(0, (parseFloat(amountReceived) || 0) - netAmount);

  const handleLookupCustomer = async () => {
    if (!customerPhone.trim()) { setCustomer(null); return; }
    setCustomerLookupLoading(true);
    try {
      const found = await findCustomerByPhone(customerPhone.trim());
      setCustomer(found);
      if (!found) addToast('error', 'No customer found with that phone number');
    } catch {
      addToast('error', 'Failed to look up customer');
    } finally {
      setCustomerLookupLoading(false);
    }
  };

  const buildItemsPayload = () => cart.map(l => ({
    productId: l.productId,
    quantity: l.quantity,
    salePrice: l.unitPrice,
    variantId: l.variantId,
    productType: l.productType,
    titleOverride: l.variantName ? `${l.name} (${l.variantName})` : l.name,
    selectedAddOns: l.selectedAddOns,
  }));

  const resetOrder = () => {
    setCart([]);
    setCustomer(null);
    setCustomerPhone('');
    setDiscount('0');
    setAmountReceived('');
    setTableNumber('');
    setResumingBillId(null);
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (orderType === 'DINE_IN' && !tableNumber.trim()) {
      addToast('error', 'Enter a table number for Dine In orders');
      return;
    }
    if (!isValidPhone(customerPhone)) {
      addToast('error', 'Enter a valid 10-digit customer mobile number');
      return;
    }
    setSubmitting(true);
    try {
      const endpoint = resumingBillId ? `/api/transactions/${resumingBillId}/resume` : '/api/transactions';
      const body: any = resumingBillId
        ? { paymentMethod, amountReceived: parseFloat(amountReceived) || netAmount, changeAmount, customerPhone, customerName: customer?.name }
        : {
            items: buildItemsPayload(),
            discount: discountValue,
            taxAmount: exclusiveTaxAmount,
            customerId: customer?.id,
            customerName: customer?.name,
            customerPhone: customerPhone || undefined,
            paymentMethod,
            amountReceived: parseFloat(amountReceived) || netAmount,
            changeAmount,
            tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
            orderType,
          };

      if (!checkoutKeyRef.current) checkoutKeyRef.current = newIdempotencyKey();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': checkoutKeyRef.current },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order');

      checkoutKeyRef.current = null;
      addToast('success', 'Order placed!');
      resetOrder();
      refreshHeldBills();
      router.push(`/billing/${data.transaction.id}`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHoldOrder = async () => {
    if (cart.length === 0) return;
    if (orderType === 'DINE_IN' && !tableNumber.trim()) {
      addToast('error', 'Enter a table number for Dine In orders');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/transactions/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: buildItemsPayload(),
          discount: discountValue,
          taxAmount: exclusiveTaxAmount,
          customerId: customer?.id,
          customerName: customer?.name,
          customerPhone: customerPhone || undefined,
          tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
          orderType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to hold order');
      addToast('success', 'Order sent to kitchen / held');
      resetOrder();
      refreshHeldBills();
    } catch (err: any) {
      addToast('error', err.message || 'Failed to hold order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResumeHeldBill = (bill: any) => {
    setCart(bill.items.map((item: any) => ({
      cartId: Math.random().toString(36).slice(2),
      productId: item.productId,
      name: item.name,
      variantId: item.variantId,
      variantName: null,
      selectedAddOns: Array.isArray(item.selectedAddOns) ? item.selectedAddOns : [],
      comboComponents: Array.isArray(item.comboComponents) ? item.comboComponents : [],
      unitPrice: item.salePrice,
      quantity: item.quantity,
      productType: item.productType,
      // Resuming re-sends only payment details, not items/tax (the server re-derives everything
      // from the original held Transaction's own taxAmount) — these are display-only here.
      gstRate: null,
      gstInclusive: false,
    })));
    setDiscount(String(bill.discount || 0));
    setTableNumber(bill.tableNumber || '');
    setOrderType(bill.orderType || 'DINE_IN');
    if (bill.customerName) setCustomer({ id: bill.customerId, name: bill.customerName, phone: bill.customerPhone });
    setCustomerPhone(bill.customerPhone || '');
    setResumingBillId(bill.id);
    setShowHeld(false);
    setShowCart(true);
  };

  const handleDeleteHeldBill = async (billId: string) => {
    if (!(await confirm({ title: 'Delete this held order?', message: 'This cannot be undone.', confirmLabel: 'Delete order', tone: 'danger' }))) return;
    try {
      await fetch(`/api/transactions/${billId}`, { method: 'DELETE' });
      refreshHeldBills();
      if (resumingBillId === billId) resetOrder();
    } catch {
      addToast('error', 'Failed to remove held order');
    }
  };

  const changeDue = paymentMethod === 'CASH' && Number(amountReceived) > netAmount ? Number(amountReceived) - netAmount : 0;

  return (
    <div className="h-[calc(100dvh-4rem)] -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 flex flex-col bg-gray-50">
      {/* Order context: type, table, held bills. */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200/80 bg-white px-4 py-2.5">
        <div role="radiogroup" aria-label="Order type" className="flex rounded-xl bg-gray-100 p-1">
          {ORDER_TYPES.map(t => (
            <button
              key={t.value}
              role="radio"
              aria-checked={orderType === t.value}
              onClick={() => setOrderType(t.value as any)}
              className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors ${
                orderType === t.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <t.icon className={`h-4 w-4 ${orderType === t.value ? 'text-primary-600' : ''}`} /> {t.label}
            </button>
          ))}
        </div>

        {orderType === 'DINE_IN' && (
          <label className="flex h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white pl-3 pr-1 focus-within:border-primary-600 focus-within:ring-4 focus-within:ring-primary-600/10">
            <span className="text-xs font-medium text-gray-500">Table</span>
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="—"
              className="h-9 w-16 border-0 bg-transparent text-sm font-semibold focus:outline-none"
            />
          </label>
        )}

        <button
          onClick={() => setShowHeld(true)}
          className="ml-auto flex h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
        >
          <PauseCircle className="h-4 w-4 text-amber-600" /> Held
          {heldBills.length > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-xs font-bold text-amber-800">{heldBills.length}</span>}
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Menu */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-2 border-b border-gray-200/80 bg-white px-4 py-2.5">
            <label className="relative w-40 shrink-0 sm:w-60">
              <span className="sr-only">Search menu</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search menu"
                className="h-10 w-full rounded-xl border border-transparent bg-gray-100 pl-9 pr-3 text-sm transition-colors focus:border-primary-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary-600/10"
              />
            </label>
            <div className={`scrollbar-hide flex gap-1.5 overflow-x-auto ${menuSearch.trim() ? 'opacity-40' : ''}`}>
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => { setActiveCategory(cat); setMenuSearch(''); }}
                  aria-pressed={activeCategory === cat && !menuSearch.trim()}
                  className={`h-10 flex-shrink-0 rounded-xl px-4 text-sm font-semibold transition-colors ${
                    activeCategory === cat ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="@container flex-1 overflow-y-auto p-3 sm:p-4">
            {loadingMenu ? (
              <div className="grid grid-cols-2 gap-3 @md:grid-cols-3 @2xl:grid-cols-4 @5xl:grid-cols-5" aria-busy="true" aria-label="Loading menu">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white">
                    <div className="skeleton aspect-[4/3]" />
                    <div className="space-y-2 p-3">
                      <div className="skeleton h-3 w-3/4 rounded" />
                      <div className="skeleton h-3 w-1/3 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : menuError ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <p className="text-sm font-semibold text-gray-900">The menu didn&apos;t load.</p>
                <p className="mt-1 text-sm text-gray-500">Check the connection and try again.</p>
                <button onClick={loadMenu} className="mt-4 h-10 rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700">Try again</button>
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-sm font-semibold text-gray-900">{menuSearch.trim() ? `Nothing matches "${menuSearch.trim()}"` : 'No items in this category yet'}</p>
                {menuSearch.trim() && <button onClick={() => setMenuSearch('')} className="mt-2 text-sm font-medium text-primary-700 hover:text-primary-800">Clear search</button>}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 @md:grid-cols-3 @2xl:grid-cols-4 @5xl:grid-cols-5">
                {visibleProducts.map(product => {
                  const inCart = cartQtyByProduct.get(product.id) || 0;
                  return (
                  <button
                    key={product.id}
                    onClick={() => handleProductTap(product)}
                    disabled={!!resumingBillId}
                    className={`group relative overflow-hidden rounded-2xl border bg-white text-left shadow-card transition-all hover:shadow-raised active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100 ${
                      inCart > 0 ? 'border-primary-400 ring-2 ring-primary-500/30' : 'border-gray-200/80'
                    }`}
                  >
                    {inCart > 0 && (
                      <span className="absolute right-2 top-2 z-10 flex h-7 min-w-[28px] items-center justify-center rounded-full bg-primary-600 px-2 text-xs font-bold text-white shadow" aria-label={`${inCart} in order`}>
                        {inCart}
                      </span>
                    )}
                    <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-cream">
                      {product.imageUrl ? (
                        <img src={thumbnailUrl(product.imageUrl, 320)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                      ) : (
                        <span className="font-display text-3xl font-semibold text-caramel" aria-hidden>
                          {product.name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 text-gray-900">{product.name}</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-primary-700">
                        {product.productType === 'VARIANT' && product.variants.length > 0
                          ? <><span className="font-normal text-gray-500">from </span>₹{Math.min(...product.variants.map((v: any) => v.salePrice)).toFixed(0)}</>
                          : `₹${product.salePrice.toFixed(2)}`}
                      </p>
                    </div>
                  </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Phones and tablets: the order panel is a drawer, so keep the running total and the way
              into checkout on screen at all times. */}
          {!showCart && (
            <div className="border-t border-gray-200/80 bg-white px-3 py-2.5 lg:hidden">
              <button
                onClick={() => setShowCart(true)}
                className={`flex h-12 w-full items-center justify-between gap-3 rounded-xl px-4 font-semibold shadow-sm active:scale-[0.99] ${cart.length > 0 ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-500'}`}
              >
                <span className="flex items-center gap-2 text-sm">
                  <ShoppingCart className="h-4 w-4" /> {cart.length > 0 ? `${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'}` : 'No items yet'}
                </span>
                <span className="flex items-center gap-1 text-base tabular-nums">
                  ₹{netAmount.toFixed(2)} <ChevronRight className="h-4 w-4" />
                </span>
              </button>
            </div>
          )}
        </div>

        {showCart && <div className="fixed inset-0 z-40 bg-gray-950/40 lg:hidden" onClick={() => setShowCart(false)} />}

        {/* Order panel: in-flow at lg+ (cafe-cart-panel rule in globals.css), a drawer below. */}
        <div className={`
          cafe-cart-panel
          ${showCart ? 'fixed inset-y-0 right-0 z-40 flex animate-slide-in-right' : 'hidden'}
          lg:z-0 lg:flex
          w-full max-w-sm lg:w-[340px] xl:w-[380px] bg-white border-l border-gray-200/80 flex-col h-full
        `}>
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-gray-900">{resumingBillId ? 'Resuming held order' : 'Current order'}</h2>
              <p className="text-xs text-gray-500">
                {ORDER_TYPES.find(t => t.value === orderType)?.label}{orderType === 'DINE_IN' && tableNumber ? ` · Table ${tableNumber}` : ''}
                {cart.length > 0 ? ` · ${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'}` : ''}
              </p>
            </div>
            <button onClick={() => setShowCart(false)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 lg:hidden" aria-label="Close order">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Items and checkout scroll together, so the checkout never squeezes the item list. */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="px-5 py-2">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400"><ShoppingCart className="h-5 w-5" /></div>
                  <p className="text-sm font-semibold text-gray-900">No items yet</p>
                  <p className="mt-1 text-sm text-gray-500">Tap an item on the menu to add it.</p>
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {cart.map(line => (
                    <li key={line.cartId} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900">{line.name}{line.variantName ? <span className="font-normal text-gray-500"> · {line.variantName}</span> : null}</p>
                          {line.selectedAddOns.length > 0 && (
                            <p className="mt-0.5 text-xs text-gray-500">+ {line.selectedAddOns.map(a => a.name).join(', ')}</p>
                          )}
                          {line.comboComponents.length > 0 && (
                            <p className="mt-0.5 text-xs text-gray-500">
                              Includes: {line.comboComponents.map(c => `${c.quantity}× ${c.name}${c.variantName ? ` (${c.variantName})` : ''}`).join(', ')}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-900">₹{(line.unitPrice * line.quantity).toFixed(2)}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center rounded-xl border border-gray-200">
                          <button disabled={!!resumingBillId} onClick={() => updateQuantity(line.cartId, -1)} className="flex h-9 w-9 items-center justify-center rounded-l-xl text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label={`One less ${line.name}`}>
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                          <button disabled={!!resumingBillId} onClick={() => updateQuantity(line.cartId, 1)} className="flex h-9 w-9 items-center justify-center rounded-r-xl text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label={`One more ${line.name}`}>
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {!resumingBillId && (
                          <button onClick={() => removeLine(line.cartId)} className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${line.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-4 border-t border-gray-100 p-5">
              <div>
                <label htmlFor="pos-phone" className="mb-1.5 flex items-center justify-between text-xs font-medium text-gray-600">
                  <span>Customer mobile <span className="text-primary-700">*</span></span>
                  {customer && <span className="flex items-center gap-1 font-semibold text-emerald-700"><User className="h-3.5 w-3.5" /> {customer.name}</span>}
                </label>
                <input
                  id="pos-phone"
                  type="tel"
                  inputMode="numeric"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  onBlur={handleLookupCustomer}
                  placeholder="10-digit number"
                  required
                  aria-invalid={customerPhone && !isValidPhone(customerPhone) ? true : undefined}
                  className={`h-11 w-full rounded-xl border px-3 text-sm focus:outline-none focus:ring-4 ${
                    customerPhone && !isValidPhone(customerPhone) ? 'border-red-400 focus:ring-red-500/10' : 'border-gray-300 focus:border-primary-600 focus:ring-primary-600/10'
                  }`}
                />
                {customerPhone && !isValidPhone(customerPhone) && (
                  <p className="mt-1 text-xs text-red-600">Enter a valid 10-digit mobile number</p>
                )}
              </div>

              <div className="space-y-2 rounded-xl bg-gray-50 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Subtotal</span>
                  <span className="font-medium tabular-nums text-gray-900">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="pos-discount" className="text-gray-500">Discount</label>
                  <span className="flex items-center gap-1">
                    <input id="pos-discount" type="number" min="0" max="100" value={discount} onChange={(e) => setDiscount(e.target.value)} className="h-8 w-16 rounded-lg border border-gray-300 bg-white px-2 text-right text-sm tabular-nums focus:border-primary-600 focus:outline-none" />
                    <span className="text-gray-500">%</span>
                  </span>
                </div>
                {exclusiveTaxAmount > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">GST</span>
                    <span className="font-medium tabular-nums text-gray-900">₹{exclusiveTaxAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-gray-200 pt-2">
                  <span className="font-semibold text-gray-900">Total</span>
                  <span className="text-2xl font-semibold tracking-tight tabular-nums text-gray-900">₹{netAmount.toFixed(2)}</span>
                </div>
                {inclusiveTaxAmount > 0 && <p className="text-right text-[11px] text-gray-500">Includes GST ₹{inclusiveTaxAmount.toFixed(2)}</p>}
              </div>

              <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map(m => (
                  <button
                    key={m.value}
                    role="radio"
                    aria-checked={paymentMethod === m.value}
                    onClick={() => setPaymentMethod(m.value)}
                    className={`flex h-14 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-colors ${
                      paymentMethod === m.value ? 'border-primary-600 bg-primary-50 text-primary-800 ring-1 ring-primary-600' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <m.icon className="h-4 w-4" /> {m.label}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="pos-received" className="mb-1.5 block text-xs font-medium text-gray-600">Amount received</label>
                <input
                  id="pos-received"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  placeholder={`₹${netAmount.toFixed(2)}`}
                  className="h-11 w-full rounded-xl border border-gray-300 px-3 text-sm tabular-nums focus:border-primary-600 focus:outline-none focus:ring-4 focus:ring-primary-600/10"
                />
                {changeDue > 0 && <p className="mt-1.5 text-sm font-semibold text-emerald-700">Change to return: ₹{changeDue.toFixed(2)}</p>}
              </div>

              <div className="flex gap-2">
                {!resumingBillId && (
                  <button
                    onClick={handleHoldOrder}
                    disabled={submitting || cart.length === 0}
                    className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <PauseCircle className="h-4 w-4" /> Hold
                  </button>
                )}
                <button
                  onClick={handlePlaceOrder}
                  disabled={submitting || cart.length === 0 || !isValidPhone(customerPhone)}
                  aria-busy={submitting || undefined}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:bg-primary-300"
                >
                  {submitting ? 'Placing…' : <>{resumingBillId ? 'Complete order' : 'Place order'}{cart.length > 0 && <span className="tabular-nums opacity-90">· ₹{netAmount.toFixed(2)}</span>}</>}
                </button>
              </div>
              {cart.length > 0 && !isValidPhone(customerPhone) && (
                <p className="text-center text-xs text-gray-500">Add the customer&apos;s mobile number to place the order.</p>
              )}
              {resumingBillId && (
                <button onClick={resetOrder} className="w-full text-center text-xs text-gray-500 hover:text-gray-800">Cancel resume</button>
              )}
            </div>
          </div>
        </div>
      </div>

      {modalProduct && (
        <CafeItemModal
          product={modalProduct}
          onClose={() => setModalProduct(null)}
          onConfirm={(selection) => addToCart(modalProduct, selection)}
        />
      )}

      {showHeld && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Held orders">
          <div className="absolute inset-0 animate-fade-in bg-gray-950/40" onClick={() => setShowHeld(false)} />
          <div className="relative max-h-[80vh] w-full max-w-lg animate-slide-up overflow-y-auto rounded-t-2xl bg-white shadow-pop sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-gray-900">Held orders</h2>
                <p className="text-xs text-gray-500">Tap one to bring it back to the till.</p>
              </div>
              <button onClick={() => setShowHeld(false)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-2 p-4">
              {heldBills.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-500">No held orders. Use “Hold” to park a bill and come back to it.</p>
              ) : (
                heldBills.map(bill => (
                  <div key={bill.id} className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 p-3 transition-colors hover:border-primary-300 hover:bg-primary-50/40">
                    <button onClick={() => handleResumeHeldBill(bill)} className="flex flex-1 items-center gap-3 text-left">
                      <PlayCircle className="h-5 w-5 shrink-0 text-primary-600" />
                      <span>
                        <span className="block text-sm font-semibold text-gray-900">
                          {bill.tableNumber ? `Table ${bill.tableNumber}` : (ORDER_TYPES.find(t => t.value === bill.orderType)?.label || 'Order')}
                        </span>
                        <span className="block text-xs text-gray-500">{bill.items?.length || 0} items · ₹{bill.netAmount?.toFixed(2)}</span>
                      </span>
                    </button>
                    <button onClick={() => handleDeleteHeldBill(bill.id)} className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete held order">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
