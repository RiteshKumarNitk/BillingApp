'use client';

import { useSyncExternalStore, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, ExternalLink, Copy, Check, Brush, Palette, Eye, Rocket, Wand2, Undo2, Trash2, History, Save, Mail, Globe, MousePointerClick } from 'lucide-react';
import type { SiteConfig, SiteData } from '@/lib/website/studio/types';
import { getStudioTheme, isStudioTheme } from '@/lib/website/studio/themes';
import { publishProblems } from '@/lib/website/studio/checks';
import { contrastWarnings } from '@/lib/website/studio/tokens';
import { Button } from '@/components/ui/Button';
import { PanelSection, Notice } from '../controls';
import type { StudioTab } from '../tabs';
import { cn } from '@/lib/ui/cn';

export type Busy = null | 'save' | 'publish' | 'discard' | 'rollback';

export interface StudioStatus {
  liveKind: 'studio' | 'classic' | 'none';
  liveTheme: string | null;
  dirty: boolean;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  publishedAt: string | null;
  canRollback: boolean;
  siteUrl: string;
  busy: Busy;
}

export interface StudioActions {
  save: () => void;
  publish: () => void;
  revert: () => void;
  discard: () => void;
  rollback: () => void;
  previewDraft: () => void;
  goTo: (tab: StudioTab) => void;
  startSetup: () => void;
}

export interface WebsiteStats {
  visits7: number;
  visits30: number;
  unreadLeads: number;
  leads: { id: string; name: string; email: string; phone: string | null; message: string; createdAt: string; read: boolean }[];
}

const noop = () => () => {};
function formatWhen(iso: string) {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
/** Formatted in the browser only, so server and client HTML never disagree about time zones. */
export function When({ iso, fallback = '' }: { iso: string | null; fallback?: string }) {
  const text = useSyncExternalStore(noop, () => (iso ? formatWhen(iso) : fallback), () => '');
  return <time dateTime={iso ?? undefined}>{text}</time>;
}

export function StatusBadge({ status }: { status: StudioStatus }) {
  const [label, tone] = status.dirty ? ['Unsaved changes', 'bg-amber-100 text-amber-800']
    : status.hasDraft ? ['Draft saved · not live', 'bg-sky-100 text-sky-800']
      : status.liveKind === 'studio' ? ['Published', 'bg-emerald-100 text-emerald-800']
        : status.liveKind === 'classic' ? ['Classic site live', 'bg-gray-100 text-gray-700']
          : ['Not published', 'bg-gray-100 text-gray-700'];
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold', tone)}><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />{label}</span>;
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" onClick={() => { void navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }); }}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />} {copied ? 'Copied' : 'Copy link'}
    </button>
  );
}

