import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { DISPLAY_HEADING, EYEBROW_CLASS } from "./tokens";
import { cn } from "@/lib/ui/cn";

// Compact header for every sub-page (features, pricing, POS, kitchen, ...). A server component:
// it used to animate in with framer-motion, which shipped that library to every marketing page.
export default function PageHero({
  eyebrow,
  title,
  subtitle,
  primaryCta = { label: "Start free trial", href: "/auth/register" },
  secondaryCta,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  primaryCta?: { label: string; href: string } | null;
  secondaryCta?: { label: string; href: string };
}) {
  return (
    <section className="relative overflow-hidden border-b border-gray-200/70 bg-[#faf8f5] pb-14 pt-14 sm:pb-16 sm:pt-20">
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-40 h-[420px] w-[420px] rounded-full bg-primary-100/60 blur-3xl" />
      <div className="relative mx-auto max-w-3xl px-6 text-center">
        {eyebrow && <div className={EYEBROW_CLASS}>{eyebrow}</div>}
        <h1 className={cn(DISPLAY_HEADING, "text-4xl leading-[1.1] sm:text-5xl")}>{title}</h1>
        {subtitle && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-gray-600">{subtitle}</p>}
        {(primaryCta || secondaryCta) && (
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {primaryCta && (
              <Link
                href={primaryCta.href}
                className="group inline-flex h-12 items-center gap-2 rounded-xl bg-primary-600 px-6 text-base font-semibold text-white shadow-sm transition-colors hover:bg-primary-700"
              >
                {primaryCta.label}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            )}
            {secondaryCta && (
              <Link
                href={secondaryCta.href}
                className="inline-flex h-12 items-center rounded-xl border border-gray-300 bg-white px-6 text-base font-semibold text-gray-800 shadow-sm transition-colors hover:bg-gray-50"
              >
                {secondaryCta.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
