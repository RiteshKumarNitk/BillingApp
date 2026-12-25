'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import {
  CheckCircle2, Clock, ExternalLink, EyeOff, Film, Flag, History, ImageIcon, MessageSquareText, Music2, RotateCcw, ShieldCheck, Star, Tag, Trash2,
} from 'lucide-react';
import { decideDiscoverReport } from '@/lib/actions/discoverModeration';
import type { ModerationHistoryRow, ModerationItem, ModerationReport } from '@/lib/discover/adminModeration';
import { MODERATION_NOTE_MAX, STATE_LABELS, reasonLabel, type ModerationDecision, type ModerationState } from '@/lib/discover/moderationView';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import type { Tone } from '@/lib/ui/status';
import { cn } from '@/lib/ui/cn';

type Tab = 'queue' | 'removed' | 'history';
type KindFilter = 'all' | 'post' | 'review';

const STATE_TONES: Record<ModerationState, Tone> = {
  HIDDEN_BY_REPORTS: 'danger',
  REPORTED_VISIBLE: 'warning',
  HIDDEN_BY_CAFE: 'neutral',
  REMOVED: 'neutral',
  VISIBLE: 'success',
};
const DECISION_LABELS: Record<ModerationDecision, string> = { KEEP: 'Kept', REMOVE: 'Removed', RESTORE: 'Restored', DELETE: 'Deleted' };
const DECISION_TONES: Record<ModerationDecision, Tone> = { KEEP: 'success', REMOVE: 'warning', RESTORE: 'info', DELETE: 'danger' };
const DONE: Record<ModerationDecision, string> = {
  KEEP: 'Kept. Its reports are cleared, and it is visible in Discover.',
  REMOVE: 'Removed. Customers no longer see it, and the cafe can’t show it again.',
  RESTORE: 'Restored. It is visible in Discover again.',
  DELETE: 'Deleted permanently.',
};

const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true });
const fullDate = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const noteOf = (details: string) => { const i = details.indexOf(' Note: '); return i === -1 ? null : details.slice(i + 7); };
const plainDetails = (details: string) => details.replace(/\s*\[discover:[^\]]+\]/, '');

function When({ iso, className }: { iso: string; className?: string }) {
  return <time dateTime={iso} title={fullDate(iso)} className={className} suppressHydrationWarning>{ago(iso)}</time>;
}

