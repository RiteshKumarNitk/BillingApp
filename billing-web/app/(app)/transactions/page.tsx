import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronRight, Download, Receipt, Search } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { buttonClass } from '@/components/ui/Button';
import { cn } from '@/lib/ui/cn';
import { count, rupees2 } from '@/lib/ui/format';
import { dayKeyInTz, dayRangeInTz, getTenantTimeZone, tzFormatter } from '@/lib/tenantTime';

const ITEMS_PER_PAGE = 20;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user.tenantId) {
    redirect('/dashboard');
  }

  const tenantId = session.user.tenantId;
  const sp = await searchParams; // a Promise in Next 15+ — sync reads were always undefined
  const page = Math.max(1, parseInt((sp?.page as string) || '1', 10) || 1);
  const query = ((sp?.q as string) || '').trim();
  const dateFrom = (sp?.from as string) || '';
  const dateTo = (sp?.to as string) || '';

  // Day boundaries follow the cafe's timezone (as the CSV export already did), not the server's:
  // on a UTC server "today" used to start at 05:30 IST and miss the night's first bills.
  const timeZone = await getTenantTimeZone(tenantId);

  // HELD bills are drafts, not completed sales — they live in the billing page's
  // "Held Bills" panel, not the sales history list.
  const where: any = { tenantId, status: { not: 'HELD' } };

  if (query) {
    where.id = { startsWith: query, mode: 'insensitive' };
  }

  const range = dayRangeInTz(dateFrom, dateTo, timeZone);
  if (range.gte || range.lt) where.createdAt = range;

  const skip = (page - 1) * ITEMS_PER_PAGE;

  const [transactions, total, sum] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: ITEMS_PER_PAGE,
      include: {
        user: { select: { name: true } },
        _count: { select: { items: true } }
      }
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.aggregate({ where, _sum: { netAmount: true } }),
  ]);

  // Export follows the date filter when both ends are set (otherwise the current month).
  const canExport = session.user.role === 'SUPERADMIN' || (session.user.permissions || []).includes('VIEW_REPORTS');
  const when = tzFormatter(timeZone);

  const now = new Date();
  const today = dayKeyInTz(now, timeZone);
  const presets = [
    { label: 'Today', from: today, to: today },
    { label: 'Yesterday', from: dayKeyInTz(now, timeZone, -1), to: dayKeyInTz(now, timeZone, -1) },
    { label: 'Last 7 days', from: dayKeyInTz(now, timeZone, -6), to: today },
    { label: 'This month', from: `${today.slice(0, 8)}01`, to: today },
  ];

  const href = (overrides: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = { q: query, from: dateFrom, to: dateTo, ...overrides };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== '' && !(k === 'page' && Number(v) <= 1)) params.set(k, String(v));
    const s = params.toString();
    return s ? `/transactions?${s}` : '/transactions';
  };
  const filtered = Boolean(query || dateFrom || dateTo);
  const inputClass = 'h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20';

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Transactions"
        description={
          <>
            {count(total)} {total === 1 ? 'bill' : 'bills'} · {rupees2(sum._sum.netAmount ?? 0)}
            {filtered ? ' in this view' : ' in total'}
          </>
        }
        actions={
          canExport && (
            <a href={dateFrom && dateTo ? `/api/export/sales?from=${dateFrom}&to=${dateTo}` : '/api/export/sales'} className={buttonClass({ variant: 'outline', size: 'sm' })}>
              <Download className="h-4 w-4" aria-hidden /> Export CSV
            </a>
          )
        }
      />

      <Card className="mb-5 p-4">
        <div className="mb-3 flex flex-wrap gap-2" aria-label="Quick date ranges">
          {presets.map((p) => {
            const active = dateFrom === p.from && dateTo === p.to;
            return (
              <Link
                key={p.label}
                href={href({ from: p.from, to: p.to, page: undefined })}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'inline-flex h-8 items-center rounded-full border px-3 text-sm font-medium transition-colors',
                  active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                )}
              >
                {p.label}
              </Link>
            );
          })}
        </div>
        <form className="flex flex-col gap-3 lg:flex-row lg:items-end" method="GET">
          <label className="relative flex-1">
            <span className="sr-only">Bill number</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <input type="text" name="q" defaultValue={query} placeholder="Search by bill number" className={cn(inputClass, 'w-full pl-9')} />
          </label>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
            <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
              From
              <input type="date" name="from" defaultValue={dateFrom} max={today} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
              To
              <input type="date" name="to" defaultValue={dateTo} max={today} className={inputClass} />
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" className={buttonClass({ className: 'flex-1 lg:flex-none' })}>Apply</button>
            {filtered && (
              <Link href="/transactions" className={buttonClass({ variant: 'ghost' })}>
                Clear
              </Link>
            )}
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {transactions.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" aria-hidden />}
            title={filtered ? 'No bills match these filters' : 'No bills yet'}
            description={filtered ? 'Try a different date range or bill number.' : 'Bills you complete on the Billing screen appear here.'}
            action={filtered ? <Link href="/transactions" className={buttonClass({ variant: 'outline', size: 'sm' })}>Clear filters</Link> : undefined}
          />
        ) : (
          <>
            {/* Phone: a tappable list. */}
            <ul className="divide-y divide-gray-100 md:hidden">
              {transactions.map((tx) => (
                <li key={tx.id}>
                  <Link href={`/billing/${tx.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-gray-50">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <span className="font-mono">#{tx.id.substring(0, 8).toUpperCase()}</span>
                        <StatusBadge status={tx.status} />
                      </p>
                      <p className="mt-0.5 truncate text-xs text-gray-500">
                        {when(tx.createdAt)} · {tx._count.items} {tx._count.items === 1 ? 'item' : 'items'} · {tx.user?.name || 'Unknown'}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-gray-900">{rupees2(tx.netAmount)}</span>
                    <ChevronRight className="h-4 w-4 text-gray-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>

            {/* Tablet and up: a table. */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50/70 text-left text-xs font-medium text-gray-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Bill</th>
                    <th scope="col" className="px-5 py-3">Date & time</th>
                    <th scope="col" className="px-5 py-3">Cashier</th>
                    <th scope="col" className="px-5 py-3 text-right">Items</th>
                    <th scope="col" className="px-5 py-3">Status</th>
                    <th scope="col" className="px-5 py-3 text-right">Amount</th>
                    <th scope="col" className="w-10 px-3 py-3"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="group transition-colors hover:bg-gray-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <Link href={`/billing/${tx.id}`} className="font-mono font-medium text-gray-900 hover:text-primary-700">
                          #{tx.id.substring(0, 8).toUpperCase()}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-gray-700">{when(tx.createdAt)}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-gray-600">{tx.user?.name || 'Unknown'}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-gray-600">{tx._count.items}</td>
                      <td className="whitespace-nowrap px-5 py-3.5"><StatusBadge status={tx.status} /></td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold tabular-nums text-gray-900">{rupees2(tx.netAmount)}</td>
                      <td className="px-3 py-3.5 text-right">
                        <Link href={`/billing/${tx.id}`} aria-label={`Open bill ${tx.id.substring(0, 8).toUpperCase()}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <Pagination className="mt-5" page={page} pageSize={ITEMS_PER_PAGE} total={total} hrefFor={(p) => href({ page: p })} />
    </div>
  );
}
