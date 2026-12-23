"use client";

import Link from "next/link";
import { Mail, Phone, Zap } from "lucide-react";
import { LEGAL_LINKS } from "@/lib/legal/links";
import { LEGAL_DETAILS, telHref } from "@/lib/legal/site";

const footerLinks = {
  Product: [
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
    { label: "Website Themes", href: "/website-themes" },
    { label: "QR Ordering", href: "/qr-ordering" },
    { label: "POS", href: "/pos" },
    { label: "Kitchen Display", href: "/kitchen-display" },
  ],
  Company: [
    { label: "About Us", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "FAQ", href: "/faq" },
  ],
  Legal: LEGAL_LINKS.map(({ href, label }) => ({ label, href })),
};

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-gray-50">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-6">
          {/* Brand */}
          <div className="lg:col-span-3">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-lg shadow-indigo-500/25">
                <Zap className="h-5 w-5 text-white" fill="white" />
              </div>
              <span className="text-xl font-bold text-gray-900">
                Cafe<span className="text-indigo-600">OS</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-gray-500">
              The complete cafe management platform — website, QR ordering, kitchen queue, and POS billing, all in one place.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-gray-500">
              {LEGAL_DETAILS.supportEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-gray-400" aria-hidden />
                  <a href={`mailto:${LEGAL_DETAILS.supportEmail}`} className="transition-colors hover:text-gray-700">
                    {LEGAL_DETAILS.supportEmail}
                  </a>
                </li>
              )}
              {LEGAL_DETAILS.supportPhone && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-gray-400" aria-hidden />
                  <a href={telHref(LEGAL_DETAILS.supportPhone)} className="transition-colors hover:text-gray-700">
                    {LEGAL_DETAILS.supportPhone}
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Links */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="mb-4 text-sm font-semibold text-gray-900">{category}</h3>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-gray-500 transition-colors hover:text-gray-700"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-gray-200 pt-8 sm:flex-row">
          <p className="text-sm text-gray-400">
            &copy; {new Date().getFullYear()} CafeOS. All rights reserved.
          </p>
          <p className="text-xs text-gray-400">
            Made with ❤️ for cafes across India
          </p>
        </div>
      </div>
    </footer>
  );
}
