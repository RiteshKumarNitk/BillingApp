import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import FAQ from "@/components/landing/FAQ";
import PageHero from "@/components/marketing/PageHero";
import PricingClient from "./PricingClient";
import { getPricingTiers } from "@/lib/marketing/plans";
import { buildMetadata } from "@/lib/marketing/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Pricing",
  description: "Simple, transparent pricing for cafes of every size. Every plan includes a 90-day free trial, no credit card required.",
  path: "/pricing",
});

export default async function PricingPage() {
  const tiers = await getPricingTiers();

  return (
    <main className="min-h-screen">
      <Navbar />
      <PageHero
        eyebrow="Pricing"
        title="Simple, transparent pricing"
        subtitle="Every plan includes a 90-day free trial. No credit card required, cancel anytime."
        primaryCta={null}
      />
      <div className="bg-white pb-24">
        <PricingClient tiers={tiers} />
      </div>
      <FAQ />
      <Footer />
    </main>
  );
}
