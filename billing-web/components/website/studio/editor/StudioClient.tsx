'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Save, Eye, Rocket, PencilLine, MonitorSmartphone, Sparkles } from 'lucide-react';
import type { SiteConfig, SiteData, SitePage, StudioThemeId } from '@/lib/website/studio/types';
import { buildDefaultSiteConfig } from '@/lib/website/studio/defaults';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { publishProblems } from '@/lib/website/studio/checks';
import { STUDIO_MSG, PREVIEW_MSG } from '@/lib/website/studio/messages';
import { saveWebsiteDraft, publishWebsite, discardWebsiteDraft, rollbackWebsite } from '@/lib/actions/websiteStudio';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { SITE_FONT_CLASSES } from '../siteFonts';
import DevicePreview, { type Device } from './DevicePreview';
import { DeviceSwitch } from './ThemeGallery';
import { STUDIO_TABS, type StudioTab } from './tabs';
import BrandPanel from './panels/BrandPanel';
import SectionsPanel from './panels/SectionsPanel';
import ContentPanel from './panels/ContentPanel';
import MenuPanel from './panels/MenuPanel';
import OffersPanel from './panels/OffersPanel';
import SettingsPanel from './panels/SettingsPanel';
import ThemesPanel from './panels/ThemesPanel';
import { OverviewPanel, PublishPanel, StatusBadge, type Busy, type StudioActions, type StudioStatus, type WebsiteStats } from './panels/StatusPanels';
import SetupWizard from './SetupWizard';
import { DemoContext } from './controls';
import { cn } from '@/lib/ui/cn';

export interface StudioInitial {
  config: SiteConfig;
  data: SiteData;
  published: SiteConfig | null;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  publishedAt: string | null;
  canRollback: boolean;
  liveKind: 'studio' | 'classic' | 'none';
  liveTheme: string | null;
}

const PAGES: { id: SitePage; label: string }[] = [
  { id: 'home', label: 'Home' }, { id: 'menu', label: 'Menu' }, { id: 'about', label: 'About' }, { id: 'contact', label: 'Contact' },
];
const SETUP_DONE = 7;

