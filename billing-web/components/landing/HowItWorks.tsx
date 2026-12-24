import Section from "@/components/marketing/Section";

// The real onboarding path: self-serve registration, then a review by the CafeOS team
// (lib/billing/subscriptionLifecycle.ts starts the trial on approval), then setup.
const STEPS = [
  { title: "Register your cafe", text: "Tell us about you and your business. It takes a couple of minutes, and there's no card to enter." },
  { title: "We activate your account", text: "Our team checks every new business and switches it on. Your 90-day free trial starts then." },
  { title: "Set up your menu and team", text: "Add items, prices, GST and photos, invite your staff, and print a QR code for each table." },
  { title: "Start billing and taking orders", text: "Bill at the counter, accept online and table orders, and watch the day's numbers come in." },
];

export default function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      className="bg-white py-20 sm:py-24"
      eyebrow="How it works"
      title="From sign-up to your first bill"
      subtitle="No hardware to buy: CafeOS runs in the browser on the laptop, tablet or phone you already have."
    >
      <ol className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative rounded-2xl border border-gray-200/80 bg-[#fdfbf8] p-6">
            <span className="font-display text-4xl font-semibold text-primary-600/90" aria-hidden>
              {String(i + 1).padStart(2, "0")}
            </span>
            <h3 className="mt-3 text-base font-semibold text-gray-900">
              <span className="sr-only">Step {i + 1}: </span>
              {s.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{s.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
