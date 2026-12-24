import Link from "next/link";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import CTA from "@/components/landing/CTA";
import PageHero from "@/components/marketing/PageHero";
import Section from "@/components/marketing/Section";
import { buildMetadata } from "@/lib/marketing/seo";
import { STUDIO_THEMES } from "@/lib/website/studio/themes";
import { FONT_PRESETS } from "@/lib/website/studio/fonts";
import ThemeShowcase from "@/components/website/studio/ThemeShowcase";
import { Palette, MonitorSmartphone, FileClock, LayoutList, UtensilsCrossed, ShieldCheck } from "lucide-react";

export const metadata = buildMetadata({
  title: "Restaurant Website Themes",
  description: "Six restaurant and cafe website themes with live customization, drafts and one-click publishing. Your real menu, your brand, online ordering built in.",
  path: "/website-themes",
});

const capabilities = [
  { icon: Palette, title: "Six distinct designs", description: "Fine dining, cozy cafe, fast food, fresh and healthy, Indian heritage and modern minimal. Each has its own header, hero, menu cards and footer, not just different colours." },
  { icon: MonitorSmartphone, title: "Live preview on every screen", description: "See every change instantly on desktop, tablet and mobile before anyone else does." },
  { icon: FileClock, title: "Drafts and one-click publish", description: "Work on a draft for as long as you like. Visitors only see it when you publish, and you can restore the previous version." },
  { icon: LayoutList, title: "Sections you control", description: "Show, hide and reorder the hero, featured dishes, offers, gallery, hours, map and more." },
  { icon: UtensilsCrossed, title: "Your real menu", description: "Products, prices, photos and stock come straight from your CafeOS menu, so the website never disagrees with the counter." },
  { icon: ShieldCheck, title: "Safe by design", description: "No code to break: colours, fonts and layouts are chosen from checked options, and every setting is validated before it goes live." },
];

const LABEL = {
  header: { centered: "Centered logo", classic: "Logo left", bar: "Bold colour bar", airy: "Airy", stacked: "Stacked with info row", editorial: "Thin editorial" },
  hero: { cinematic: "Full-screen photo", split: "Text + photo", promo: "Colour block + sticker", fresh: "Airy photo card", banner: "Framed panel", editorial: "Big headline" },
  menu: { grid: "Cards", list: "Menu list", image: "Big photos", compact: "Compact" },
  footer: { columns: "Columns", centered: "Centered", bold: "Bold CTA", minimal: "Minimal", editorial: "Editorial" },
} as const;

export default function WebsiteThemesPage() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <PageHero
        eyebrow="Website Studio"
        title="A restaurant website that looks like your brand"
        subtitle="Pick a theme, make it yours with live preview, and publish when you're ready. Your real menu and online ordering are built in."
        secondaryCta={{ label: "Try the customizer", href: "/website-themes/cozy-cafe/customize" }}
      />

      <Section className="bg-white py-16" eyebrow="Theme gallery" title="Six themes, six different restaurants" subtitle="Every demo is a complete website with a sample menu. Try the cart too: in the demo nothing is ordered or charged.">
        <ThemeShowcase />
      </Section>

      <Section className="bg-[#faf8f5] py-16" eyebrow="Compare" title="What makes each theme different">
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Theme</th>
                <th scope="col" className="px-4 py-3 font-semibold">Best for</th>
                <th scope="col" className="px-4 py-3 font-semibold">Fonts</th>
                <th scope="col" className="px-4 py-3 font-semibold">Header</th>
                <th scope="col" className="px-4 py-3 font-semibold">Hero</th>
                <th scope="col" className="px-4 py-3 font-semibold">Menu</th>
                <th scope="col" className="px-4 py-3 font-semibold">Footer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {STUDIO_THEMES.map((t) => (
                <tr key={t.id} className="align-top">
                  <th scope="row" className="px-4 py-3">
                    <Link href={`/website-themes/${t.id}`} className="font-semibold text-gray-900 hover:text-primary-700">{t.name}</Link>
                    <span className="mt-1 flex gap-1" aria-hidden>{[t.appearance.colors.primary, t.appearance.colors.secondary, t.appearance.colors.background].map((c) => <span key={c} className="h-3 w-3 rounded-full ring-1 ring-black/10" style={{ background: c }} />)}</span>
                  </th>
                  <td className="px-4 py-3 text-gray-600">{t.bestFor}</td>
                  <td className="px-4 py-3 text-gray-600">{FONT_PRESETS[t.appearance.headingFont].label} / {FONT_PRESETS[t.appearance.bodyFont].label}</td>
                  <td className="px-4 py-3 text-gray-600">{LABEL.header[t.header.layout]}</td>
                  <td className="px-4 py-3 text-gray-600">{LABEL.hero[t.hero.layout]}</td>
                  <td className="px-4 py-3 text-gray-600">{LABEL.menu[t.menu.layout]}</td>
                  <td className="px-4 py-3 text-gray-600">{LABEL.footer[t.footer.layout]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section className="bg-white py-16" eyebrow="Website Studio" title="Everything you need, nothing to code">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((cap) => (
            <div key={cap.title} className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-600 shadow-sm">
                <cap.icon className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">{cap.title}</h3>
              <p className="mt-2 text-sm text-gray-500">{cap.description}</p>
            </div>
          ))}
        </div>
      </Section>

      <CTA />
      <Footer />
    </main>
  );
}
