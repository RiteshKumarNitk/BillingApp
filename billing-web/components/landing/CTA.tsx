import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DISPLAY_HEADING } from "@/components/marketing/tokens";
import { cn } from "@/lib/ui/cn";

export default function CTA() {
  return (
    <section className="bg-white px-5 py-20 sm:px-6 sm:py-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary-600 px-6 py-14 text-center sm:px-12 sm:py-16">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-primary-800/40 blur-3xl" />
        <div className="relative">
          <h2 className={cn(DISPLAY_HEADING, "mx-auto max-w-2xl text-3xl leading-tight !text-white sm:text-[2.75rem]")}>
            Take your cafe to the next level
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/85">
            Join CafeOS and manage your cafe smarter. Start with a 90-day free trial, or talk to us first.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/auth/register"
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-base font-semibold text-primary-700 shadow-sm transition-colors hover:bg-cream"
            >
              Register your cafe
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-12 items-center rounded-xl border border-white/40 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10"
            >
              Contact our team
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
