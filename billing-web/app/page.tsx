import Navbar from "@/components/landing/Navbar";
import Hero from "@/components/landing/Hero";
import Features from "@/components/landing/Features";
import ProductTour from "@/components/landing/ProductTour";
import ForCustomers from "@/components/landing/ForCustomers";
import HowItWorks from "@/components/landing/HowItWorks";
import PricingPreview from "@/components/landing/PricingPreview";
import FAQ from "@/components/landing/FAQ";
import CTA from "@/components/landing/CTA";
import Footer from "@/components/landing/Footer";
import { buildMetadata } from "@/lib/marketing/seo";
import { getPricingTiersSafe } from "@/lib/marketing/plans";

// Plan prices come from the database; refreshing them hourly keeps the page fast and static-like.
export const revalidate = 3600;

export const metadata = buildMetadata({
  title: "CafeOS — Powering Cafes. Connecting People.",
  description:
    "Manage your entire cafe from one platform: POS billing with GST, online and table QR orders, a kitchen queue, stock, staff, reports and your own website. 90-day free trial, no credit card required.",
});

export default async function Home() {
  const tiers = await getPricingTiersSafe();

  return (
    <>
      <Navbar />
      <main className="min-h-screen">
        <Hero />
        <Features />
        <ProductTour />
        <ForCustomers />
        <HowItWorks />
        <PricingPreview tiers={tiers} />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
