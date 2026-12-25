import Link from "next/link";
import prisma from "@/lib/prisma";
import { format, subDays } from "date-fns";
import { ArrowRight, Building, CheckCircle2, Clock, CreditCard, Flag, IndianRupee, Receipt, TrendingDown, TrendingUp, Users } from "lucide-react";
import { countDiscoverReportsWaiting } from "@/lib/discover/adminModeration";
import SuperAdminChart from "./SuperAdminChart";
import RevenueChart from "./RevenueChart";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";
import { count, rupees } from "@/lib/ui/format";
import { cn } from "@/lib/ui/cn";

const PLATFORM_TENANT = "System Administration";

export default async function SuperAdminDashboard() {
  const now = new Date();
  const thirtyDaysAgo = subDays(now, 30);
  const notPlatform = { name: { not: PLATFORM_TENANT } };

  // Every figure here is independent, so they load together (they used to run one after another,
  // 13 round trips to the database before the page could render).
  const [
    totalTenants,
    activeTenants,
    totalUsers,
    activeSubscriptionsCount,
    trialSubscriptionsCount,
    totalRevenueResult,
    activeMonthlySubs,
    activeYearlySubs,
    recentTenants,
    rawGrowthData,
    plansStatsRaw,
    rawRevenueData,
    cancelledLast30Days,
    pendingSignups,
    pendingTenants,
    pastDueSubs,
    overdueInvoices,
    discoverReports,
  ] = await Promise.all([
    prisma.tenant.count({ where: notPlatform }),
    prisma.tenant.count({ where: { ...notPlatform, status: "ACTIVE" } }),
    prisma.user.count({ where: { role: { not: "SUPERADMIN" } } }),
    prisma.tenantSubscription.count({ where: { status: "ACTIVE" } }),
    prisma.tenantSubscription.count({ where: { status: "TRIAL" } }),
    prisma.invoice.aggregate({ where: { status: "PAID" }, _sum: { netAmount: true } }),
    prisma.tenantSubscription.findMany({ where: { status: "ACTIVE", plan: { interval: "MONTHLY" } }, include: { plan: true } }),
    prisma.tenantSubscription.findMany({ where: { status: "ACTIVE", plan: { interval: "YEARLY" } }, include: { plan: true } }),
    prisma.tenant.findMany({ take: 6, where: notPlatform, orderBy: { createdAt: "desc" } }),
    prisma.$queryRaw<any[]>`
      SELECT DATE("createdAt") as date, COUNT(*) as count
      FROM "Tenant"
      WHERE "createdAt" >= ${thirtyDaysAgo} AND "name" != ${PLATFORM_TENANT}
      GROUP BY DATE("createdAt")
      ORDER BY DATE("createdAt")
    `,
    prisma.subscriptionPlan.findMany({ include: { _count: { select: { subscriptions: { where: { status: "ACTIVE" } } } } } }),
    prisma.$queryRaw<any[]>`
      SELECT DATE("billingDate") as date, SUM("netAmount") as revenue
      FROM "Invoice"
      WHERE "billingDate" >= ${thirtyDaysAgo} AND "status" = 'PAID'
      GROUP BY DATE("billingDate")
      ORDER BY DATE("billingDate")
    `,
    prisma.tenantSubscription.count({ where: { status: "CANCELLED", canceledAt: { gte: thirtyDaysAgo } } }),
    prisma.tenant.count({ where: { ...notPlatform, status: "PENDING" } }),
    prisma.tenant.findMany({ where: { ...notPlatform, status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 5, select: { id: true, name: true, createdAt: true, businessType: true } }),
    prisma.tenantSubscription.count({ where: { status: { in: ["PAST_DUE", "UNPAID"] } } }),
    prisma.invoice.count({ where: { status: "PENDING", dueDate: { lt: now } } }),
    countDiscoverReportsWaiting(),
  ]);

  const totalRevenue = totalRevenueResult._sum.netAmount || 0;
  // MRR = active monthly plan prices; ARR = MRR × 12 + active yearly plan prices.
  const mrr = activeMonthlySubs.reduce((sum, s) => sum + s.plan.amount, 0);
  const arr = mrr * 12 + activeYearlySubs.reduce((sum, s) => sum + s.plan.amount, 0);

  const growthData = rawGrowthData.map((item: { date: string | Date; count: string | number }) => ({
    date: format(new Date(item.date), "MMM dd"),
    count: Number(item.count),
  }));
  const revenueData = rawRevenueData.map((item: { date: string | Date; revenue: string | number }) => ({
    date: format(new Date(item.date), "MMM dd"),
    revenue: Number(item.revenue || 0),
  }));

  // Churn (approximate): cancelled in the last 30 days / (active now + those cancellations).
  const churnRate =
    activeSubscriptionsCount + cancelledLast30Days > 0 ? (cancelledLast30Days / (activeSubscriptionsCount + cancelledLast30Days)) * 100 : 0;

  // Same-named plans (monthly and yearly rows, or duplicates) are combined into one bar.
  const plansMap = new Map<string, (typeof plansStatsRaw)[number]>();
  for (const plan of plansStatsRaw) {
    const existing = plansMap.get(plan.name);
    if (!existing) plansMap.set(plan.name, { ...plan, _count: { ...plan._count } });
    else existing._count.subscriptions += plan._count.subscriptions;
  }
  const plansStats = Array.from(plansMap.values()).sort((a, b) => b._count.subscriptions - a._count.subscriptions);

  // Real items that need a person, worked out from the data above. (This panel used to be a
  // hardcoded "All systems operational" message that never changed.)
  const attention = [
    { n: pendingSignups, icon: Clock, label: pendingSignups === 1 ? "cafe is waiting for approval" : "cafes are waiting for approval", href: "/tenants?status=PENDING", tone: "warning" },
    { n: pastDueSubs, icon: CreditCard, label: pastDueSubs === 1 ? "subscription is past due or unpaid" : "subscriptions are past due or unpaid", href: "/tenants", tone: "danger" },
    { n: overdueInvoices, icon: Receipt, label: overdueInvoices === 1 ? "invoice is overdue" : "invoices are overdue", href: "/tenants", tone: "danger" },
    {
      n: discoverReports.waiting,
      icon: Flag,
      label: `reported Discover ${discoverReports.waiting === 1 ? "post or review is" : "posts and reviews are"} waiting for a decision${discoverReports.hidden ? ` (${count(discoverReports.hidden)} hidden from customers)` : ""}`,
      href: "/admin/discover-reports",
      tone: discoverReports.hidden ? "danger" : "warning",
    },
  ].filter((a) => a.n > 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Platform overview"
        description="Subscription revenue, subscribers and new cafes across CafeOS."
        actions={<ButtonLink href="/tenants" icon={<Building className="h-4 w-4" aria-hidden />}>Manage cafes</ButtonLink>}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Revenue received" value={rupees(totalRevenue)} hint="All paid subscription invoices" icon={<IndianRupee className="h-4 w-4" />} />
        <StatCard label="MRR" value={rupees(mrr)} hint={`ARR ${rupees(arr)}`} icon={<TrendingUp className="h-4 w-4" />} />
        <StatCard label="Active subscribers" value={count(activeSubscriptionsCount)} hint={`${count(trialSubscriptionsCount)} on a free trial`} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Churn · 30 days" value={`${churnRate.toFixed(1)}%`} hint={`${count(cancelledLast30Days)} cancellations`} icon={<TrendingDown className="h-4 w-4" />} />
        <StatCard
          label="Cafes"
          value={count(totalTenants)}
          hint={`${count(activeTenants)} active · ${count(totalUsers)} staff logins`}
          icon={<Building className="h-4 w-4" />}
          href="/tenants"
          className="col-span-2 xl:col-span-1"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Needs attention" description="From live data" />
          <CardBody className="pt-3">
            {attention.length === 0 ? (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
                <p>No cafes waiting for approval, no past-due subscriptions, no overdue invoices and no Discover reports to check.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {attention.map((a) => (
                  <li key={a.label}>
                    <Link
                      href={a.href}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-3 text-sm transition-colors",
                        a.tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100/70" : "border-red-200 bg-red-50 text-red-950 hover:bg-red-100/70"
                      )}
                    >
                      <a.icon className={cn("h-5 w-5 shrink-0", a.tone === "warning" ? "text-amber-600" : "text-red-600")} aria-hidden />
                      <span className="flex-1">
                        <span className="font-semibold tabular-nums">{count(a.n)}</span> {a.label}
                      </span>
                      <ArrowRight className="h-4 w-4 opacity-60" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {pendingTenants.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-medium text-gray-500">Oldest requests first</p>
                <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200/80">
                  {pendingTenants.map((t) => (
                    <li key={t.id}>
                      <Link href={`/tenants/${t.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-gray-50">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-gray-900">{t.name}</span>
                          <span className="text-xs text-gray-500">
                            {t.businessType ? `${t.businessType.charAt(0)}${t.businessType.slice(1).toLowerCase()} · ` : ""}
                            {format(new Date(t.createdAt), "d MMM yyyy")}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-primary-700">Review</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Subscription revenue" description="Paid invoices, last 30 days" />
          <CardBody className="pt-3">
            <div className="h-64">
              {revenueData.length > 0 ? <RevenueChart data={revenueData} /> : <EmptyState compact title="No paid invoices in the last 30 days" className="h-full" />}
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="New cafes" description="Sign-ups, last 30 days" />
          <CardBody className="pt-3">
            <div className="h-64">
              {growthData.length > 0 ? <SuperAdminChart growthData={growthData} /> : <EmptyState compact title="No sign-ups in the last 30 days" className="h-full" />}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Subscribers per plan"
            description="Active paid subscriptions"
            action={<Link href="/admin/plans" className="text-sm font-medium text-primary-700 hover:text-primary-800">Manage plans</Link>}
          />
          <CardBody className="pt-4">
            {plansStats.length === 0 ? (
              <EmptyState compact title="No plans set up yet" />
            ) : (
              <ul className="space-y-4">
                {plansStats.map((plan) => (
                  <li key={plan.id}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="font-medium text-gray-800">{plan.name}</span>
                      <span className="tabular-nums text-gray-600">{count(plan._count.subscriptions)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-primary-500"
                        style={{ width: `${activeSubscriptionsCount > 0 ? (plan._count.subscriptions / activeSubscriptionsCount) * 100 : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Recent sign-ups"
          action={
            <Link href="/tenants" className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:text-primary-800">
              View all <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
          className="pb-4"
        />
        {recentTenants.length === 0 ? (
          <EmptyState compact title="No cafes yet" />
        ) : (
          <div className="overflow-x-auto border-t border-gray-100">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50/70 text-left text-xs font-medium text-gray-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Cafe</th>
                  <th scope="col" className="px-5 py-3">Joined</th>
                  <th scope="col" className="px-5 py-3">Plan</th>
                  <th scope="col" className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentTenants.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-gray-50/70">
                    <td className="whitespace-nowrap px-5 py-3">
                      <Link href={`/tenants/${tenant.id}`} className="font-medium text-gray-900 hover:text-primary-700">{tenant.name}</Link>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{format(new Date(tenant.createdAt), "d MMM yyyy")}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-700">{tenant.subscriptionPlan || "—"}</td>
                    <td className="whitespace-nowrap px-5 py-3"><StatusBadge status={tenant.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