export default function StudioClient({ demo = false, initial, selectable, siteUrl, previewSrc, stats }: {
  demo?: boolean;
  initial: StudioInitial;
  selectable: StudioThemeId[];
  siteUrl: string;
  previewSrc: string;
  stats: WebsiteStats | null;
}) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const data = initial.data;

  const [config, setConfig] = useState(initial.config);
  const configRef = useRef(config);
  useEffect(() => { configRef.current = config; }, [config]);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial.config));
  const [published, setPublished] = useState(initial.published);
  const [hasDraft, setHasDraft] = useState(initial.hasDraft);
  const [draftUpdatedAt, setDraftUpdatedAt] = useState(initial.draftUpdatedAt);
  const [publishedAt, setPublishedAt] = useState(initial.publishedAt);
  const [canRollback, setCanRollback] = useState(initial.canRollback);
  const [liveKind, setLiveKind] = useState(initial.liveKind);
  const [liveTheme, setLiveTheme] = useState(initial.liveTheme);
  const [busy, setBusy] = useState<Busy>(null);
  const [tab, setTab] = useState<StudioTab>(demo ? 'brand' : 'overview');
  const [setup, setSetup] = useState(() => !demo && initial.liveKind === 'none' && (initial.config.meta?.setupStep ?? 0) < SETUP_DONE);
  const [justPublished, setJustPublished] = useState(false);
  const [device, setDevice] = useState<Device>('desktop');
  const [page, setPage] = useState<SitePage>('home');
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');

  const json = useMemo(() => JSON.stringify(config), [config]);
  const dirty = !demo && json !== savedJson;
  const update = useCallback((fn: (c: SiteConfig) => SiteConfig) => setConfig((c) => fn(c)), []);

  // ── Preview iframe: send every change; follow its page changes. ────────────────────────────────
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameReady, setFrameReady] = useState(0);
  const post = useCallback((msg: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage({ source: STUDIO_MSG, ...msg }, window.location.origin);
  }, []);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow) return;
      const m = e.data as { source?: string; type?: string; page?: SitePage };
      if (m?.source !== PREVIEW_MSG) return;
      if (m.type === 'ready') setFrameReady((n) => n + 1);
      if (m.type === 'page' && PAGES.some((p) => p.id === m.page)) setPage(m.page!);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  useEffect(() => { if (frameReady) post({ type: 'config', config }); }, [config, frameReady, post]);
  useEffect(() => { if (frameReady) post({ type: 'page', page }); }, [page, frameReady, post]);
  const focusSection = useCallback((id: string) => { setPage('home'); post({ type: 'scrollTo', sectionId: id }); }, [post]);
  // On a phone the preview takes the whole screen, so show the site at phone size there.
  const showPreview = () => { if (window.innerWidth < 640) setDevice('mobile'); setMobileView('preview'); };

  // ── Unsaved-change guard and Ctrl/Cmd+S. ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const saveConfig = useCallback(async (cfg: SiteConfig, quiet = false): Promise<boolean> => {
    if (demo) return true;
    setBusy('save');
    const res = await saveWebsiteDraft(cfg, draftUpdatedAt);
    setBusy(null);
    if (!res.ok) { addToast('error', res.error); return false; }
    setDraftUpdatedAt(res.data.updatedAt);
    setSavedJson(JSON.stringify(cfg));
    setHasDraft(true);
    if (!quiet) addToast('success', 'Draft saved. Your live website has not changed.');
    return true;
  }, [demo, draftUpdatedAt, addToast]);

  const save = useCallback(() => { void saveConfig(configRef.current); }, [saveConfig]);

  useEffect(() => {
    if (demo) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!busy) save(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [demo, busy, save]);

  const publish = useCallback(async () => {
    const cfg = configRef.current;
    const problems = publishProblems(cfg, data.products.length);
    if (problems.length) { setTab('publish'); addToast('error', problems[0]); return; }
    const replacing = liveKind === 'classic' ? ' It replaces your classic website; you can switch back once with Restore previous version.' : '';
    const ok = await confirm({
      title: liveKind === 'none' ? 'Put your website online?' : 'Publish your changes?',
      message: `Visitors will see this version at ${siteUrl} straight away.${replacing}`,
      confirmLabel: 'Publish',
    });
    if (!ok) return;
    setBusy('publish');
    const res = await publishWebsite(cfg, draftUpdatedAt);
    setBusy(null);
    if (!res.ok) { addToast('error', res.error); return; }
    setPublished(cfg);
    setPublishedAt(res.data.publishedAt);
    setSavedJson(JSON.stringify(cfg));
    setHasDraft(false);
    setDraftUpdatedAt(null);
    setCanRollback(liveKind !== 'none');
    setLiveKind('studio');
    setLiveTheme(cfg.theme);
    setJustPublished(true);
    addToast('success', 'Your website is live.');
  }, [data.products.length, liveKind, siteUrl, draftUpdatedAt, confirm, addToast]);

  const revert = useCallback(() => { setConfig(JSON.parse(savedJson) as SiteConfig); addToast('info', 'Unsaved changes reverted.'); }, [savedJson, addToast]);

  const discard = useCallback(async () => {
    const ok = await confirm({ title: 'Discard your draft?', message: 'Your saved draft and any unsaved changes are deleted. The editor starts again from your live website. This cannot be undone.', confirmLabel: 'Discard draft', tone: 'danger' });
    if (!ok) return;
    setBusy('discard');
    const res = await discardWebsiteDraft();
    setBusy(null);
    if (!res.ok) { addToast('error', res.error); return; }
    const next = published ?? buildDefaultSiteConfig(configRef.current.theme, data);
    setConfig(next);
    setSavedJson(JSON.stringify(next));
    setHasDraft(false);
    setDraftUpdatedAt(null);
    addToast('success', 'Draft discarded.');
  }, [confirm, published, data, addToast]);

  const rollback = useCallback(async () => {
    const ok = await confirm({ title: 'Restore the previous version?', message: 'The website you had before your last publish goes back online, and the current one becomes the version you can restore. Your draft is not changed.', confirmLabel: 'Restore' });
    if (!ok) return;
    setBusy('rollback');
    const res = await rollbackWebsite();
    if (!res.ok) { setBusy(null); addToast('error', res.error); return; }
    window.location.reload();
  }, [confirm, addToast]);

  const previewDraft = useCallback(async () => {
    // Opened first (inside the click) so pop-up blockers allow it, then pointed at the saved draft.
    const w = window.open('about:blank', '_blank');
    if (dirty && !(await saveConfig(configRef.current, true))) { w?.close(); return; }
    if (w) w.location.href = '/studio-preview'; else window.location.href = '/studio-preview';
  }, [dirty, saveConfig]);

  const status: StudioStatus = { liveKind, liveTheme, dirty, hasDraft, draftUpdatedAt, publishedAt, canRollback, siteUrl, busy };
  const actions: StudioActions = {
    save, publish: () => void publish(), revert, discard: () => void discard(), rollback: () => void rollback(), previewDraft: () => void previewDraft(),
    goTo: (t) => { setTab(t); setSetup(false); setMobileView('edit'); },
    startSetup: () => { setConfig((c) => ({ ...c, meta: { ...c.meta, setupStep: (c.meta?.setupStep ?? 0) >= SETUP_DONE ? 0 : c.meta?.setupStep } })); setSetup(true); },
  };
  const panelProps = { config, update, data, demo };
  const meta = STUDIO_TABS.find((t) => t.id === tab)!;

  const panel = (() => {
    switch (tab) {
      case 'overview': return <OverviewPanel config={config} status={status} actions={actions} stats={stats} demo={demo} />;
      case 'themes': return <ThemesPanel {...panelProps} selectable={selectable} liveTheme={liveKind === 'studio' ? liveTheme : null}
        onApplied={(id) => addToast('success', `${getStudioTheme(id).name} applied to your ${demo ? 'demo' : 'draft'}.`)} />;
      case 'brand': return <BrandPanel {...panelProps} />;
      case 'sections': return <SectionsPanel {...panelProps} goTo={actions.goTo} focusSection={focusSection} />;
      case 'content': return <ContentPanel {...panelProps} />;
      case 'menu': return <MenuPanel {...panelProps} />;
      case 'offers': return <OffersPanel {...panelProps} focusSection={focusSection} />;
      case 'settings': return <SettingsPanel {...panelProps} siteUrl={siteUrl} />;
      case 'publish': return <PublishPanel config={config} data={data} status={status} actions={actions} demo={demo} />;
    }
  })();

  return (
    <DemoContext.Provider value={demo}>
    <div className={cn(SITE_FONT_CLASSES, 'flex h-full min-h-0 flex-col bg-white')}>
      {/* Toolbar */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-gray-200 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-[15px] font-semibold text-gray-900">{demo ? 'Theme customizer' : 'Website Studio'}</h1>
          {demo ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"><Sparkles className="h-3 w-3" aria-hidden /> Demo · nothing is saved</span> : <StatusBadge status={status} />}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="studio-page">Previewed page</label>
          <select id="studio-page" value={page} onChange={(e) => { setPage(e.target.value as SitePage); showPreview(); }}
            className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs font-medium text-gray-700">
            {PAGES.map((p) => <option key={p.id} value={p.id}>{p.label} page</option>)}
          </select>
          <div className="hidden sm:block"><DeviceSwitch value={device} onChange={setDevice} /></div>
          {demo ? (
            <Link href="/auth/register" className="inline-flex h-8 items-center rounded-lg bg-gray-900 px-3 text-xs font-semibold text-white hover:bg-gray-800">Create your website</Link>
          ) : (
            <>
              <Button variant="outline" size="sm" icon={<Save className="h-4 w-4" aria-hidden />} loading={busy === 'save'} disabled={!!busy || !dirty} onClick={save} title="Save draft (Ctrl+S)">
                <span className="hidden md:inline">{dirty ? 'Save draft' : 'Saved'}</span>
              </Button>
              <Button variant="ghost" size="sm" icon={<Eye className="h-4 w-4" aria-hidden />} onClick={actions.previewDraft} title="Open the draft in a new tab">
                <span className="hidden md:inline">Preview</span>
              </Button>
              <Button size="sm" icon={<Rocket className="h-4 w-4" aria-hidden />} loading={busy === 'publish'} disabled={!!busy} onClick={actions.publish}>Publish</Button>
            </>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Section rail */}
        {!setup && (
          <nav aria-label="Website Studio sections" className="hidden w-14 shrink-0 overflow-y-auto border-r border-gray-200 bg-gray-50/60 py-2 lg:block xl:w-48">
            <ul className="space-y-0.5 px-1.5">
              {STUDIO_TABS.filter((t) => !demo || !['overview', 'publish'].includes(t.id)).map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined} title={t.label}
                    className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition',
                      tab === t.id ? 'bg-white text-gray-900 shadow-sm ring-1 ring-gray-200' : 'text-gray-600 hover:bg-white/70 hover:text-gray-900')}>
                    <t.icon className={cn('h-4 w-4 shrink-0', tab === t.id ? 'text-primary-600' : 'text-gray-400')} aria-hidden />
                    <span className="hidden truncate xl:inline">{t.short === 'Overview' ? 'Overview' : t.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* Controls */}
        <div className={cn('flex w-full min-w-0 shrink-0 flex-col border-r border-gray-200 lg:w-[360px] xl:w-[380px]', mobileView === 'preview' && 'hidden lg:flex')}>
          {setup ? (
            <SetupWizard {...panelProps} selectable={selectable} status={status} actions={actions} published={justPublished}
              onExit={() => { setSetup(false); setTab('overview'); setConfig((c) => ({ ...c, meta: { ...c.meta, setupStep: SETUP_DONE } })); }}
              onSaveStep={async (step) => {
                const next = { ...configRef.current, meta: { ...configRef.current.meta, setupStep: step } };
                setConfig(next);
                return saveConfig(next, true);
              }} />
          ) : (
            <>
              <div className="border-b border-gray-100 px-5 pb-3 pt-4">
                <label htmlFor="studio-tab" className="sr-only">Section</label>
                <select id="studio-tab" value={tab} onChange={(e) => setTab(e.target.value as StudioTab)} className="mb-2 h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm font-medium lg:hidden">
                  {STUDIO_TABS.filter((t) => !demo || !['overview', 'publish'].includes(t.id)).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                <h2 className="hidden text-[15px] font-semibold text-gray-900 lg:block">{meta.label}</h2>
                <p className="text-xs text-gray-500">{meta.description}</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{panel}</div>
            </>
          )}
        </div>

        {/* Live preview */}
        <div className={cn('relative min-w-0 flex-1 bg-gray-100', mobileView === 'edit' ? 'hidden lg:block' : 'block')}>
          <DevicePreview ref={iframeRef} src={previewSrc} device={device} />
        </div>
      </div>

      {/* Phone / small tablet: switch between the controls and the preview. */}
      <div className="flex border-t border-gray-200 bg-white p-1.5 lg:hidden">
        <div className="mx-auto flex w-full max-w-xs rounded-lg bg-gray-100 p-1">
          {([['edit', 'Edit', PencilLine], ['preview', 'Preview', MonitorSmartphone]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" onClick={() => (id === 'preview' ? showPreview() : setMobileView('edit'))} aria-pressed={mobileView === id}
              className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium', mobileView === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600')}>
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>
    </div>
    </DemoContext.Provider>
  );
}
