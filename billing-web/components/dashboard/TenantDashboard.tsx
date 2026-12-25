import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import prisma from '@/lib/prisma';
import { AlertTriangle, ArrowRight, BarChart3, ClipboardList, Globe, IndianRupee, MessageSquare, Package, Plus, Receipt, Trophy, Users } from 'lucide-react';
import { CategoryChart, RangeTabs, SalesTrendChart } from './DashboardCharts';
import RevenueChart from './RevenueChart';
import { CustomerGrowthChart } from './AdvancedCharts';
import { CHART } from '@/lib/ui/chartTheme';
import { count, rupees, rupees2 } from '@/lib/ui/format';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ButtonLink } from '@/components/ui/Button';
import {
  getSalesOverview, getPeriodTotals, getProfitOverview, getAverageBillValue, getBestWorstProducts, getCustomerGrowth,
  getSalesChartData, getCategoryChartData, getProfitTrendData, getCustomerGrowthChartData, getMonthlyComparison,
  getRecentTransactions, getLowStockItems, getOverviewCounts, getCustomerOfTheMonth,
} from '@/lib/analytics';
import { getTenantTimeZone, startOfDayInTz, wallClockInTz } from '@/lib/tenantTime';
import { loadSetupFacts } from '@/lib/onboarding/setupFacts';
import { buildSetupSteps, summarizeSetup } from '@/lib/onboarding/setupProgress';
import { SetupChecklist } from '@/components/onboarding/SetupChecklist';

