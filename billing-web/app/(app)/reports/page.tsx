import { CHART } from "@/lib/ui/chartTheme";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import {
  getGstSummary,
  getGstTrendData,
  getPeakHoursData,
  getPaymentSummary,
  getCategoryChartData,
  getCustomerGrowth,
  getCustomerGrowthChartData,
  getTopCustomers,
} from "@/lib/analytics";
import { Clock, Lock, Wallet, Receipt, Tag, Users } from "lucide-react";
import RevenueChart from "@/components/dashboard/RevenueChart";
import { CustomerGrowthChart } from "@/components/dashboard/AdvancedCharts";
import { PeakHoursChart, PaymentMethodChart, FullCategoryChart } from "@/components/reports/ReportsCharts";
import { SERIES } from "@/lib/ui/chartTheme";
import ProfitLossSection from "@/components/reports/ProfitLossSection";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { count, rupees2 } from "@/lib/ui/format";

const PAYMENT_LABEL: Record<string, string> = { CASH: "Cash", CARD: "Card", UPI: "UPI", SPLIT: "Split" };

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/auth/login");
  }
  if (session.user.role === "SUPERADMIN") {
    redirect("/dashboard");
  }

  const authorized = await hasPermission("VIEW_REPORTS");
  if (!authorized) {
    return (
      <Card className="mx-auto mt-10 max-w-md">
        <EmptyState
          icon={<Lock className="h-6 w-6" aria-hidden />}
          title="You don't have access to reports"
          description="Ask the cafe owner to give your role the View reports permission."
        />
      </Card>
    );
  }

  const tenantId = session.user.tenantId as string;
  const sp = await searchParams; // a Promise in Next 15+ — sync reads were always undefined
  // P&L shows cost and profit, so it needs VIEW_PROFIT on top of VIEW_REPORTS.
  const canViewProfit = await hasPermission("VIEW_PROFIT");

  // A dashboard card (e.g. "Average Bill Value" / "Profit") can deep-link here with an explicit
  // range; falls back to the existing fixed 30-day window when absent so nothing else on this
  // page changes behavior.
  const fromParam = (sp?.from as string) || "";
  const toParam = (sp?.to as string) || "";
  const rangeEnd = toParam ? new Date(toParam) : new Date();
  const rangeDays = fromParam
    ? Math.max(1, Math.ceil((rangeEnd.getTime() - new Date(fromParam).getTime()) / (1000 * 60 * 60 * 24)))
    : 30;

  const [
    gstSummary,
    gstTrendData,
    peakHours,
    paymentSummary,
    categoryData,
    customerGrowth,
    customerGrowthChartData,
    topCustomers,
  ] = await Promise.all([
    getGstSummary(tenantId),
    getGstTrendData(tenantId, 30),
    getPeakHoursData(tenantId),
    getPaymentSummary(tenantId),
    getCategoryChartData(tenantId, 10),
    getCustomerGrowth(tenantId),
    getCustomerGrowthChartData(tenantId, rangeDays, fromParam ? rangeEnd : undefined),
    getTopCustomers(tenantId, 10),
  ]);

  const busiestHour = peakHours.reduce((max, h) => (h.total > max.total ? h : max), peakHours[0]);
  const totalPayments = paymentSummary.reduce((sum, p) => sum + p.total, 0);
  // Biggest first, matching the donut (PaymentMethodChart sorts the same way and colours by slot).
  const paymentRows = [...paymentSummary].sort((a, b) => b.total - a.total);
  const totalCategoryRevenue = categoryData.reduce((sum, c) => sum + c.value, 0);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Reports" description="Profit, GST, peak hours, payments, categories and customers." />

      {canViewProfit && <ProfitLossSection tenantId={tenantId} monthKey={(sp?.pl as string) || undefined} />}

      <h2 className="mb-3 mt-2 text-sm font-semibold text-gray-900">GST</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="GST · last 7 days" value={rupees2(gstSummary.weekTax)} icon={<Receipt className="h-4 w-4" />} />
        <StatCard label="GST · this month" value={rupees2(gstSummary.monthTax)} icon={<Receipt className="h-4 w-4" />} />
        <StatCard label="GST · this year" value={rupees2(gstSummary.yearTax)} icon={<Receipt className="h-4 w-4" />} />
        <StatCard
          label="Bills with GST"
          value={gstSummary.totalCount > 0 ? `${Math.round((gstSummary.taxableCount / gstSummary.totalCount) * 100)}%` : "0%"}
          hint={`${count(gstSummary.taxableCount)} of ${count(gstSummary.totalCount)} bills`}
          icon={<Wallet className="h-4 w-4" />}
        />
      </div>

      <Card className="mb-6">
        <CardHeader title="GST collected" description="Last 30 days" />
        <CardBody className="pt-3">
          <div className="h-64">
            {gstTrendData.every((d) => d.revenue === 0) ? (
              <EmptyState compact title="No GST collected in this period" className="h-full" />
            ) : (
              <RevenueChart data={gstTrendData} label="GST" color={CHART.primary} />
            )}
          </div>
        </CardBody>
      </Card>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Peak hours"
            description="Sales by hour of day, last 30 days"
            icon={<Clock className="h-4 w-4" />}
            action={busiestHour && busiestHour.total > 0 ? <Badge tone="primary">Busiest: {busiestHour.label}</Badge> : undefined}
          />
          <CardBody className="pt-3">
            <div className="h-72">
              {peakHours.every((h) => h.total === 0) ? <EmptyState compact title="No sales yet" className="h-full" /> : <PeakHoursChart data={peakHours} />}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Payment methods" description="Last 30 days" icon={<Wallet className="h-4 w-4" />} />
          <CardBody className="pt-3">
            <div className="h-60">
              {paymentSummary.length === 0 ? <EmptyState compact title="No payments recorded" className="h-full" /> : <PaymentMethodChart data={paymentSummary} />}
            </div>
            {paymentSummary.length > 0 && (
              <table className="mt-4 w-full text-sm">
                <thead className="sr-only">
                  <tr><th>Method</th><th>Bills</th><th>Amount</th><th>Share</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100 border-t border-gray-100">
                  {paymentRows.map((p, i) => (
                    <tr key={p.method}>
                      <td className="py-2 font-medium text-gray-800">
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: SERIES[i] }} aria-hidden />
                          {PAYMENT_LABEL[p.method] ?? p.method}
                        </span>
                      </td>
                      <td className="py-2 text-gray-500 tabular-nums">{count(p.count)} bills</td>
                      <td className="py-2 text-right font-semibold tabular-nums text-gray-900">{rupees2(p.total)}</td>
                      <td className="w-14 py-2 text-right text-xs tabular-nums text-gray-500">{totalPayments > 0 ? `${((p.total / totalPayments) * 100).toFixed(0)}%` : "0%"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Top categories" description="Revenue share, last 90 days" icon={<Tag className="h-4 w-4" />} />
        <CardBody className="pt-3">
          <div className="h-80">
            {categoryData.length === 0 ? <EmptyState compact title="No category data yet" className="h-full" /> : <FullCategoryChart data={categoryData} />}
          </div>
          {categoryData.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {categoryData.map((c) => (
                <li key={c.name} className="flex items-center justify-between rounded-lg border border-gray-200/70 bg-gray-50/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium text-gray-700">{c.name}</span>
                  <span className="ml-2 text-xs tabular-nums text-gray-500">{totalCategoryRevenue > 0 ? `${((c.value / totalCategoryRevenue) * 100).toFixed(0)}%` : "0%"}</span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="New customers"
            description={`${count(customerGrowth.newCustomers)} new · ${count(customerGrowth.returningCustomers)} returning this month`}
            icon={<Users className="h-4 w-4" />}
          />
          <CardBody className="pt-3">
            <div className="h-64">
              {customerGrowthChartData.length === 0 ? <EmptyState compact title="No new customers in this period" className="h-full" /> : <CustomerGrowthChart data={customerGrowthChartData} />}
            </div>
          </CardBody>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Top customers" description="By total spend" className="pb-4" />
          {topCustomers.length === 0 ? (
            <EmptyState compact title="No customer purchases yet" description="Customers are saved when a bill has a phone number." />
          ) : (
            <ol className="divide-y divide-gray-100 border-t border-gray-100">
              {topCustomers.map((c, index) => (
                <li key={c.id}>
                  <Link href={`/customers/${c.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-gray-50/70">
                    <span className="w-6 text-sm font-semibold tabular-nums text-gray-400">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{c.name}</p>
                      <p className="text-xs text-gray-500">{c.phone} · {count(c.orders)} bills</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums text-gray-900">{rupees2(c.spend)}</p>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
