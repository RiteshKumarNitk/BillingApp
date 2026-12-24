import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import NextTopLoader from 'nextjs-toploader';
import { SITE_URL } from "@/lib/marketing/seo";
import "./globals.css";

// Exposed as a CSS variable and mapped to Tailwind's font-sans in globals.css, so pages that use
// the `font-sans` utility get Inter too (before, those 13 pages fell back to the system font).
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Display face for marketing headlines and the sign-in pages only (font-display); the product UI
// stays on Inter for legibility at small sizes.
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "CafeOS",
  description: "Point of sale, billing, orders and inventory for cafes and small businesses",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="font-sans antialiased">
        <NextTopLoader color="#cf4520" showSpinner={true} />
        {children}
      </body>
    </html>
  );
}