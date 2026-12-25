'use client';

import { useSyncExternalStore } from 'react';
import { Lightbulb, X } from 'lucide-react';

// Shown on the billing screen until a cafe's first bill (docs/ONBOARDING.md, "First bill"). Three
// short steps that match the cafe billing screen; "Got it" hides it on this device.
const KEY = 'cafeos-first-bill-guide-dismissed';
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => { listeners.delete(fn); window.removeEventListener('storage', fn); };
};

export function FirstBillGuide() {
  const dismissed = useSyncExternalStore(subscribe, () => window.localStorage.getItem(KEY) === '1', () => true);
  if (dismissed) return null;
  const close = () => {
    window.localStorage.setItem(KEY, '1');
    listeners.forEach((fn) => fn());
  };
  return (
    <aside aria-label="Your first bill" data-testid="first-bill-guide" className="fixed bottom-24 left-4 z-40 w-[min(22rem,calc(100vw-2rem))] lg:bottom-4 rounded-2xl border border-primary-200 bg-white p-4 shadow-xl lg:left-auto lg:right-[25rem]">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Lightbulb className="h-4 w-4 text-primary-600" aria-hidden /> Your first bill in 3 steps</p>
        <button type="button" onClick={close} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close the guide"><X className="h-4 w-4" /></button>
      </div>
      <ol className="mt-3 space-y-2 text-sm text-gray-700">
        <li><span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-800">1</span>Tap items to add them to the order.</li>
        <li><span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-800">2</span>Pick how the customer pays: Cash, Card or UPI.</li>
        <li><span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-800">3</span>Press <strong>Place order</strong>. The bill opens, ready to print or share.</li>
      </ol>
      <p className="mt-3 text-xs text-gray-500">Not paying yet? <strong>Hold</strong> keeps the order open for later.</p>
      <button type="button" onClick={close} className="mt-3 w-full rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700">Got it</button>
    </aside>
  );
}
