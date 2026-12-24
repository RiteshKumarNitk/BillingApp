import prisma from "@/lib/prisma";
import type { PricingTier } from "@/app/pricing/PricingClient";

// Tier order, highlighting and the one-line description are marketing decisions; everything else
// (price, trial length, staff/table/theme limits) comes straight from the live SubscriptionPlan
// table that /admin/plans manages, so the website can never show a price that isn't charged.
// Shared by the home page and /pricing.
const TIER_META: Record<string, { description: string; popular: boolean }> = {
  Starter: { description: "Perfect for one cafe.", popular: false },
  Professional: { description: "For growing cafes with a team.", popular: true },
  Enterprise: { description: "Unlimited staff, tables, and themes.", popular: false },
};

const TIER_NAMES = ["Starter", "Professional", "Enterprise"];

export async function getPricingTiers(): Promise<PricingTier[]> {
  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { amount: "asc" },
  });

  return TIER_NAMES.map((name) => {
    const monthlyPlan = plans.find((p) => p.name === name && p.interval === "MONTHLY");
    const yearlyPlan = plans.find((p) => p.name === `${name} (Yearly)` && p.interval === "YEARLY");
    const meta = TIER_META[name];
    return {
      name,
      description: meta.description,
      popular: meta.popular,
      monthly: monthlyPlan
        ? {
            amount: monthlyPlan.amount,
            trialDays: monthlyPlan.trialDays,
            maxUsers: monthlyPlan.maxUsers,
            maxTables: monthlyPlan.maxTables,
            themeCount: monthlyPlan.allowedThemes.length > 0 ? monthlyPlan.allowedThemes.length : "All",
          }
        : null,
      yearly: yearlyPlan ? { amount: yearlyPlan.amount } : null,
    };
  });
}

/** Same as getPricingTiers, but an empty list instead of an error (the home page must still render
 *  if the database is briefly unreachable; it then just links to /pricing). */
export async function getPricingTiersSafe(): Promise<PricingTier[]> {
  try {
    return await getPricingTiers();
  } catch (error) {
    console.error("Couldn't load plans for the home page:", error instanceof Error ? error.message : error);
    return [];
  }
}
