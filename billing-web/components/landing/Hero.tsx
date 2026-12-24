import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { DISPLAY_HEADING } from "@/components/marketing/tokens";
import { cn } from "@/lib/ui/cn";

// Every point here is something the product does today (see docs/UI_UX_AUDIT.md for the
// no-invented-claims rule): no customer counts, uptime figures or testimonials.
const POINTS = ["90-day free trial", "No credit card needed", "GST-ready bills"];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#faf8f5]">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-56 h-[560px] w-[560px] rounded-full bg-primary-100/70 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -left-40 top-80 h-[420px] w-[420px] rounded-full bg-[#f1e4d3]/70 blur-3xl" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.02fr_1fr] lg:gap-10 lg:pb-24 lg:pt-20">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3 py-1 text-xs font-semibold text-primary-700">
            <span className="h-1.5 w-1.5 rounded-full bg-primary-500" aria-hidden />
            Cafe management + a customer app, together
          </p>
          <h1 className={cn(DISPLAY_HEADING, "text-[2.6rem] leading-[1.05] sm:text-6xl lg:text-[4.1rem]")}>
            Powering cafes.
            <br />
            <span className="text-primary-600">Connecting people.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
            Manage your entire cafe from one platform: POS billing with GST, online and table QR orders, a kitchen
            queue, stock, staff and reports, plus a website and an app your customers order from.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/auth/register"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary-600 px-6 text-base font-semibold text-white shadow-sm transition-colors hover:bg-primary-700"
            >
              Register your cafe
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link
              href="/#customers"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-gray-300 bg-white px-6 text-base font-semibold text-gray-800 shadow-sm transition-colors hover:bg-gray-50"
            >
              I&apos;m a customer
            </Link>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-600" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>

        {/* Real screens: the owner dashboard in a browser frame, the customer app in a phone. */}
        <div className="relative mx-auto w-full max-w-2xl lg:max-w-none">
          <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-pop">
            <div className="flex items-center gap-1.5 border-b border-gray-100 bg-gray-50 px-4 py-2.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
              <span className="ml-3 h-5 flex-1 rounded-md bg-white ring-1 ring-gray-200" />
            </div>
            <Image
              src="/showcase/dashboard.webp"
              alt="The CafeOS owner dashboard: today's sales, pending orders, a sales trend chart and best sellers"
              width={1440}
              height={900}
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="h-auto w-full"
            />
          </div>
          <div className="absolute -bottom-8 -left-4 w-[28%] min-w-[110px] max-w-[190px] sm:-left-8">
            <PhoneFrame src="/showcase/app-home.webp" alt="The CafeOS customer app home screen with nearby cafes" priority />
          </div>
        </div>
      </div>
    </section>
  );
}

export function PhoneFrame({ src, alt, priority = false, className }: { src: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <div className={cn("rounded-[1.6rem] bg-gray-900 p-[5px] shadow-pop ring-1 ring-black/10", className)}>
      <Image src={src} alt={alt} width={390} height={844} priority={priority} sizes="200px" className="h-auto w-full rounded-[1.3rem]" />
    </div>
  );
}
