'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { StudioThemeId } from '@/lib/website/studio/types';
import type { ThemeCategory } from '@/lib/website/studio/themes';
import { ThemeFilters, ThemeCard, ThemePreviewDialog, filterThemes } from './editor/ThemeGallery';

// Public theme gallery on /website-themes: filter, full device preview, open the demo site.
export default function ThemeShowcase() {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | ThemeCategory>('all');
  const [preview, setPreview] = useState<StudioThemeId | null>(null);
  return (
    <div>
      <div className="flex justify-center"><ThemeFilters value={filter} onChange={setFilter} /></div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filterThemes(filter).map((t) => (
          <ThemeCard key={t.id} theme={t} onPreview={() => setPreview(t.id)} onApply={() => router.push(`/website-themes/${t.id}`)} applyLabel="Open demo site" />
        ))}
      </div>
      {preview && <ThemePreviewDialog themeId={preview} onClose={() => setPreview(null)} onApply={() => router.push(`/website-themes/${preview}/customize`)} applyLabel="Try customizing" />}
    </div>
  );
}
