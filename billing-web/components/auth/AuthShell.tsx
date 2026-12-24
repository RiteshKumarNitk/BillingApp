import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

// Shared frame for sign-in and registration: a warm espresso panel that says what CafeOS is
// (only things the product does today) beside a calm form. Below 1024px only the form shows.
const POINTS = [
  "GST-ready billing in a few taps, with held bills and invoices",
  "Orders from the CafeOS app and table QR codes, straight to the kitchen",
  "Sales, expenses and profit reports you can export",
];

export function AuthShell({ children, title, subtitle }: { children: ReactNode; title: string; subtitle?: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="relative hidden w-[46%] max-w-[720px] flex-col overflow-hidden bg-espresso px-12 py-10 text-white lg:flex xl:px-16">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary-500/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-caramel/20 blur-3xl" aria-hidden />
        <Link href="/" className="relative w-fit"><Logo tone="light" /></Link>
        <div className="relative mt-auto">
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">
            Your whole cafe,<br />in one calm place.
          </h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[15px] text-white/80">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-500/20 text-primary-300"><Check className="h-3.5 w-3.5" /></span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative -mb-24 mt-10 overflow-hidden rounded-t-2xl border border-white/10 shadow-2xl">
          <Image src="/showcase/dashboard.webp" alt="The CafeOS dashboard" width={1440} height={900} className="w-full" priority />
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-6 py-5 lg:hidden">
          <Link href="/"><Logo size={28} /></Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8 lg:py-12">
          <div className="w-full max-w-[420px]">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-gray-500">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}

/** Text input styling shared by the auth forms. */
export const authInput =
  "block w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400 hover:border-gray-400 focus:border-primary-600 focus:outline-none focus:ring-4 focus:ring-primary-600/10";
