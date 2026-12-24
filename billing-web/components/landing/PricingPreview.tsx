import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import Section from "@/components/marketing/Section";
import type { PricingTier } from "@/app/pricing/PricingClient";
import { rupees } from "@/lib/ui/format";
import { cn } from "@/lib/ui/cn";

// Prices come from the live plans (lib/marketing/plans.ts), never from copy in this file. With no
// plans loaded (database unreachable, or none set up yet) the section just links to /pricing.
export default function PricingPreview({ tiers }: { tiers: PricingTier[] }) {
  const shown = tiers.filter((t) => t.monthly);

  return (
    <Section
      id="pricing"
      className="bg-[#faf8f5] py-20 sm:py-24"
      eyebrow="Pricing"
      title="Simple plans, no surprises"
      subtitle="Every plan includes a 90-day free trial. No credit card needed, cancel anytime."
    >
      {shown.length > 0 && (
        <div className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3">
          {shown.map((t) => (
            <div
              key={t.name}
              className={cn(
                "relative flex flex-col rounded-2xl border bg-white p-6 shadow-card",
                t.popular ? "border-primary-300 ring-1 ring-primary-200" : "border-gray-200/80"
              )}
            >
              {t.popular && (
                <span className="absolute -top-3 left-6 rounded-full bg-primary-600 px-3 py-1 text-xs font-semibold text-white">Most popular</span>
              )}
              <h3 className="text-lg font-semibold text-gray-900">{t.name}</h3>
              <p className="mt-1 text-sm text-gray-500">{t.description}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="font-display text-4xl font-semibold tracking-tight text-gray-900">{rupees(t.monthly!.amount)}</span>
                <span className="text-sm text-gray-500">/ month</span>
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-gray-700">
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" aria-hidden />{limit(t.monthly!.maxUsers, "staff login", "staff logins")}</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" aria-hidden />{limit(t.monthly!.maxTables, "table", "tables")}</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" aria-hidden />{t.monthly!.themeCount === "All" ? "All website themes" : `${t.monthly!.themeCount} website themes`}</li>
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="mt-10 text-center">
        <Link
          href="/pricing"
          className="group inline-flex h-12 items-center gap-2 rounded-xl border border-gray-300 bg-white px-6 text-sm font-semibold text-gray-800 shadow-sm transition-colors hover:bg-gray-50"
        >
          Compare plans and yearly prices
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </Section>
  );
}

// -1 means "no limit" in the plans table (lib/subscription.ts enforces the same rule).
function limit(n: number, one: string, many: string) {
  if (n === -1) return `Unlimited ${many}`;
  return `Up to ${n} ${n === 1 ? one : many}`;
}
