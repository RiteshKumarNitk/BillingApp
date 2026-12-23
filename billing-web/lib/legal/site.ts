// Business details for the public legal pages (privacy, terms, refunds, shipping, contact, account
// deletion). Google Play and Razorpay both check these pages, and both expect real contact details.
//
// They come from environment variables so nothing is hard-coded: set them in Vercel
// (Settings -> Environment Variables) and redeploy, because these pages are static and read the
// values at build time. A value that isn't set is left off the page, never replaced with a
// made-up one. See docs/PRODUCTION_READINESS.md (environment table).

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

// Change this whenever the wording of a policy changes in a way users should know about.
export const LEGAL_LAST_UPDATED = "23 December 2026";

export const PRODUCT_NAME = "CafeOS";

export interface LegalDetails {
  /** Registered business name that operates CafeOS, e.g. "Example Technologies Pvt. Ltd." */
  entityName: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  /** Registered or business address, one line or several separated by commas. */
  address: string | null;
  /** Grievance Officer required by India's IT Rules 2011 and DPDP Act 2023; reached at supportEmail. */
  grievanceOfficer: string | null;
  /** City whose courts hear disputes, e.g. "Jaipur". */
  jurisdictionCity: string | null;
}

export function getLegalDetails(): LegalDetails {
  return {
    entityName: env("LEGAL_ENTITY_NAME"),
    supportEmail: env("SUPPORT_EMAIL"),
    supportPhone: env("SUPPORT_PHONE"),
    address: env("BUSINESS_ADDRESS"),
    grievanceOfficer: env("GRIEVANCE_OFFICER_NAME"),
    jurisdictionCity: env("LEGAL_JURISDICTION_CITY"),
  };
}

/** "CafeOS" alone, or "CafeOS, operated by <entity>" once the entity name is configured. */
export function operatorLine(details: LegalDetails = getLegalDetails()): string {
  return details.entityName ? `${PRODUCT_NAME}, operated by ${details.entityName}` : PRODUCT_NAME;
}

/** Names of the contact settings a production deploy should have; used for a startup warning. */
export function missingLegalDetails(details: LegalDetails = getLegalDetails()): string[] {
  const missing: string[] = [];
  if (!details.entityName) missing.push("LEGAL_ENTITY_NAME");
  if (!details.supportEmail) missing.push("SUPPORT_EMAIL");
  if (!details.supportPhone) missing.push("SUPPORT_PHONE");
  if (!details.address) missing.push("BUSINESS_ADDRESS");
  if (!details.grievanceOfficer) missing.push("GRIEVANCE_OFFICER_NAME");
  return missing;
}
