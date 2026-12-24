import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { LEGAL_LINKS } from "@/lib/legal/links";
import { LEGAL_DETAILS, telHref } from "@/lib/legal/site";
import { Logo } from "@/components/ui/Logo";

const footerLinks = {
  Product: [
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
    { label: "POS billing", href: "/pos" },
    { label: "QR ordering", href: "/qr-ordering" },
    { label: "Kitchen display", href: "/kitchen-display" },
    { label: "Website themes", href: "/website-themes" },
  ],
  Company: [
    { label: "About us", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "FAQ", href: "/faq" },
    { label: "Cafe sign in", href: "/auth/login" },
    { label: "Customer sign in", href: "/customer/auth/login" },
  ],
  Legal: LEGAL_LINKS.map(({ href, label }) => ({ label, href })),
};

export default function Footer() {
  return (
    <footer className="border-t border-gray-200/80 bg-[#faf8f5]">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" aria-label="CafeOS home" className="inline-block">
              <Logo size={30} />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-gray-600">
              Powering cafes. Connecting people. Billing, orders, the kitchen, stock and your website, in one platform.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-gray-600">
              {LEGAL_DETAILS.supportEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                  <a href={`mailto:${LEGAL_DETAILS.supportEmail}`} className="break-all hover:text-gray-900">
                    {LEGAL_DETAILS.supportEmail}
                  </a>
                </li>
              )}
              {LEGAL_DETAILS.supportPhone && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                  <a href={telHref(LEGAL_DETAILS.supportPhone)} className="hover:text-gray-900">
                    {LEGAL_DETAILS.supportPhone}
                  </a>
                </li>
              )}
              {LEGAL_DETAILS.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                  <span>{LEGAL_DETAILS.address}</span>
                </li>
              )}
            </ul>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <nav key={category} aria-label={category}>
              <h3 className="mb-4 text-sm font-semibold text-gray-900">{category}</h3>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-gray-600 transition-colors hover:text-gray-900">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-gray-200 pt-6 text-sm text-gray-500 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} CafeOS{LEGAL_DETAILS.entityName ? `, operated by ${LEGAL_DETAILS.entityName}` : ""}. All rights reserved.</p>
          <p>Made in Jaipur for cafes across India</p>
        </div>
      </div>
    </footer>
  );
}