// The server may run in UTC (Vercel), so dates, times and the greeting are worked out in the
// cafe's own time zone; otherwise an Indian cafe sees UTC times and "Good morning" at 4 pm.
function greeting(h: number) {
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default async function TenantDashboard({
  searchParams,
  tenantId
}: {
  searchParams: { [key: string]: string | string[] | undefined };
  tenantId: string;
}) {
  const timeRange = (searchParams?.timeRange as string) || "7d";
  let days = 7;
  if (timeRange === '30d') days = 30;
  else if (timeRange === '90d') days = 90;

  const session = await getServerSession(authOptions);
  const canViewProfit = session?.user?.role === 'SUPERADMIN' || (session?.user?.permissions || []).includes('VIEW_PROFIT');

  const [
    overview,
    periodTotals,
    avgBillValue,
    bestWorstProducts,
    customerGrowth,
    salesData,
    categoryData,
    customerGrowthChartData,
    monthlyComparison,
    recentTransactions,
    lowStockItems,
    overviewCounts,
    profitOverview,
    profitTrendData,
    customerOfTheMonth,
    timeZone,
  ] = await Promise.all([
    getSalesOverview(tenantId),
    getPeriodTotals(tenantId),
    getAverageBillValue(tenantId),
    getBestWorstProducts(tenantId),
    getCustomerGrowth(tenantId),
    getSalesChartData(tenantId, days),
    getCategoryChartData(tenantId),
    getCustomerGrowthChartData(tenantId, days),
    getMonthlyComparison(tenantId),
    getRecentTransactions(tenantId),
    getLowStockItems(tenantId),
    getOverviewCounts(tenantId),
    canViewProfit ? getProfitOverview(tenantId) : Promise.resolve(null),
    canViewProfit ? getProfitTrendData(tenantId, days) : Promise.resolve([]),
    getCustomerOfTheMonth(tenantId),
    getTenantTimeZone(tenantId),
  ]);

  const { totalSales, totalTransactions, todaySales, todayTransactions, todayTrend, revenueTrend, txTrend } = overview;
  const { weekSales, monthSales, yearSales } = periodTotals;
  const { totalProducts, lowStockProducts } = overviewCounts;
  const salesComparison = monthlyComparison.find(m => m.metric === 'Sales')!;
  const txComparison = monthlyComparison.find(m => m.metric === 'Transactions')!;
  const firstName = (session?.user?.name ?? '').split(' ')[0];
  const canBill = (session?.user?.permissions || []).includes('CREATE_BILL');
  const canEditProducts = (session?.user?.permissions || []).includes('EDIT_PRODUCT');
  const now = new Date();
  const local = wallClockInTz(now, timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${local.year}-${pad(local.month)}-${pad(local.day)}`;
  const monthStart = `${local.year}-${pad(local.month)}-01`;
  const todayLabel = new Intl.DateTimeFormat('en-IN', { timeZone, weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const dateTimeFormat = new Intl.DateTimeFormat('en-IN', { timeZone, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const when = (d: Date | string) => dateTimeFormat.format(new Date(d));

  // Pending/Completed Order Requests (online/QR ordering queue, distinct from POS Transactions) —
  // inline here rather than lib/analytics.ts, matching this file's existing pattern for the
  // websiteVisit/contactLead counts right below.
  // Independent counts, so they run together rather than one after another.
  const [pendingOrderCount, completedOrderCount, websiteVisitCount, todayVisitCount, unreadLeadCount, recentLeads] = await Promise.all([
    prisma.orderRequest.count({ where: { tenantId, status: "PENDING" } }),
    prisma.orderRequest.count({ where: { tenantId, status: "COMPLETED" } }),
    prisma.websiteVisit.count({ where: { tenantId } }),
    prisma.websiteVisit.count({ where: { tenantId, createdAt: { gte: startOfDayInTz(now, timeZone) } } }),
    prisma.contactLead.count({ where: { tenantId, read: false } }),
    prisma.contactLead.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 5 }),
  ]);

  // New-cafe setup checklist (docs/ONBOARDING.md) for the owner and managers who run Settings.
  const canSetUp = session?.user?.role === 'ADMIN' || (session?.user?.permissions || []).includes('MANAGE_USERS');
  const setupFacts = canSetUp ? await loadSetupFacts(tenantId) : null;
  const setupSteps = setupFacts ? buildSetupSteps(setupFacts) : [];
  const setup = setupFacts ? summarizeSetup(setupSteps) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header: who, when, and the things people do most from here. */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{todayLabel}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-gray-900">
            {greeting(local.hour)}{firstName ? `, ${firstName}` : ''}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href="/orders" variant="outline" size="sm" icon={<ClipboardList className="h-4 w-4" />}>
            Orders{pendingOrderCount > 0 ? ` · ${pendingOrderCount} new` : ''}
          </ButtonLink>
          {canEditProducts && (
            <ButtonLink href="/products/add" variant="outline" size="sm" icon={<Package className="h-4 w-4" />}>Add item</ButtonLink>
          )}
          {/* The top bar has "New bill" from 640px up; this one is for phones. */}
          {canBill && <ButtonLink href="/billing" size="sm" className="sm:hidden" icon={<Plus className="h-4 w-4" />}>New bill</ButtonLink>}
        </div>
      </div>

      {setup && !setup.complete && <SetupChecklist tenantId={tenantId} steps={setupSteps} summary={setup} />}

      {/* Today and what needs action, first. */}
      {/* Two-up on a phone so the five figures fit on one screen; the fifth spans the row until xl. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Today's sales" value={rupees(todaySales)} delta={todayTransactions > 0 ? todayTrend : null} hint={`${count(todayTransactions)} bills · vs yesterday`} icon={<IndianRupee className="h-4 w-4" />} href={`/transactions?from=${today}&to=${today}`} />
        <StatCard label="Pending orders" value={count(pendingOrderCount)} hint={pendingOrderCount > 0 ? 'Waiting to be accepted' : `${count(completedOrderCount)} completed so far`} icon={<ClipboardList className="h-4 w-4" />} emphasis={pendingOrderCount > 0 ? 'alert' : 'default'} href="/orders?status=PENDING" />
        <StatCard label="Revenue · 30 days" value={rupees(totalSales)} delta={revenueTrend} hint="vs the 30 days before" icon={<BarChart3 className="h-4 w-4" />} href="/reports" />
        <StatCard label="Bills · 30 days" value={count(totalTransactions)} delta={txTrend} hint={`Average bill ${rupees2(avgBillValue)}`} icon={<Receipt className="h-4 w-4" />} href="/transactions" />
        <StatCard label="Low stock" value={count(lowStockProducts)} hint={lowStockProducts > 0 ? 'At or under their alert level' : `All ${count(totalProducts)} items are fine`} icon={<AlertTriangle className="h-4 w-4" />} emphasis={lowStockProducts > 0 ? 'alert' : 'default'} href="/products?lowStock=true" className="col-span-2 xl:col-span-1" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Sales trend" description="Daily sales" action={<RangeTabs />} />
            <CardBody className="h-72 pt-4"><SalesTrendChart data={salesData} /></CardBody>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader title="Recent bills" action={<Link href="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:text-primary-800">View all <ArrowRight className="h-4 w-4" /></Link>} />
            {recentTransactions.length === 0 ? (
              <EmptyState icon={<Receipt className="h-5 w-5" />} title="No bills yet" description="Your first sale will appear here." action={canBill ? <ButtonLink href="/billing" size="sm">Open billing</ButtonLink> : undefined} />
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-y border-gray-100 bg-gray-50/70 text-left text-xs text-gray-500">
                      <th scope="col" className="px-5 py-2.5 font-medium">Time</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Cashier</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
                      <th scope="col" className="px-5 py-2.5 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {recentTransactions.map((tx: { id: string; createdAt: string | Date; user?: { name?: string } | null; netAmount: number; status: string }) => (
                      <tr key={tx.id} className="transition-colors hover:bg-gray-50">
                        <td className="whitespace-nowrap px-5 py-3"><Link href={`/billing/${tx.id}`} className="font-medium text-gray-900 hover:text-primary-700">{when(tx.createdAt)}</Link></td>
                        <td className="whitespace-nowrap px-5 py-3 text-gray-500">{tx.user?.name || '—'}</td>
                        <td className="whitespace-nowrap px-5 py-3"><StatusBadge status={tx.status} /></td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-gray-900">{rupees2(tx.netAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card className={profitOverview ? "" : "xl:col-span-2"}>
              <CardHeader title="Sales by category" description="Last 90 days" />
              <CardBody className="h-72 pt-4"><CategoryChart data={categoryData} /></CardBody>
            </Card>
            {profitOverview && (
              <Card>
                <CardHeader title="Profit trend" description="After cost of goods" />
                <CardBody className="h-72 pt-4">
                  {profitTrendData.length === 0 ? <EmptyState compact title="No profit data yet" description="Add cost prices to your items to see profit." /> : <RevenueChart data={profitTrendData} label="Profit" color={CHART.secondary} />}
                </CardBody>
              </Card>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title="At a glance" />
            <CardBody className="pt-3">
              <dl className="divide-y divide-gray-100 text-sm">
                <Row label="Sales this week" value={rupees(weekSales)} />
                <Row label="Sales this month" value={rupees(monthSales)} />
                <Row label="Sales this year" value={rupees(yearSales)} />
                {profitOverview && <Row label="Profit · 30 days" value={rupees(profitOverview.totalProfit)} note={`${profitOverview.grossMarginPercent.toFixed(1)}% margin`} />}
                <Row label="New customers this month" value={count(customerGrowth.newCustomers)} note={`${count(customerGrowth.returningCustomers)} returning`} href={`/customers?from=${monthStart}`} />
                <Row label="Items on the menu" value={count(totalProducts)} href="/products" />
              </dl>
              <div className="mt-4 space-y-4 border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-gray-400">This month vs last month</p>
                <Compare label="Sales" thisMonth={salesComparison.thisMonth} lastMonth={salesComparison.lastMonth} money />
                <Compare label="Bills" thisMonth={txComparison.thisMonth} lastMonth={txComparison.lastMonth} />
                <div className="flex gap-3 text-[11px] text-gray-500">
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary-500" />This month</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-gray-300" />Last month</span>
                </div>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Best sellers" description="Last 90 days" icon={<Trophy className="h-4 w-4" />} />
            <CardBody className="pt-3">
              {bestWorstProducts.best.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">Not enough sales yet to rank items.</p>
              ) : (
                <ol className="space-y-3">
                  {bestWorstProducts.best.map((p: { id: string; name: string; soldCount: number; revenue: number }, i: number) => {
                    const top = bestWorstProducts.best[0].revenue || 1;
                    return (
                      <li key={p.id}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate font-medium text-gray-900"><span className="mr-2 tabular-nums text-gray-400">{i + 1}</span>{p.name}</span>
                          <span className="shrink-0 font-semibold tabular-nums text-gray-900">{rupees(p.revenue)}</span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-primary-500" style={{ width: `${Math.max(4, (p.revenue / top) * 100)}%` }} /></div>
                          <span className="w-16 shrink-0 text-right text-xs tabular-nums text-gray-500">{count(p.soldCount)} sold</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
              {bestWorstProducts.worst.length > 0 && (
                <div className="mt-5 border-t border-gray-100 pt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-gray-400">Slow movers</p>
                  <ul className="space-y-1.5 text-sm">
                    {bestWorstProducts.worst.map((p: { id: string; name: string; soldCount: number }) => (
                      <li key={p.id} className="flex justify-between gap-3"><span className="truncate text-gray-700">{p.name}</span><span className="shrink-0 tabular-nums text-gray-500">{count(p.soldCount)} sold</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>

          {lowStockItems.length > 0 && (
            <Card className="border-red-200">
              <CardHeader title="Running low" icon={<AlertTriangle className="h-4 w-4 text-red-600" />} action={<Link href="/products?lowStock=true" className="text-sm font-medium text-primary-700 hover:text-primary-800">View all</Link>} />
              <CardBody className="pt-3">
                <ul className="divide-y divide-gray-100">
                  {lowStockItems.map((item: { id: string; name: string; stock: number; minStockThreshold: number | null; unit: string }) => (
                    <li key={item.id}>
                      <Link href={`/products/${item.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="min-w-0"><span className="block truncate font-medium text-gray-900">{item.name}</span><span className="text-xs text-gray-500">Alert at {item.minStockThreshold ?? 10} {item.unit.toLowerCase()}</span></span>
                        <span className={`shrink-0 font-semibold tabular-nums ${item.stock === 0 ? 'text-red-700' : 'text-amber-700'}`}>{item.stock === 0 ? 'Out of stock' : `${item.stock} ${item.unit.toLowerCase()} left`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}

          {customerOfTheMonth && (
            <Link href={`/customers/${customerOfTheMonth.id}`} className="block rounded-2xl border border-gray-200/80 bg-white p-5 shadow-card transition-shadow hover:shadow-raised">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-gray-500">Customer of the month</p>
              <div className="mt-3 flex items-center gap-3">
                {customerOfTheMonth.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={customerOfTheMonth.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-100 font-semibold text-primary-800">{customerOfTheMonth.name.charAt(0).toUpperCase()}</span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-gray-900">{customerOfTheMonth.name}</p>
                  <p className="text-xs text-gray-500">{customerOfTheMonth.totalOrders} orders · {rupees(customerOfTheMonth.totalSpent)}{customerOfTheMonth.favoriteItem ? ` · favourite: ${customerOfTheMonth.favoriteItem}` : ''}</p>
                </div>
              </div>
            </Link>
          )}
        </div>
      </div>

        <Card>
          <CardHeader title="New customers" description="First visit in this period" icon={<Users className="h-4 w-4" />} />
          <CardBody className="h-60 pt-4">
            {customerGrowthChartData.length === 0 ? <EmptyState compact title="No new customers in this period" description="Customers are saved when a bill has a phone number." /> : <CustomerGrowthChart data={customerGrowthChartData} />}
          </CardBody>
        </Card>

      {websiteVisitCount > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <StatCard label="Website visitors" value={count(websiteVisitCount)} hint={`${count(todayVisitCount)} today`} icon={<Globe className="h-4 w-4" />} href="/website-studio" />
          <StatCard label="Contact messages" value={count(recentLeads.length + (unreadLeadCount > 5 ? unreadLeadCount - 5 : 0))} hint={unreadLeadCount > 0 ? `${count(unreadLeadCount)} unread` : 'All read'} icon={<MessageSquare className="h-4 w-4" />} />
          <Card className="lg:col-span-2">
            <CardHeader title="Latest messages" description="From your website's contact form" />
            <CardBody className="pt-3">
              {recentLeads.length === 0 ? (
                <p className="py-4 text-center text-sm text-gray-500">No messages yet</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {recentLeads.map((lead) => (
                    <li key={lead.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-medium text-gray-900">{lead.name}{!lead.read && <span className="h-2 w-2 rounded-full bg-primary-500" aria-label="Unread" />}</p>
                        <p className="truncate text-xs text-gray-500">{lead.message}</p>
                      </div>
                      <span className="shrink-0 text-xs text-gray-400">{when(lead.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const inner = (
    <>
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right"><span className="font-semibold tabular-nums text-gray-900">{value}</span>{note && <span className="ml-1.5 text-xs text-gray-500">{note}</span>}</dd>
    </>
  );
  return href
    ? <Link href={href} className="flex items-baseline justify-between gap-3 py-2.5 transition-colors hover:bg-gray-50">{inner}</Link>
    : <div className="flex items-baseline justify-between gap-3 py-2.5">{inner}</div>;
}

/** Two bars on one scale: this month (brand) against last month (grey context), with the change. */
function Compare({ label, thisMonth, lastMonth, money = false }: { label: string; thisMonth: number; lastMonth: number; money?: boolean }) {
  const max = Math.max(thisMonth, lastMonth, 1);
  const fmt = (n: number) => (money ? rupees(n) : count(n));
  const change = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : null;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        {change !== null && <span className={`text-xs font-semibold tabular-nums ${change >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{change >= 0 ? '+' : ''}{change.toFixed(1)}%</span>}
      </div>
      <div className="space-y-1">
        <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-primary-500" style={{ width: `${(thisMonth / max) * 100}%` }} /></div><span className="w-24 shrink-0 text-right text-xs tabular-nums text-gray-800">{fmt(thisMonth)}</span></div>
        <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-gray-300" style={{ width: `${(lastMonth / max) * 100}%` }} /></div><span className="w-24 shrink-0 text-right text-xs tabular-nums text-gray-500">{fmt(lastMonth)}</span></div>
      </div>
    </div>
  );
}
