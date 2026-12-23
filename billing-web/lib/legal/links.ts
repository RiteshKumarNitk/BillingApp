// Public policy pages, in the order they are listed in the footer and on each policy page.
// Google Play and Razorpay reviewers look for these together, so every page links to the rest.
export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/refund-policy", label: "Refund & Cancellation" },
  { href: "/shipping-policy", label: "Shipping & Delivery" },
  { href: "/cookie-policy", label: "Cookie Policy" },
  { href: "/delete-account", label: "Delete Your Account" },
] as const;