export function OverviewPanel({ config, status, actions, stats, demo }: { config: SiteConfig; status: StudioStatus; actions: StudioActions; stats: WebsiteStats | null; demo: boolean }) {
  const draftTheme = getStudioTheme(config.theme);
  const liveName = status.liveKind === 'studio' && isStudioTheme(status.liveTheme) ? getStudioTheme(status.liveTheme).name : status.liveTheme;
  const changed = status.dirty || status.hasDraft;

  return (
    <div>
      {status.liveKind === 'none' && !demo && (
        <div className="border-b border-gray-100 bg-gradient-to-br from-primary-50 to-white px-5 py-5">
          <p className="text-sm font-semibold text-gray-900">Your website isn&apos;t live yet</p>
          <p className="mt-1 text-[13px] leading-5 text-gray-600">The guided setup takes about five minutes: pick a theme, add your logo and details, check the preview and publish.</p>
          <Button size="sm" className="mt-3" icon={<Wand2 className="h-4 w-4" aria-hidden />} onClick={actions.startSetup}>Start guided setup</Button>
        </div>
      )}

      {status.liveKind === 'classic' && (
        <div className="border-b border-gray-100 px-5 py-4">
          <Notice tone="info">
            Your live website uses the classic theme <strong>{liveName}</strong>. It stays online until you publish from Website Studio; after that you can switch back once with <em>Restore previous version</em>.{' '}
            <a href="/website-builder" className="font-medium underline">Open the classic editor</a>
          </Notice>
        </div>
      )}

      <PanelSection title="Live website">
        <div className="flex items-center gap-3">
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', status.liveKind === 'none' ? 'bg-gray-100 text-gray-400' : 'bg-emerald-50 text-emerald-600')}><Globe className="h-5 w-5" aria-hidden /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900">{status.liveKind === 'none' ? 'Not published yet' : `Online · ${liveName ?? 'website'}`}</p>
            <p className="text-xs text-gray-500">{status.publishedAt ? <>Last published <When iso={status.publishedAt} /></> : status.liveKind === 'classic' ? 'Published with the classic builder' : 'Publish to put your website online'}</p>
          </div>
        </div>
        <p className="break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-800">{status.siteUrl}</p>
        {status.liveKind !== 'none' && !demo && (
          <div className="flex flex-wrap gap-2">
            <a href={status.siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gray-900 px-3 text-xs font-semibold text-white hover:bg-gray-800">View live website <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a>
            <CopyLink url={status.siteUrl} />
          </div>
        )}
      </PanelSection>

      <PanelSection title="Your draft" description={changed ? 'Changes that visitors can’t see yet.' : 'Matches your live website.'}>
        <button type="button" onClick={() => actions.goTo('themes')} className="group block w-full overflow-hidden rounded-xl border border-gray-200 text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={draftTheme.screenshots.desktop} alt={`${draftTheme.name} theme`} className="aspect-[16/9] w-full object-cover object-top transition group-hover:opacity-90" />
          <span className="flex items-center justify-between px-3 py-2">
            <span className="text-[13px] font-medium text-gray-900">{draftTheme.name}</span>
            <StatusBadge status={status} />
          </span>
        </button>
        {status.draftUpdatedAt && <p className="text-xs text-gray-500">Draft last saved <When iso={status.draftUpdatedAt} /></p>}
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Customize', icon: Brush, onClick: () => actions.goTo('brand') },
            { label: 'Change theme', icon: Palette, onClick: () => actions.goTo('themes') },
            { label: 'Preview draft', icon: Eye, onClick: actions.previewDraft, hidden: demo },
            { label: changed || status.liveKind !== 'studio' ? 'Publish changes' : 'Publish', icon: Rocket, onClick: () => actions.goTo('publish'), hidden: demo },
          ].filter((a) => !a.hidden).map((a) => (
            <button key={a.label} type="button" onClick={a.onClick} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-gray-800 hover:border-gray-300 hover:bg-gray-50">
              <a.icon className="h-4 w-4 text-gray-500" aria-hidden /> {a.label}
            </button>
          ))}
        </div>
      </PanelSection>

      {stats && (
        <PanelSection title="Activity" description="Visits are counted on your live website only.">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-gray-50 px-2 py-2.5"><p className="text-lg font-semibold tabular-nums text-gray-900">{stats.visits7}</p><p className="text-[11px] text-gray-500">visits, 7 days</p></div>
            <div className="rounded-lg bg-gray-50 px-2 py-2.5"><p className="text-lg font-semibold tabular-nums text-gray-900">{stats.visits30}</p><p className="text-[11px] text-gray-500">visits, 30 days</p></div>
            <div className="rounded-lg bg-gray-50 px-2 py-2.5"><p className="text-lg font-semibold tabular-nums text-gray-900">{stats.unreadLeads}</p><p className="text-[11px] text-gray-500">new messages</p></div>
          </div>
          {stats.leads.length > 0 ? (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {stats.leads.map((l) => (
                <li key={l.id} className="px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] font-medium text-gray-900">{l.name}{!l.read && <span className="ml-1.5 rounded bg-primary-100 px-1 py-px text-[10px] font-semibold text-primary-700">New</span>}</p>
                    <span className="shrink-0 text-[11px] text-gray-400"><When iso={l.createdAt} /></span>
                  </div>
                  <p className="line-clamp-2 text-xs text-gray-600">{l.message}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 text-[11px]">
                    <a href={`mailto:${l.email}`} className="inline-flex items-center gap-1 text-primary-700 hover:underline"><Mail className="h-3 w-3" aria-hidden />{l.email}</a>
                    {l.phone && <a href={`tel:${l.phone}`} className="text-primary-700 hover:underline">{l.phone}</a>}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 text-xs text-gray-500"><MousePointerClick className="h-4 w-4" aria-hidden /> Messages sent from your website&apos;s contact form will appear here.</p>
          )}
        </PanelSection>
      )}
    </div>
  );
}

export function PublishPanel({ config, data, status, actions, demo }: { config: SiteConfig; data: SiteData; status: StudioStatus; actions: StudioActions; demo: boolean }) {
  const problems = publishProblems(config, data.products.length);
  const warnings = contrastWarnings(config);
  const checks = [
    { ok: !!config.brand.siteName.trim(), label: 'Restaurant name added', tab: 'brand' as StudioTab },
    { ok: !!config.brand.logoUrl, label: 'Logo uploaded', tab: 'brand' as StudioTab, optional: true },
    { ok: (() => { const h = config.sections.find((s) => s.type === 'hero'); return !!(h && h.type === 'hero' && h.data.heading.trim()); })(), label: 'Hero headline written', tab: 'sections' as StudioTab },
    { ok: !!(config.contact.phone.trim() || config.contact.email.trim()), label: 'Phone or email for customers', tab: 'content' as StudioTab },
    { ok: Object.keys(config.contact.hours).length > 0, label: 'Opening hours', tab: 'content' as StudioTab, optional: true },
    { ok: data.products.length > 0, label: `${data.products.length} menu items available online`, tab: 'menu' as StudioTab },
    { ok: warnings.length === 0, label: 'Text is easy to read on your colours', tab: 'brand' as StudioTab, optional: true },
  ];
  const nothingToPublish = status.liveKind === 'studio' && !status.dirty && !status.hasDraft;

  return (
    <div>
      <PanelSection title="Before you publish" description="Required items must be done. Suggestions make your website better but don't block publishing.">
        <ul className="space-y-1">
          {checks.map((c) => (
            <li key={c.label}>
              <button type="button" onClick={() => actions.goTo(c.tab)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-gray-50">
                {c.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Done" />
                  : c.optional ? <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-label="Suggested" />
                    : <XCircle className="h-4 w-4 shrink-0 text-red-500" aria-label="Required" />}
                <span className={cn('flex-1 text-[13px]', c.ok ? 'text-gray-700' : 'text-gray-900')}>{c.label}</span>
                {!c.ok && <span className={cn('text-[11px] font-medium', c.optional ? 'text-amber-700' : 'text-red-600')}>{c.optional ? 'Suggested' : 'Required'}</span>}
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>

      <PanelSection title={demo ? 'This is a demo' : 'Publish'} description={demo ? 'In the demo nothing is saved or published.' : 'Publishing replaces your live website with this draft in one step. Visitors never see a half-updated site.'}>
        {!demo && (
          <>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2.5">
              <div className="text-xs text-gray-600">
                <p>{status.publishedAt ? <>Last published <When iso={status.publishedAt} /></> : 'Never published from Website Studio'}</p>
                {status.draftUpdatedAt && <p>Draft saved <When iso={status.draftUpdatedAt} /></p>}
              </div>
              <StatusBadge status={status} />
            </div>
            {problems.length > 0 && <Notice tone="danger"><p className="font-medium">Fix before publishing</p><ul className="mt-0.5 list-disc pl-4 text-xs">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}
            <div className="grid gap-2">
              <Button icon={<Rocket className="h-4 w-4" aria-hidden />} loading={status.busy === 'publish'} disabled={!!status.busy || problems.length > 0 || nothingToPublish} onClick={actions.publish}>
                {nothingToPublish ? 'Everything is published' : 'Publish website'}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" icon={<Save className="h-4 w-4" aria-hidden />} loading={status.busy === 'save'} disabled={!!status.busy || !status.dirty} onClick={actions.save}>Save draft</Button>
                <Button variant="outline" size="sm" icon={<Eye className="h-4 w-4" aria-hidden />} onClick={actions.previewDraft}>Preview draft</Button>
              </div>
            </div>
          </>
        )}
      </PanelSection>

      {!demo && (status.dirty || status.hasDraft || status.canRollback) && (
        <PanelSection title="Undo">
          {status.dirty && (
            <button type="button" onClick={actions.revert} className="flex w-full items-start gap-2.5 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50">
              <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden />
              <span><span className="block text-[13px] font-medium text-gray-900">Revert unsaved changes</span><span className="block text-xs text-gray-500">Go back to your last saved draft.</span></span>
            </button>
          )}
          {status.hasDraft && (
            <button type="button" disabled={!!status.busy} onClick={actions.discard} className="flex w-full items-start gap-2.5 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50 disabled:opacity-60">
              <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden />
              <span><span className="block text-[13px] font-medium text-gray-900">Discard draft</span><span className="block text-xs text-gray-500">Delete the saved draft and start again from your live website.</span></span>
            </button>
          )}
          {status.canRollback && (
            <button type="button" disabled={!!status.busy} onClick={actions.rollback} className="flex w-full items-start gap-2.5 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50 disabled:opacity-60">
              <History className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden />
              <span><span className="block text-[13px] font-medium text-gray-900">Restore previous version</span><span className="block text-xs text-gray-500">Put the website you had before your last publish back online.</span></span>
            </button>
          )}
        </PanelSection>
      )}
    </div>
  );
}
