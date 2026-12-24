'use client';

import { useState } from 'react';
import type { StudioThemeId } from '@/lib/website/studio/types';
import type { ThemeCategory } from '@/lib/website/studio/themes';
import { getStudioTheme } from '@/lib/website/studio/themes';
import { applyTheme } from '@/lib/website/studio/defaults';
import { ThemeFilters, ThemeCard, ThemePreviewDialog, filterThemes } from '../ThemeGallery';
import { Notice } from '../controls';
import type { PanelProps } from '../shared';

export function themeStatus(id: StudioThemeId, draftTheme: string, liveTheme: string | null): 'live' | 'draft' | 'live-draft' | undefined {
  const live = liveTheme === id;
  const draft = draftTheme === id;
  if (live && draft) return 'live-draft';
  if (live) return 'live';
  if (draft) return 'draft';
  return undefined;
}

export default function ThemesPanel({ config, update, selectable, liveTheme, onApplied }: PanelProps & {
  selectable: StudioThemeId[]; liveTheme: string | null; onApplied: (id: StudioThemeId) => void;
}) {
  const [filter, setFilter] = useState<'all' | ThemeCategory>('all');
  const [preview, setPreview] = useState<StudioThemeId | null>(null);
  const apply = (id: StudioThemeId) => { update((c) => applyTheme(c, id)); onApplied(id); setPreview(null); };
  const locked = (id: StudioThemeId) => (selectable.includes(id) ? undefined : 'Not on your plan');

  return (
    <div className="px-5 py-5">
      <p className="mb-3 text-[13px] leading-5 text-gray-600">
        Every theme uses your own menu, photos and details. Switching keeps your text, photos and offers; only the design changes, in your draft.
      </p>
      <ThemeFilters value={filter} onChange={setFilter} />
      <div className="mt-4 grid gap-4">
        {filterThemes(filter).map((t) => (
          <ThemeCard key={t.id} theme={t} compact status={themeStatus(t.id, config.theme, liveTheme)} lockedReason={locked(t.id)}
            onPreview={() => setPreview(t.id)} onApply={() => apply(t.id)} applyLabel="Use this theme" />
        ))}
      </div>
      {selectable.length < 6 && <div className="mt-4"><Notice tone="info">Some themes are not included in your plan. Upgrade from Plan &amp; billing to unlock them.</Notice></div>}
      {preview && (
        <ThemePreviewDialog themeId={preview} onClose={() => setPreview(null)} lockedReason={locked(preview)}
          onApply={config.theme === preview ? undefined : () => apply(preview)} applyLabel={`Use ${getStudioTheme(preview).name}`} />
      )}
    </div>
  );
}
