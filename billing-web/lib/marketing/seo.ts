import type { Metadata } from "next";

/**
 * The public address of this deployment, used for canonical and Open Graph URLs, robots.txt,
 * the sitemap and links in emails. Server-side only (no client component imports this file).
 *
 * 1. NEXT_PUBLIC_SITE_URL when set (use it once CafeOS has its own domain).
 * 2. VERCEL_PROJECT_PRODUCTION_URL, which Vercel sets on every deployment to the project's
 *    production domain (custom domain if there is one). Without this, production pages declared
 *    http://localhost:3000 as their canonical URL and approval emails linked to localhost.
 * 3. NEXTAUTH_URL, which every real deployment needs anyway.
 * 4. http://localhost:3000 for local development.
 */
export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const trim = (v: string | undefined) => v?.trim().replace(/\/+$/, "") || "";
  const explicit = trim(env.NEXT_PUBLIC_SITE_URL);
  if (explicit) return explicit;
  const vercel = trim(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (vercel) return /^https?:\/\//.test(vercel) ? vercel : `https://${vercel}`;
  const auth = trim(env.NEXTAUTH_URL);
  if (auth) return auth;
  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = "CafeOS";
export const SITE_TAGLINE = "The Complete Cafe Management Platform";

export function buildMetadata({
  title,
  description,
  path = "/",
}: {
  title: string;
  description: string;
  path?: string;
}): Metadata {
  const url = `${SITE_URL}${path}`;
  const fullTitle = path === "/" ? title : `${title} | ${SITE_NAME}`;

  return {
    title: fullTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
    },
  };
}
