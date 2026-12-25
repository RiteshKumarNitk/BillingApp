import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import Sidebar from "@/components/Sidebar";
import TopNav from "@/components/TopNav";
import { ToastProvider } from "@/components/ui/Toast";
import { ConfirmProvider } from "@/components/ui/ConfirmDialog";
import { SidebarProvider } from "@/components/SidebarContext";
import SessionSync from "@/components/SessionSync";
import { getActiveSubscription } from "@/lib/subscription";
import { trialEndingNotice } from "@/lib/onboarding/rules";
import { TrialBanner } from "@/components/onboarding/TrialBanner";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/auth/login");
  }
  // Customer accounts have no staff workspace (M7); proxy.ts redirects them too.
  if (session.user.role === "CUSTOMER") {
    redirect("/customer");
  }

  // Only what the shell renders (name + business type). This object is serialized into the page,
  // so the full tenant row (Razorpay ids, settings, GST details…) must never be passed down (M8).
  let tenant: { name: string; businessType: string | null } | null = null;
  if (session.user.tenantId) {
    try {
      tenant = await prisma.tenant.findUnique({
        where: { id: session.user.tenantId },
        select: { name: true, businessType: true },
      });
    } catch (e) {
      console.error("Failed to fetch tenant:", e);
    }
  }

  // Trial ending soon: shown to the owner only (they choose the plan). docs/ONBOARDING.md.
  let trial: { daysLeft: number; endsAt: Date; planName: string } | null = null;
  if (session.user.role === "ADMIN" && session.user.tenantId) {
    try {
      const sub = await getActiveSubscription(session.user.tenantId);
      const notice = trialEndingNotice(sub);
      if (sub && notice) trial = { ...notice, planName: sub.planName };
    } catch (e) {
      console.error("Failed to read the trial state:", e);
    }
  }

  return (
    <SidebarProvider>
      <SessionSync />
      <div className="flex h-screen overflow-hidden bg-gray-50">
        <Sidebar user={session.user} tenant={tenant} />
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <TopNav user={session.user} tenant={tenant} />
          {trial && <TrialBanner daysLeft={trial.daysLeft} endsAt={trial.endsAt} planName={trial.planName} />}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <ToastProvider>
              <ConfirmProvider>{children}</ConfirmProvider>
            </ToastProvider>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
