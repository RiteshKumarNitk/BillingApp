import Image from "next/image";
import { Check } from "lucide-react";
import { DISPLAY_HEADING, EYEBROW_CLASS } from "@/components/marketing/tokens";
import { cn } from "@/lib/ui/cn";

// Four workflows, each with a real screenshot of the app (public/showcase, captured from a local
// demo cafe with fictional data). Bullets describe shipped behaviour only.
const STEPS = [
  {
    eyebrow: "Billing",
    title: "Bill in a few taps, even at the rush",
    text: "Search or tap a category, pick a size, and the bill works out GST and discounts for you.",
    bullets: ["Dine-in, takeaway and delivery bills", "Hold a bill and pick it up later", "Cash, card or UPI, with change to return", "Print a GST invoice for any bill"],
    image: "/showcase/pos.webp",
    alt: "The CafeOS POS: a menu grid with photos on the left and the current order with totals on the right",
  },
  {
    eyebrow: "Orders & kitchen",
    title: "Every order in one queue",
    text: "Online and table QR orders arrive with a chime. Accept them, and the kitchen sees them next to counter tickets.",
    bullets: ["Accept, hold or reject new orders", "New, preparing and ready columns", "Wait times that turn amber, then red", "Collect payment when an online order is ready"],
    image: "/showcase/kitchen.webp",
    alt: "The CafeOS kitchen queue with new, preparing and ready tickets",
  },
  {
    eyebrow: "Insights",
    title: "Know how today is going, at a glance",
    text: "Sales, bills, best sellers and stock that's running low, on the first screen you open.",
    bullets: ["Daily, weekly, monthly and yearly sales", "Profit after cost of goods, for the people you allow", "Expenses and GST reports", "Export to CSV for your accountant"],
    image: "/showcase/dashboard.webp",
    alt: "The CafeOS dashboard with sales figures, a sales trend chart and best sellers",
  },
  {
    eyebrow: "Online",
    title: "Your cafe online, without a designer",
    text: "Choose a theme, add your logo and photos, and publish a website with your live menu and table ordering.",
    bullets: ["Themes made for cafes", "Your menu, always up to date", "A QR code for every table", "Contact form messages in your dashboard"],
    image: "/showcase/website.webp",
    alt: "A cafe website built with CafeOS, showing the hero image and menu",
  },
];

export default function ProductTour() {
  return (
    <section id="tour" className="scroll-mt-20 bg-[#faf8f5] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl space-y-20 px-5 sm:space-y-28 sm:px-6">
        {STEPS.map((s, i) => (
          <div key={s.title} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className={cn(i % 2 === 1 && "lg:order-2")}>
              <div className={EYEBROW_CLASS}>{s.eyebrow}</div>
              <h2 className={cn(DISPLAY_HEADING, "text-3xl leading-tight sm:text-4xl")}>{s.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-gray-600">{s.text}</p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {s.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                      <Check className="h-3 w-3" aria-hidden />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className={cn("overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-raised", i % 2 === 1 && "lg:order-1")}>
              <Image src={s.image} alt={s.alt} width={1440} height={900} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
