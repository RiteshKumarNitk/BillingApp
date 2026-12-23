import type { Metadata } from "next";
import { Inter } from "next/font/google";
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
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        <NextTopLoader color="#4f46e5" showSpinner={true} />
        {children}
      </body>
    </html>
  );
}