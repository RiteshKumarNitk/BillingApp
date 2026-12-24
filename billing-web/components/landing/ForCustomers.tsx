import Link from "next/link";
import { Bell, Heart, MapPin, QrCode, ShoppingBag, Star } from "lucide-react";
import { DISPLAY_HEADING } from "@/components/marketing/tokens";
import { PhoneFrame } from "./Hero";
import { cn } from "@/lib/ui/cn";

// For people who visit cafes. The app isn't on Google Play yet, so there is no store badge or
// download link: only "coming soon", the web sign-in, and QR ordering, which needs no app.
const BENEFITS = [
  { icon: MapPin, title: "Discover cafes", text: "Browse cafes on CafeOS, on a list or a map." },
  { icon: ShoppingBag, title: "Order your way", text: "Dine-in or takeaway, straight from the menu with photos and prices." },
  { icon: Bell, title: "Know when it's ready", text: "Follow your order and get a notification as it moves along." },
  { icon: Star, title: "Earn loyalty points", text: "Collect points at cafes that offer them and use them on your bill." },
  { icon: Heart, title: "Keep your favourites", text: "Save the cafes you love so they are always a tap away." },
  { icon: QrCode, title: "No app at the table", text: "Scan the QR code on your table to order from your phone's browser." },
];

export default function ForCustomers() {
  return (
    <section id="customers" className="scroll-mt-20 overflow-hidden bg-espresso py-20 text-white sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-6 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary-300">
            For coffee lovers
          </p>
          <h2 className={cn(DISPLAY_HEADING, "text-3xl leading-tight !text-white sm:text-[2.75rem]")}>
            Discover cafes. Explore menus. Enjoy more.
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/70">
            The CafeOS app connects you with the cafes you love: see what&apos;s on the menu, order ahead or from your
            table, and collect rewards as you go.
          </p>

          <ul className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {BENEFITS.map((b) => (
              <li key={b.title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-primary-300">
                  <b.icon className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{b.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/65">{b.text}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white/90">
              <span className="h-2 w-2 rounded-full bg-primary-400" aria-hidden />
              Android app coming soon
            </span>
            <Link
              href="/customer/auth/login"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-gray-900 transition-colors hover:bg-cream"
            >
              Order on the web today
            </Link>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-md items-end justify-center gap-3 sm:max-w-lg sm:gap-4">
          <PhoneFrame src="/showcase/app-menu.webp" alt="A cafe's menu in the CafeOS app, with photos and prices" className="w-[31%] translate-y-6" />
          <PhoneFrame src="/showcase/app-home.webp" alt="The CafeOS app home screen with cafes to discover" className="w-[36%]" />
          <PhoneFrame src="/showcase/app-loyalty.webp" alt="Loyalty points for a cafe in the CafeOS app" className="w-[31%] translate-y-6" />
        </div>
      </div>
    </section>
  );
}
