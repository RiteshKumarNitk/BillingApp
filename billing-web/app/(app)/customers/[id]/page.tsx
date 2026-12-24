import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ChevronRight, Mail, MapPin, Phone, Receipt, Star } from 'lucide-react';
import { getCustomerDetail } from '@/lib/customers';
import { getTenantTimeZone, tzFormatter } from '@/lib/tenantTime';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { count, rupees2 } from '@/lib/ui/format';
import CustomerPhotoUpload from './CustomerPhotoUpload';

const PAYMENT_LABEL: Record<string, string> = { CASH: 'Cash', CARD: 'Card', UPI: 'UPI', SPLIT: 'Split' };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user.tenantId) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const [detail, timeZone] = await Promise.all([getCustomerDetail(session.user.tenantId, id), getTenantTimeZone(session.user.tenantId)]);
  if (!detail) notFound();

  const { customer, transactions, orderCount } = detail;
  const day = tzFormatter(timeZone, { day: 'numeric', month: 'short', year: 'numeric' });
  const when = tzFormatter(timeZone);
  const average = orderCount > 0 ? customer.totalSpent / orderCount : 0;

  const stats = [
    { label: 'Total spent', value: rupees2(customer.totalSpent) },
    { label: 'Bills', value: count(orderCount), hint: orderCount > 0 ? `Average ${rupees2(average)}` : undefined },
    { label: 'Loyalty points', value: count(customer.loyaltyPoints), star: true },
    { label: 'Last visit', value: customer.lastPurchaseDate ? day(customer.lastPurchaseDate) : 'Never' },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/customers" className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Customers
      </Link>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          {customer.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={customer.photoUrl} alt={customer.name} className="h-16 w-16 shrink-0 rounded-full object-cover" />
          ) : (
            <div aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-50 text-2xl font-semibold text-primary-700">
              {customer.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{customer.name}</h1>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
              {customer.phone && (
                <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1.5 hover:text-gray-900">
                  <Phone className="h-3.5 w-3.5 text-gray-400" aria-hidden /> {customer.phone}
                </a>
              )}
              {customer.email && (
                <a href={`mailto:${customer.email}`} className="inline-flex min-w-0 items-center gap-1.5 break-all hover:text-gray-900">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden /> {customer.email}
                </a>
              )}
              {customer.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-gray-400" aria-hidden /> {customer.address}
                </span>
              )}
            </div>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-gray-200/70 bg-gray-50/70 p-4">
              <dt className="text-xs font-medium text-gray-500">{s.label}</dt>
              <dd className="mt-1 flex items-center gap-1 text-lg font-semibold tabular-nums text-gray-900">
                {s.star && <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />}
                {s.value}
              </dd>
              {s.hint && <dd className="mt-0.5 text-xs text-gray-500">{s.hint}</dd>}
            </div>
          ))}
        </dl>

        <CustomerPhotoUpload customerId={customer.id} currentPhotoUrl={customer.photoUrl} />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="Bills"
          description={orderCount > transactions.length ? `The latest ${transactions.length} of ${count(orderCount)}` : undefined}
          className="pb-4"
        />
        {transactions.length === 0 ? (
          <EmptyState compact icon={<Receipt className="h-6 w-6" aria-hidden />} title="No completed bills yet" />
        ) : (
          <ul className="divide-y divide-gray-100 border-t border-gray-100">
            {transactions.map((tx) => (
              <li key={tx.id}>
                <Link href={`/billing/${tx.id}`} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-gray-50/70">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {tx.items.slice(0, 2).map((i) => i.name).join(', ')}
                      {tx.items.length > 2 ? ` +${tx.items.length - 2} more` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {when(tx.createdAt)}
                      {tx.paymentMethod ? ` · ${PAYMENT_LABEL[tx.paymentMethod] ?? tx.paymentMethod}` : ''}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-gray-900">{rupees2(tx.netAmount)}</span>
                  <ChevronRight className="h-4 w-4 text-gray-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
