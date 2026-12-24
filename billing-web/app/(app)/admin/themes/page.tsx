import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import prisma from '@/lib/prisma';
import { PageHeader } from '@/components/ui/PageHeader';
import { STUDIO_THEMES, isStudioTheme, studioThemesForPlan } from '@/lib/website/studio/themes';
import { STUDIO_THEME_IDS } from '@/lib/website/studio/types';
import { getThemeAvailability } from '@/lib/website/studio/server';
import { isStudioPublished } from '@/lib/website/studio/storage';
import ThemeCatalogClient, { type CatalogRow } from './ThemeCatalogClient';

export const metadata: Metadata = { title: 'Website themes | CafeOS admin' };

// Superadmin theme catalog. Themes themselves are versioned code (lib/website/studio/themes.ts),
// so there is nothing executable to create here: the platform team decides which themes tenants
// can pick, sees how many sites use each one, and which plans include it.
export default async function AdminThemesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/login');
  if (session.user.role !== 'SUPERADMIN') redirect('/dashboard');

  const [availability, websites, drafts, plans] = await Promise.all([
    getThemeAvailability(),
    prisma.website.findMany({ select: { theme: true, appearance: true } }),
    prisma.websiteDraft.findMany({ select: { config: true } }),
    prisma.subscriptionPlan.findMany({ where: { isActive: true }, select: { name: true, allowedThemes: true }, orderBy: { amount: 'asc' } }),
  ]);

  const live = new Map<string, number>();
  const classic = new Map<string, number>();
  for (const w of websites) {
    if (isStudioPublished(w)) live.set(w.theme, (live.get(w.theme) ?? 0) + 1);
    else classic.set(w.theme, (classic.get(w.theme) ?? 0) + 1);
  }
  const draftCount = new Map<string, number>();
  for (const d of drafts) {
    const theme = (d.config as { theme?: unknown } | null)?.theme;
    if (isStudioTheme(theme)) draftCount.set(theme, (draftCount.get(theme) ?? 0) + 1);
  }

  const rows: CatalogRow[] = STUDIO_THEMES.map((t) => ({
    id: t.id,
    name: t.name,
    version: t.version,
    bestFor: t.bestFor,
    description: t.description,
    screenshot: t.screenshots.desktop,
    categories: t.categories,
    active: availability[t.id],
    liveSites: live.get(t.id) ?? 0,
    drafts: draftCount.get(t.id) ?? 0,
    plans: [...new Set(plans.filter((p) => { const allowed = studioThemesForPlan(p.allowedThemes); return !allowed || allowed.includes(t.id); }).map((p) => p.name))],
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website themes"
        description="Choose which Website Studio themes stores can pick. Switching a theme off hides it from new choices; stores already using it keep their website and can keep editing it."
        breadcrumbs={[{ label: 'Platform' }, { label: 'Website themes' }]}
      />
      <ThemeCatalogClient rows={rows} activeCount={STUDIO_THEME_IDS.filter((id) => availability[id]).length} />
      <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-card">
        <h2 className="text-[15px] font-semibold text-gray-900">Classic builder themes</h2>
        <p className="mt-0.5 text-sm text-gray-500">Live websites still on a theme from the older builder. They keep working unchanged; their owners can move to Website Studio at any time.</p>
        {classic.size === 0 ? (
          <p className="mt-3 text-sm text-gray-500">No live website uses a classic theme.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {[...classic.entries()].sort((a, b) => b[1] - a[1]).map(([theme, n]) => (
              <li key={theme} className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-700"><span className="font-medium">{theme}</span> · {n} {n === 1 ? 'site' : 'sites'}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
