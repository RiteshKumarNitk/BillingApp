import Link from "next/link";
import type { ReactNode } from "react";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import { LEGAL_LAST_UPDATED } from "@/lib/legal/site";
import { LEGAL_LINKS } from "@/lib/legal/links";

export interface LegalSection {
  /** Anchor id, e.g. "data-we-collect" -> /privacy#data-we-collect */
  id: string;
  title: string;
  body: ReactNode;
}

const OTHER_PAGES = [...LEGAL_LINKS, { href: "/contact", label: "Contact Us" }];

// Shared layout for the policy pages: title, fixed "last updated" date, a table of contents with
// anchor links, numbered sections, and links to the other policies. Server component, no client JS
// beyond the shared Navbar/Footer.
export default function LegalPage({
  title,
  path,
  intro,
  sections,
  lastUpdated = LEGAL_LAST_UPDATED,
}: {
  title: string;
  /** This page's own path, left out of the "Other policies" list. */
  path: string;
  intro?: ReactNode;
  sections: LegalSection[];
  /** This page's own "Last updated" date, when it changed after the shared LEGAL_LAST_UPDATED. */
  lastUpdated?: string;
}) {
  return (
    <main className="min-h-screen bg-white">
      <Navbar />
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-12 sm:pt-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">Legal</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-gray-500">Last updated: {lastUpdated}</p>

        {intro && <div className="mt-8 space-y-4 text-base leading-relaxed text-gray-600">{intro}</div>}

        {sections.length > 2 && (
          <nav aria-label="On this page" className="mt-8 rounded-2xl border border-gray-200 bg-gray-50 p-5">
            <p className="text-sm font-semibold text-gray-900">On this page</p>
            <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              {sections.map((section, i) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="text-gray-600 hover:text-primary-600">
                    {i + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="mt-10 space-y-10">
          {sections.map((section, i) => (
            <section key={section.id} id={section.id} className="scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900">
                {i + 1}. {section.title}
              </h2>
              <div className="mt-3 space-y-3 leading-relaxed text-gray-600 [&_a]:font-medium [&_a]:text-primary-600 [&_a:hover]:text-primary-700 [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                {section.body}
              </div>
            </section>
          ))}
        </div>

        <nav aria-label="Other policies" className="mt-16 border-t border-gray-200 pt-8">
          <p className="text-sm font-semibold text-gray-900">Other policies</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {OTHER_PAGES.filter((link) => link.href !== path).map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex rounded-full border border-gray-200 px-3 py-1.5 text-sm text-gray-600 transition-colors hover:border-primary-200 hover:bg-primary-50 hover:text-primary-700"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <Footer />
    </main>
  );
}