export default function DiscoverReportsClient({ queue, removed, history, threshold }: { queue: ModerationItem[]; removed: ModerationItem[]; history: ModerationHistoryRow[]; threshold: number }) {
  const router = useRouter();
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('queue');
  const [kind, setKind] = useState<KindFilter>('all');
  const [busy, setBusy] = useState<string | null>(null);

  const hiddenCount = queue.filter((i) => i.state === 'HIDDEN_BY_REPORTS').length;
  const list = useMemo(() => {
    const items = tab === 'removed' ? removed : queue;
    return kind === 'all' ? items : items.filter((i) => i.kind === kind);
  }, [tab, kind, queue, removed]);

  const decide = async (item: ModerationItem, decision: ModerationDecision, note: string) => {
    const what = item.kind === 'post' ? 'post' : 'review';
    if (decision === 'REMOVE') {
      const ok = await confirm({
        title: `Remove this ${what}?`,
        message: item.kind === 'post'
          ? 'Customers stop seeing it, and the cafe can’t show it again (they can still delete it). You can restore it later from the Removed tab.'
          : 'Customers stop seeing it; only the reviewer still sees it, marked as hidden. You can restore it later from the Removed tab.',
        confirmLabel: 'Remove',
        tone: 'danger',
      });
      if (!ok) return;
    }
    if (decision === 'DELETE') {
      const ok = await confirm({
        title: `Delete this ${what} permanently?`,
        message: item.kind === 'post'
          ? 'The post, its photos or video, likes, saves and reports are deleted. This can’t be undone. Use it for content that must not be kept, such as illegal material.'
          : 'The review and its reports are deleted. This can’t be undone, and the customer could write a new review of this cafe.',
        confirmLabel: 'Delete permanently',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusy(`${item.id}:${decision}`);
    const res = await decideDiscoverReport({ kind: item.kind, id: item.id, decision, note: note || null });
    setBusy(null);
    if (!res.ok) { addToast('error', res.error); router.refresh(); return; }
    addToast('success', DONE[decision]);
    router.refresh();
  };

  const tabs: { key: Tab; label: string; icon: typeof Flag; n?: number }[] = [
    { key: 'queue', label: 'Waiting', icon: Flag, n: queue.length },
    { key: 'removed', label: 'Removed', icon: EyeOff, n: removed.length },
    { key: 'history', label: 'History', icon: History },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Summary label="Waiting for a decision" value={queue.length} hint={queue.length ? `Oldest ${oldestWaiting(queue)}` : 'Nothing to review'} tone={queue.length ? 'warning' : 'success'} />
        <Summary label="Hidden from customers" value={hiddenCount} hint={`Reached ${threshold} reports`} tone={hiddenCount ? 'danger' : 'success'} />
        <Summary label="Removed by CafeOS" value={removed.length} hint="Can be restored" tone="neutral" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Reports" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={cn(
                  'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                  active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                )}
              >
                <t.icon className="h-4 w-4" aria-hidden />
                {t.label}
                {!!t.n && (
                  <span className={cn('min-w-5 rounded-full px-1.5 text-center text-xs font-semibold leading-5 tabular-nums', t.key === 'queue' ? 'bg-amber-400 text-amber-950' : active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600')}>
                    {t.n}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {tab !== 'history' && (
          <div className="inline-flex self-start rounded-lg border border-gray-200 bg-white p-0.5 text-sm" role="group" aria-label="Show">
            {(['all', 'post', 'review'] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cn('h-8 rounded-md px-3 font-medium transition-colors', kind === k ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50')}
              >
                {k === 'all' ? 'All' : k === 'post' ? 'Posts' : 'Reviews'}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'history' ? (
        <HistoryTable rows={history} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={tab === 'queue' ? <ShieldCheck className="h-6 w-6" /> : <EyeOff className="h-6 w-6" />}
          title={tab === 'queue' ? 'No reports waiting' : 'Nothing removed'}
          description={tab === 'queue'
            ? 'When someone reports a post or review in the CafeOS app, it shows up here.'
            : 'Posts and reviews you remove after a report are listed here, so you can restore them.'}
        />
      ) : (
        <ul className="space-y-4">
          {list.map((item) => (
            <li key={`${item.kind}:${item.id}`}>
              <ItemCard item={item} mode={tab === 'removed' ? 'removed' : 'queue'} busy={busy} onDecide={decide} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function oldestWaiting(queue: ModerationItem[]) {
  const oldest = queue.map((i) => i.waitingSince).filter((x): x is string => !!x).sort()[0];
  return oldest ? `waiting ${formatDistanceToNow(new Date(oldest))}` : '';
}

function Summary({ label, value, hint, tone }: { label: string; value: number; hint: string; tone: Tone }) {
  const ring: Record<Tone, string> = {
    warning: 'border-amber-200 bg-amber-50/60', danger: 'border-red-200 bg-red-50/60', success: 'border-emerald-200 bg-emerald-50/50',
    neutral: 'border-gray-200/80 bg-white', primary: 'border-gray-200/80 bg-white', info: 'border-gray-200/80 bg-white',
  };
  return (
    <div className={cn('rounded-2xl border p-3 shadow-card sm:p-4', ring[tone])}>
      <p className="text-[11px] font-medium uppercase leading-tight tracking-wide text-gray-500 sm:text-xs">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900 sm:text-2xl">{value}</p>
      <p className="mt-0.5 hidden text-xs text-gray-500 sm:block" suppressHydrationWarning>{hint}</p>
    </div>
  );
}

function ItemCard({ item, mode, busy, onDecide }: { item: ModerationItem; mode: 'queue' | 'removed'; busy: string | null; onDecide: (item: ModerationItem, d: ModerationDecision, note: string) => void }) {
  const [note, setNote] = useState('');
  const isBusy = (d: ModerationDecision) => busy === `${item.id}:${d}`;
  const anyBusy = !!busy && busy.startsWith(`${item.id}:`);
  const keepLabel = item.state === 'HIDDEN_BY_REPORTS' ? 'Keep and show again' : 'Keep, nothing wrong';

  return (
    <article data-item-id={item.id} className={cn('overflow-hidden rounded-2xl border bg-white shadow-card', item.state === 'HIDDEN_BY_REPORTS' ? 'border-red-200' : 'border-gray-200/80')}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-gray-100 px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900">
          {item.kind === 'post'
            ? (item.media?.[0]?.type === 'video' ? <Film className="h-4 w-4 text-gray-500" aria-hidden /> : <ImageIcon className="h-4 w-4 text-gray-500" aria-hidden />)
            : <MessageSquareText className="h-4 w-4 text-gray-500" aria-hidden />}
          {item.kind === 'post' ? (item.media?.[0]?.type === 'video' ? 'Video post' : 'Photo post') : 'Review'}
        </span>
        <span className="text-sm text-gray-500">
          at <Link href={`/tenants/${item.cafe.id}`} className="font-medium text-primary-700 hover:text-primary-800">{item.cafe.name}</Link>
          <a href={item.cafe.url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex align-middle text-gray-400 hover:text-gray-600" aria-label={`Open ${item.cafe.name} in a new tab`}>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </span>
        <span className="text-xs text-gray-400">Posted <When iso={item.createdAt} /></span>
        <Badge tone={STATE_TONES[item.state]} dot className="ml-auto">{STATE_LABELS[item.state]}</Badge>
      </header>

      <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
        <div>{item.kind === 'post' ? <MediaPreview item={item} /> : <ReviewPreview item={item} />}</div>
        <div className="min-w-0 space-y-4">
          {item.kind === 'post' ? <PostText item={item} /> : <ReviewText item={item} />}
          {mode === 'queue' ? <ReportsBlock item={item} /> : <DecisionBlock item={item} />}
        </div>
      </div>

      <footer className="space-y-3 border-t border-gray-100 bg-gray-50/60 px-4 py-3">
        <label className="block">
          <span className="sr-only">Note for the audit log</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={MODERATION_NOTE_MAX}
            rows={1}
            placeholder="Note for the audit log (optional), e.g. why you decided this"
            className="block w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'queue' ? (
            <>
              <Button size="sm" icon={<CheckCircle2 className="h-4 w-4" aria-hidden />} loading={isBusy('KEEP')} disabled={anyBusy} onClick={() => onDecide(item, 'KEEP', note)}>{keepLabel}</Button>
              <Button size="sm" variant="dangerSoft" icon={<EyeOff className="h-4 w-4" aria-hidden />} loading={isBusy('REMOVE')} disabled={anyBusy} onClick={() => onDecide(item, 'REMOVE', note)}>Remove</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" icon={<RotateCcw className="h-4 w-4" aria-hidden />} loading={isBusy('RESTORE')} disabled={anyBusy} onClick={() => onDecide(item, 'RESTORE', note)}>Restore</Button>
          )}
          <Button size="sm" variant="ghost" className="ml-auto text-red-700 hover:bg-red-50 hover:text-red-800" icon={<Trash2 className="h-4 w-4" aria-hidden />} loading={isBusy('DELETE')} disabled={anyBusy} onClick={() => onDecide(item, 'DELETE', note)}>
            Delete permanently
          </Button>
        </div>
      </footer>
    </article>
  );
}

function MediaPreview({ item }: { item: ModerationItem }) {
  const media = item.media ?? [];
  if (media.length === 0) return <div className="flex aspect-[4/5] items-center justify-center rounded-xl bg-gray-100 text-xs text-gray-500">No media</div>;
  const [first, ...rest] = media;
  return (
    <div className="space-y-2">
      {first.type === 'video' ? (
        <video src={first.url} poster={first.posterUrl ?? undefined} controls preload="none" playsInline className="aspect-[9/16] max-h-80 w-full rounded-xl bg-black object-contain" aria-label="Reported video" />
      ) : (
        <a href={first.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl bg-gray-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={first.thumbUrl} alt="Reported photo 1 (opens full size)" className="aspect-[4/5] w-full object-cover" loading="lazy" />
        </a>
      )}
      {rest.length > 0 && (
        <ul className="flex gap-1.5 overflow-x-auto" aria-label="More photos">
          {rest.map((m, i) => (
            <li key={m.url} className="shrink-0">
              <a href={m.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.thumbUrl} alt={`Reported photo ${i + 2} (opens full size)`} className="h-14 w-14 object-cover" loading="lazy" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn('h-4 w-4', n <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300')} aria-hidden />)}
    </span>
  );
}

function ReviewPreview({ item }: { item: ModerationItem }) {
  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <Stars rating={item.rating ?? 0} />
      <p className="mt-2 text-sm font-medium text-gray-900">{item.reviewer}</p>
      <p className="text-xs text-gray-500">Name as customers see it</p>
    </div>
  );
}

function Expandable({ text, empty }: { text: string; empty: string }) {
  const [open, setOpen] = useState(false);
  if (!text.trim()) return <p className="text-sm italic text-gray-400">{empty}</p>;
  const long = text.length > 280;
  return (
    <div>
      <p className={cn('whitespace-pre-line break-words text-sm text-gray-800', !open && long && 'line-clamp-4')}>{text}</p>
      {long && <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-xs font-medium text-primary-700 hover:text-primary-800">{open ? 'Show less' : 'Show all'}</button>}
    </div>
  );
}

function PostText({ item }: { item: ModerationItem }) {
  return (
    <div className="space-y-2">
      <Expandable text={item.caption ?? ''} empty="No caption" />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
        {item.music && <span className="inline-flex items-center gap-1"><Music2 className="h-3.5 w-3.5" aria-hidden />{item.music}</span>}
        {item.product && <span className="inline-flex items-center gap-1"><Tag className="h-3.5 w-3.5" aria-hidden />{item.product}</span>}
        <span>{item.likes ?? 0} {item.likes === 1 ? 'like' : 'likes'} · {item.saves ?? 0} {item.saves === 1 ? 'save' : 'saves'}</span>
      </div>
    </div>
  );
}

function ReviewText({ item }: { item: ModerationItem }) {
  return <Expandable text={item.comment ?? ''} empty="Rating only, no written review" />;
}

function ReportRow({ r }: { r: ModerationReport }) {
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-gray-100 bg-white px-3 py-2 sm:flex-row sm:items-start sm:gap-3">
      <div className="flex shrink-0 items-center gap-2">
        <Badge tone={r.reason === 'OTHER' ? 'neutral' : 'warning'}>{reasonLabel(r.reason)}</Badge>
        <span className="text-xs text-gray-500">{r.from === 'cafe' ? 'from the cafe' : 'from a customer'}</span>
      </div>
      <p className="min-w-0 flex-1 break-words text-sm text-gray-700">{r.details || <span className="italic text-gray-400">No details given</span>}</p>
      <When iso={r.createdAt} className="shrink-0 text-xs text-gray-400" />
    </li>
  );
}

function ReportsBlock({ item }: { item: ModerationItem }) {
  return (
    <section aria-label="Reports" className="rounded-xl bg-amber-50/50 p-3 ring-1 ring-inset ring-amber-100">
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-gray-900">
        <Flag className="h-4 w-4 text-amber-600" aria-hidden />
        <span className="font-semibold">{item.pendingCount} {item.pendingCount === 1 ? 'report' : 'reports'}{item.lastDecision ? ' since the last check' : ''}</span>
        {item.reasonSummary && <span className="text-gray-600">· {item.reasonSummary}</span>}
        {item.waitingSince && <span className="inline-flex items-center gap-1 text-xs text-gray-500"><Clock className="h-3.5 w-3.5" aria-hidden />first <When iso={item.waitingSince} /></span>}
      </p>
      {item.pending.length > 0 && <ul className="mt-2 space-y-1.5">{item.pending.map((r) => <ReportRow key={r.id} r={r} />)}</ul>}
      {item.earlier.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-xs font-medium text-gray-600 hover:text-gray-900">
            {item.earlier.length} earlier {item.earlier.length === 1 ? 'report' : 'reports'}, already checked{item.lastDecision ? ` (${DECISION_LABELS[item.lastDecision.decision].toLowerCase()} ${ago(item.lastDecision.at)})` : ''}
          </summary>
          <ul className="mt-2 space-y-1.5">{item.earlier.map((r) => <ReportRow key={r.id} r={r} />)}</ul>
        </details>
      )}
    </section>
  );
}

function DecisionBlock({ item }: { item: ModerationItem }) {
  const d = item.lastDecision;
  const note = d ? noteOf(d.details) : null;
  return (
    <section aria-label="Decision" className="space-y-2 rounded-xl bg-gray-50 p-3 text-sm">
      <p className="text-gray-900">
        {d ? <>Removed <When iso={d.at} />{d.by ? <> by <span className="font-medium">{d.by}</span></> : null}</> : 'Removed by CafeOS'}
        {item.reasonSummary && <span className="text-gray-600"> · reported as {item.reasonSummary}</span>}
      </p>
      {note && <p className="text-gray-700"><span className="font-medium">Note:</span> {note}</p>}
      {item.earlier.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-medium text-gray-600 hover:text-gray-900">{item.earlier.length} {item.earlier.length === 1 ? 'report' : 'reports'}</summary>
          <ul className="mt-2 space-y-1.5">{item.earlier.map((r) => <ReportRow key={r.id} r={r} />)}</ul>
        </details>
      )}
    </section>
  );
}

function HistoryTable({ rows }: { rows: ModerationHistoryRow[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={<History className="h-6 w-6" />} title="No decisions yet" description="Every Keep, Remove, Restore and Delete is recorded here and in the audit log." />;
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-card">
      <ul className="divide-y divide-gray-100">
        {rows.map((r) => (
          <li key={r.id} className="grid gap-1 px-4 py-3 text-sm md:grid-cols-[140px_100px_minmax(0,1fr)_200px] md:items-start md:gap-4">
            <When iso={r.at} className="text-xs text-gray-500 md:pt-0.5" />
            <span><Badge tone={DECISION_TONES[r.decision]}>{DECISION_LABELS[r.decision]}</Badge></span>
            <p className="min-w-0 break-words text-gray-800">{plainDetails(r.details)}</p>
            <span className="truncate text-xs text-gray-500 md:pt-0.5" title={r.by ?? undefined}>{r.by ?? 'Unknown'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
