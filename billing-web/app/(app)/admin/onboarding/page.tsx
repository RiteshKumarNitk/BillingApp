import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { formatDistanceToNow } from 'date-fns';
import { MessageCircle, Phone } from 'lucide-react';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth/nextauth';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ButtonLink } from '@/components/ui/Button';
import { loadSetupFactsMany } from '@/lib/onboarding/setupFacts';
import { buildSetupSteps, summarizeSetup } from '@/lib/onboarding/setupProgress';
import { PLATFORM_TENANT_NAME, whatsappNumber } from '@/lib/onboarding/rules';

export const metadata: Metadata = { title: 'New cafe setup | CafeOS admin' };
export const dynamic = 'force-dynamic';

const WINDOW_DAYS = 90;
const TABS = [
  { id: 'setup', label: 'Setting up' },
  { id: 'pending', label: 'Waiting for approval' },
  { id: 'done', label: 'Set up' },
] as const;
type Tab = (typeof TABS)[number]['id'];
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3600 * 1000);

// Superadmin follow-up list: cafes that joined in the last 90 days, how far their setup has got,
// and who to call (docs/ONBOARDING.md, "Following up"). Read-only; nothing here changes a cafe.
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/login');
  if (session.user.role !== 'SUPERADMIN') redirect('/dashboard');
  const { tab: rawTab } = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === rawTab) ? (rawTab as Tab) : 'setup';

  const since = daysAgo(WINDOW_DAYS);
  const tenants = await prisma.tenant.findMany({
    where: { name: { not: PLATFORM_TENANT_NAME }, createdAt: { gte: since }, status: { in: ['ACTIVE', 'PENDING'] } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: { id: true, name: true, status: true, createdAt: true, phone: true, contactPerson: true, users: { where: { role: 'ADMIN' }, orderBy: { createdAt: 'asc' }, take: 1, select: { name: true, phone: true, email: true } } },
  });
  const facts = await loadSetupFactsMany(tenants.filter((t) => t.status === 'ACTIVE').map((t) => t.id));

  const rows = tenants.map((t) => {
    const f = facts.get(t.id);
    const steps = f ? buildSetupSteps(f) : [];
    const summary = f ? summarizeSetup(steps) : null;
    const owner = t.users[0];
    return { t, f, summary, owner, group: (t.status === 'PENDING' ? 'pending' : summary?.complete ? 'done' : 'setup') as Tab };
  });
  const counts = Object.fromEntries(TABS.map((x) => [x.id, rows.filter((r) => r.group === x.id).length])) as Record<Tab, number>;
  const shown = rows.filter((r) => r.group === tab);
  // Least progress first in "Setting up": those need a call most.
  if (tab === 'setup') shown.sort((a, b) => (a.summary?.done ?? 0) - (b.summary?.done ?? 0) || a.t.createdAt.getTime() - b.t.createdAt.getTime());

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="New cafe setup"
        description={`Cafes that joined in the last ${WINDOW_DAYS} days and how far they have got. Call the ones that are stuck.`}
        breadcrumbs={[{ label: 'Platform' }, { label: 'New cafe setup' }]}
        actions={<ButtonLink href="/tenants/add" size="sm">Add a cafe</ButtonLink>}
      />

      <nav role="tablist" aria-label="Setup stage" className="flex flex-wrap gap-2">
        {TABS.map((x) => (
          <Link key={x.id} role="tab" aria-selected={tab === x.id} href={`/admin/onboarding?tab=${x.id}`}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${tab === x.id ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50'}`}>
            {x.label} <span className={tab === x.id ? 'text-white/70' : 'text-gray-400'}>{counts[x.id]}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <EmptyState title={tab === 'pending' ? 'No cafes waiting for approval' : tab === 'done' ? 'No cafe has finished setup yet' : 'No cafe is in the middle of setup'} description={`Only cafes from the last ${WINDOW_DAYS} days are listed.`} />
      ) : (
        <ul className="space-y-3" data-testid="onboarding-list">
          {shown.map(({ t, f, summary, owner }) => {
            const phone = owner?.phone || t.phone;
            const wa = whatsappNumber(phone);
            const name = owner?.name || t.contactPerson || 'Owner';
            return (
              <li key={t.id} data-tenant-id={t.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/tenants/${t.id}`} className="text-base font-semibold text-gray-900 hover:text-primary-700">{t.name}</Link>
                    <p className="mt-0.5 text-sm text-gray-500">
                      {name}{owner?.email ? ` · ${owner.email}` : ''} · joined {formatDistanceToNow(t.createdAt, { addSuffix: true })}
                    </p>
                  </div>
                  {t.status === 'PENDING'
                    ? <ButtonLink href={`/tenants/${t.id}`} size="sm">Review application</ButtonLink>
                    : summary && (
                      <div className="text-right">
                        <Badge tone={summary.complete ? 'success' : summary.done <= 2 ? 'danger' : 'warning'}>{summary.done}/{summary.total} steps</Badge>
                        <p className="mt-1 text-xs text-gray-500">{f?.lastBillAt ? `Last bill ${formatDistanceToNow(f.lastBillAt, { addSuffix: true })}` : 'No bills yet'}</p>
                      </div>
                    )}
                </div>
                {summary && !summary.complete && (
                  <div className="mt-3">
                    <div className="h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden><div className="h-full rounded-full bg-primary-600" style={{ width: `${summary.percent}%` }} /></div>
                    <p className="mt-2 text-sm text-gray-700"><span className="font-medium">Still to do:</span> {summary.missing.filter((s) => !s.optional).map((s) => s.title).join(' · ') || 'only optional steps'}</p>
                  </div>
                )}
                {phone && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1 text-sm text-gray-700 hover:bg-gray-50"><Phone className="h-3.5 w-3.5" aria-hidden /> Call</a>
                    {wa && (
                      <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi ${name}, this is CafeOS support. How is the setup of ${t.name} going? Happy to help with the next step${summary?.next ? `: ${summary.next.title.toLowerCase()}` : ''}.`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-sm text-emerald-800 hover:bg-emerald-100"><MessageCircle className="h-3.5 w-3.5" aria-hidden /> WhatsApp</a>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
