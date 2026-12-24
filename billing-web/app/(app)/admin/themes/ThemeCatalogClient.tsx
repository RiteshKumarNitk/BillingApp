'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { setThemeAvailability } from '@/lib/actions/websiteStudio';
import { THEME_CATEGORY_LABELS, type ThemeCategory } from '@/lib/website/studio/themes';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/ui/cn';

export interface CatalogRow {
  id: string;
  name: string;
  version: number;
  bestFor: string;
  description: string;
  screenshot: string;
  categories: ThemeCategory[];
  active: boolean;
  liveSites: number;
  drafts: number;
  plans: string[];
}

export default function ThemeCatalogClient({ rows, activeCount }: { rows: CatalogRow[]; activeCount: number }) {
  const router = useRouter();
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [pending, setPending] = useState<string | null>(null);

  const toggle = async (row: CatalogRow) => {
    const next = !row.active;
    if (!next) {
      const ok = await confirm({
        title: `Switch off ${row.name}?`,
        message: `Stores won't be able to pick it any more.${row.liveSites ? ` The ${row.liveSites} live ${row.liveSites === 1 ? 'website' : 'websites'} using it keep working and stay editable.` : ''}`,
        confirmLabel: 'Switch off',
      });
      if (!ok) return;
    }
    setPending(row.id);
    const res = await setThemeAvailability(row.id, next);
    setPending(null);
    if (!res.ok) { addToast('error', res.error); return; }
    addToast('success', `${row.name} is ${next ? 'available to stores' : 'switched off'}.`);
    router.refresh();
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((r) => (
        <article key={r.id} className={cn('flex flex-col overflow-hidden rounded-2xl border bg-white shadow-card', r.active ? 'border-gray-200/80' : 'border-dashed border-gray-300')}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={r.screenshot} alt={`${r.name} theme`} className={cn('aspect-[16/9] w-full object-cover object-top', !r.active && 'opacity-50 grayscale')} />
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-gray-900">{r.name} <span className="text-xs font-normal text-gray-400">v{r.version}</span></h3>
                <p className="text-xs text-gray-500">{r.bestFor}</p>
              </div>
              {r.active ? <Badge tone="success" dot>Available</Badge> : <Badge tone="neutral" dot>Switched off</Badge>}
            </div>
            <div className="flex flex-wrap gap-1">{r.categories.map((c) => <span key={c} className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">{THEME_CATEGORY_LABELS[c]}</span>)}</div>
            <dl className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-gray-50 py-2"><dt className="text-[11px] text-gray-500">Live websites</dt><dd className="text-base font-semibold tabular-nums text-gray-900">{r.liveSites}</dd></div>
              <div className="rounded-lg bg-gray-50 py-2"><dt className="text-[11px] text-gray-500">Unpublished drafts</dt><dd className="text-base font-semibold tabular-nums text-gray-900">{r.drafts}</dd></div>
            </dl>
            <p className="text-xs text-gray-500"><span className="font-medium text-gray-700">Plans: </span>{r.plans.length ? r.plans.join(', ') : 'none of the active plans'}</p>
            <div className="mt-auto flex items-center justify-between gap-2 pt-1">
              <a href={`/website-themes/${r.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline">Open demo <ExternalLink className="h-3 w-3" aria-hidden /></a>
              <button type="button" role="switch" aria-checked={r.active} aria-label={`${r.name} available to stores`}
                disabled={pending === r.id || (r.active && activeCount <= 1)} title={r.active && activeCount <= 1 ? 'At least one theme must stay available' : undefined}
                onClick={() => void toggle(r)}
                className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50', r.active ? 'bg-primary-600' : 'bg-gray-300')}>
                <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', r.active ? 'translate-x-[22px]' : 'translate-x-0.5')} />
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
