import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import PageHero from "@/components/marketing/PageHero";
import Section from "@/components/marketing/Section";
import ContactForm from "./ContactForm";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";

export const metadata = buildMetadata({
  title: "Contact Us",
  description: "Have a question about CafeOS? Send us a message and we'll get back to you.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <PageHero
        eyebrow="Contact"
        title="Let's talk about your cafe"
        subtitle="Questions about pricing, a feature, or getting set up? Send us a message."
        primaryCta={null}
      />
      <Section className="bg-white py-16" containerClassName="mx-auto max-w-5xl px-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ContactForm />
          <aside aria-label="Contact details" className="space-y-4">
            <h2 className="text-lg font-bold text-gray-900">Reach us directly</h2>
            <ContactDetails showSalesEmail />
            <p className="text-sm text-gray-500">
              Questions about an order you placed with a cafe? Contact the cafe first; we&apos;re happy to help if
              it can&apos;t be resolved.
            </p>
          </aside>
        </div>
      </Section>
      <Footer />
    </main>
  );
}
