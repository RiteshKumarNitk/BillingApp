import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import BillingClient from "./BillingClient";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    redirect("/auth/login");
  }
  const tenantId = session.user.tenantId;

  // Every action on this page (checkout, cancel, plan change, coupon) is owner-only in
  // lib/actions/subscription.ts, so staff got a page full of buttons that all failed — and could
  // read the shop's SaaS invoices. Owners (ADMIN) and superadmins only.
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERADMIN") {
    return (
      <div className="max-w-xl mx-auto py-16 text-center">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
          <Lock className="w-6 h-6 text-gray-400" />
        </div>
        <h1 className="text-xl font-semibold text-gray-900">Billing is managed by the business owner</h1>
        <p className="mt-2 text-sm text-gray-500">
          Ask the owner of this account to change the plan or view subscription invoices.
        </p>
      </div>
    );
  }

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  // Independent reads, run together. The tenant select is only what BillingClient renders: this
  // object is serialized into the page (the full row carries the owner's Aadhaar card URL).
  const [tenant, subscriptions, invoices, plans, productCount, userCount, transactionCount] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, email: true, createdAt: true, subscriptionPlan: true },
    }),
    prisma.tenantSubscription.findMany({
      where: { tenantId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.invoice.findMany({
      where: { tenantId },
      include: { subscription: { include: { plan: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { amount: "asc" },
    }),
    prisma.product.count({ where: { tenantId } }),
    prisma.user.count({ where: { tenantId } }),
    prisma.transaction.count({
      where: {
        tenantId,
        status: { not: "HELD" },
        createdAt: { gte: startOfMonth },
      },
    }),
  ]);

  if (!tenant) redirect("/dashboard");

  const activeSub = subscriptions.find((s) => ["ACTIVE", "TRIAL", "PAST_DUE"].includes(s.status));

  const usage = {
    products: productCount,
    users: userCount,
    transactions: transactionCount,
  };

  return (
    <div className="max-w-6xl mx-auto py-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Billing & Subscriptions</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your SaaS plan, view payment invoices, and track resource limits</p>
      </header>

      <BillingClient
        tenant={tenant}
        activeSub={activeSub}
        subscriptions={subscriptions}
        invoices={invoices}
        plans={plans}
        usage={usage}
      />
    </div>
  );
}
