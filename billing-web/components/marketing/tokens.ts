// Single source for the brand literals repeated across every marketing page/component. A future
// rename touches this file (plus components/ui/Logo.tsx) instead of ~20 hardcoded strings.
export const BRAND_NAME = "CafeOS";
export const BRAND_TAGLINE = "Powering cafes. Connecting people.";

// The marketing accent. It used to be an indigo-to-violet gradient; the premium redesign uses the
// flat CafeOS coral (see docs/UI_DESIGN_SYSTEM.md). Kept as tokens so pages that compose them keep
// working unchanged.
export const GRADIENT_TEXT = "text-primary-600";
export const GRADIENT_BG = "bg-primary-600";
export const GRADIENT_BG_HOVER = "hover:bg-primary-700";

export const EYEBROW_CLASS =
  "mb-4 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary-700";

/** Display headings on the marketing site: the Fraunces serif, for a warm, editorial feel. */
export const DISPLAY_HEADING = "font-display font-semibold tracking-tight text-gray-900";
