'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { ArrowRight, CheckCircle2, Circle, Smartphone, Sparkles } from 'lucide-react';
import type { SetupStep, SetupSummary } from '@/lib/onboarding/setupProgress';

// Owner dashboard: "Set up your cafe" checklist (lib/onboarding/setupProgress.ts). It disappears
// once every required step is done; "Hide for now" keeps it folded on this device for a week.
const HIDE_MS = 7 * 24 * 3600 * 1000;
const key = (tenantId: string) => `cafeos-setup-hidden:${tenantId}`;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => { listeners.delete(fn); window.removeEventListener('storage', fn); };
};
const notify = () => listeners.forEach((fn) => fn());

export function SetupChecklist({ tenantId, steps, summary }: { tenantId: string; steps: SetupStep[]; summary: SetupSummary }) {
  const hidden = useSyncExternalStore(
    subscribe,
    () => {
      const at = Number(window.localStorage.getItem(key(tenantId)) || 0);
      return at > 0 && Date.now() - at < HIDE_MS;
    },
    () => false,
  );
  const setHidden = (value: boolean) => {
    if (value) window.localStorage.setItem(key(tenantId), String(Date.now()));
    else window.localStorage.removeItem(key(tenantId));
    notify();
  };

  if (hidden) {
    return (
      <button type="button" onClick={() => setHidden(false)} className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3 py-1.5 text-sm font-medium text-primary-800 hover:bg-primary-100">
        <Sparkles className="h-4 w-4" aria-hidden /> Cafe setup {summary.done}/{summary.total} · Show checklist
      </button>
    );
  }

  return (
    <section aria-labelledby="setup-title" className="overflow-hidden rounded-2xl border border-primary-100 bg-white shadow-sm" data-testid="setup-checklist">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 bg-gradient-to-r from-primary-50 to-white px-5 py-4">
        <div>
          <h2 id="setup-title" className="flex items-center gap-2 text-base font-semibold text-gray-900"><Sparkles className="h-4 w-4 text-primary-600" aria-hidden /> Set up your cafe</h2>
          <p className="mt-0.5 text-sm text-gray-600">{summary.done} of {summary.total} done{summary.next ? `. Next: ${summary.next.title.charAt(0).toLowerCase()}${summary.next.title.slice(1)}.` : '.'}</p>
        </div>
        <button type="button" onClick={() => setHidden(true)} className="rounded-lg px-2.5 py-1 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-800">Hide for now</button>
      </div>
      <div className="px-5 pt-4" aria-hidden>
        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-primary-600 transition-[width]" style={{ width: `${summary.percent}%` }} />
        </div>
      </div>
      <p className="sr-only">{summary.percent}% of setup done</p>
      <ol className="divide-y divide-gray-100 px-2 py-2">
        {steps.map((s) => (
          <li key={s.id} className="flex items-start gap-3 rounded-xl px-3 py-3" data-step={s.id} data-done={s.done ? 'yes' : 'no'}>
            {s.done
              ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-label="Done" />
              : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-gray-300" aria-label="Not done yet" />}
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${s.done ? 'text-gray-500 line-through decoration-gray-300' : 'text-gray-900'}`}>
                {s.title}{s.optional && <span className="ml-1.5 text-xs font-normal text-gray-400">optional</span>}
              </p>
              {!s.done && <p className="mt-0.5 text-sm text-gray-500">{s.description}</p>}
            </div>
            {!s.done && (s.href
              ? <Link href={s.href} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-primary-700 hover:bg-primary-50">{s.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>
              : <span className="inline-flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-xs text-gray-500"><Smartphone className="h-3.5 w-3.5" aria-hidden /> In the app</span>)}
          </li>
        ))}
      </ol>
    </section>
  );
}
