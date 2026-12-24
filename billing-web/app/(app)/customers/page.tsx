import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, Download, Search, Star, Users } from 'lucide-react';
import { listCustomers } from '@/lib/customers';
import { dayRangeInTz, getTenantTimeZone, tzFormatter } from '@/lib/tenantTime';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { buttonClass } from '@/components/ui/Button';
import { count, rupees2 } from '@/lib/ui/format';

const ITEMS_PER_PAGE = 25;

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user.tenantId) {
    redirect('/dashboard');
  }

  const tenantId = session.user.tenantId;
  // searchParams is a Promise in Next 15+; reading it synchronously returned undefined, so search,
  // pagination and the dashboard's "new this month" filter were silently ignored.
  const sp = await searchParams;
  const page = Math.max(1, parseInt((sp?.page as string) || '1', 10) || 1);
  const query = ((sp?.q as string) || '').trim();
  const createdFrom = (sp?.from as string) || '';

  // "Joined since" is a calendar day in the cafe's timezone. A malformed value is ignored rather
  // than becoming an Invalid Date (which made the database query fail).
  const timeZone = await getTenantTimeZone(tenantId);
  const fromInstant = dayRangeInTz(createdFrom, null, timeZone).gte;

  const { customers, total } = await listCustomers({ tenantId, search: query, page, pageSize: ITEMS_PER_PAGE, createdFrom: fromInstant?.toISOString() });

  // Bulk personal data: only roles that can see reports may export it (each export is audit-logged).
  const canExport = (session.user.permissions || []).includes('VIEW_REPORTS');
  const day = tzFormatter(timeZone, { day: 'numeric', month: 'short', year: 'numeric' });

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (fromInstant) params.set('from', createdFrom);
    if (p > 1) params.set('page', String(p));
    const s = params.toString();
    return s ? `/customers?${s}` : '/customers';
  };
  const filtered = Boolean(query || fromInstant);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Customers"
        description={`${count(total)} customer${total === 1 ? '' : 's'} ${fromInstant ? `joined since ${day(fromInstant)}` : 'on file'}. A customer is saved whenever a bill has a phone number.`}
        actions={
          canExport && (
            <a href="/api/export/customers" download className={buttonClass({ variant: 'outline', size: 'sm' })}>
              <Download className="h-4 w-4" aria-hidden /> Export CSV
            </a>
          )
        }
      />

      <Card className="mb-5 p-4">
        <form className="flex flex-col gap-3 sm:flex-row" method="GET">
          {fromInstant && <input type="hidden" name="from" value={createdFrom} />}
          <label className="relative flex-1">
            <span className="sr-only">Search customers</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search by name or phone"
              className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" className={buttonClass({ className: 'flex-1 sm:flex-none' })}>Search</button>
            {filtered && <Link href="/customers" className={buttonClass({ variant: 'ghost' })}>Clear</Link>}
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {customers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" aria-hidden />}
            title={filtered ? 'No customers match' : 'No customers yet'}
            description={filtered ? 'Try another name or phone number.' : 'Add a phone number to a bill and the customer is saved here with their history and loyalty points.'}
          />
        ) : (
          <>
            <ul className="divide-y divide-gray-100 md:hidden">
              {customers.map((c) => (
                <li key={c.id}>
                  <Link href={`/customers/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-gray-50">
                    <Avatar name={c.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-900">{c.name}</p>
                      <p className="mt-0.5 truncate text-xs text-gray-500">
                        {c.phone || 'No phone'} · {c.lastPurchaseDate ? `last visit ${day(c.lastPurchaseDate)}` : 'no visits yet'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-gray-900">{rupees2(c.totalSpent)}</p>
                      {c.loyaltyPoints > 0 && <p className="text-xs tabular-nums text-amber-700">{c.loyaltyPoints} pts</p>}
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50/70 text-left text-xs font-medium text-gray-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Customer</th>
                    <th scope="col" className="px-5 py-3">Phone</th>
                    <th scope="col" className="px-5 py-3 text-right">Loyalty points</th>
                    <th scope="col" className="px-5 py-3 text-right">Total spent</th>
                    <th scope="col" className="px-5 py-3">Last visit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-gray-50/70">
                      <td className="px-5 py-3">
                        <Link href={`/customers/${c.id}`} className="flex items-center gap-3 font-medium text-gray-900 hover:text-primary-700">
                          <Avatar name={c.name} />
                          {c.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-gray-600">{c.phone || '—'}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums text-gray-700">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden /> {count(c.loyaltyPoints)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-gray-900">{rupees2(c.totalSpent)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-gray-600">{c.lastPurchaseDate ? day(c.lastPurchaseDate) : 'Never'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <Pagination className="mt-5" page={page} pageSize={ITEMS_PER_PAGE} total={total} hrefFor={href} />
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-semibold text-primary-700">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
