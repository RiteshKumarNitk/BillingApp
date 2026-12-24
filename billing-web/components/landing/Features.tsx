import Link from "next/link";
import { ArrowUpRight, BarChart3, ChefHat, Globe, Package, QrCode, Receipt, ShieldCheck, Users } from "lucide-react";
import Section from "@/components/marketing/Section";

// The platform at a glance: one tile per module that exists in the app today.
const MODULES = [
  { icon: Receipt, title: "POS billing", text: "Fast bills with sizes, add-ons, combos, discounts and GST. Hold a bill and come back to it.", href: "/pos" },
  { icon: QrCode, title: "Online & QR orders", text: "Guests order from your website or the QR code on their table. Accept, hold or reject in one tap.", href: "/qr-ordering" },
  { icon: ChefHat, title: "Kitchen queue", text: "Every order, from the counter or a phone, on one screen: new, preparing, ready.", href: "/kitchen-display" },
  { icon: Package, title: "Menu & stock", text: "Items, categories, units and stock levels, with low-stock alerts and bulk updates.", href: "/features" },
  { icon: Users, title: "Customers & loyalty", text: "Customer history from every bill, loyalty points, and the app your regulars order from.", href: "/#customers" },
  { icon: ShieldCheck, title: "Team & roles", text: "Add staff with the access they need: billing only, or menu, reports and profit too.", href: "/features" },
  { icon: BarChart3, title: "Reports & expenses", text: "Sales, GST, expenses and profit, by day, month or year. Export to CSV.", href: "/features" },
  { icon: Globe, title: "Website builder", text: "Pick a theme and publish your cafe's website with your live menu. No designer needed.", href: "/website-themes" },
];

export default function Features() {
  return (
    <Section
      id="platform"
      className="bg-white py-20 sm:py-24"
      eyebrow="One platform"
      title={<>Everything your cafe runs on, in one place</>}
      subtitle="Billing, orders, the kitchen, stock, staff, customers and your website share the same data, so nothing is typed twice."
    >
      <ul className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-gray-200 bg-gray-200 sm:grid-cols-2 lg:grid-cols-4">
        {MODULES.map((m) => (
          <li key={m.title} className="bg-white">
            <Link href={m.href} className="group flex h-full flex-col p-6 transition-colors hover:bg-[#fdfbf8]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                <m.icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 flex items-center gap-1 text-base font-semibold text-gray-900">
                {m.title}
                <ArrowUpRight className="h-4 w-4 text-gray-400 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{m.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
