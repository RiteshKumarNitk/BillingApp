// Business details for the public legal pages (privacy, terms, refunds, shipping, contact, account
// deletion) and the site footer. Google Play and Razorpay both check these pages and expect real
// contact details. Set by the owner on 23 Dec 2026, kept here as plain constants so the server
// pages and the client-rendered footer always show the same values. To change them, edit this file
// and deploy. A value left as null is simply not shown.
//
// The operator named here must stay the name on the Google Play developer account and the Razorpay
// account: Play requires the privacy policy to name the developer shown on the store listing. The
// email, phone and address are the office contact the owner chose (InnovateX Technology, Jaipur).

// Change this whenever the wording of a policy changes in a way users should know about.
export const LEGAL_LAST_UPDATED = "23 December 2026";
// Privacy Policy, Terms and Delete-your-account page: Discover added.
export const LEGAL_DISCOVER_UPDATED = "25 December 2026";

export const PRODUCT_NAME = "CafeOS";

export interface LegalDetails {
  /** Person or registered business that operates CafeOS. */
  entityName: string | null;
  supportEmail: string | null;
  /** Sales enquiries; shown on the contact page only. */
  salesEmail: string | null;
  /** Shown as written; links dial it with spaces removed. */
  supportPhone: string | null;
  /** Business address, one line or several separated by commas. Razorpay requires one. */
  address: string | null;
  /** Grievance Officer required by India's IT Rules 2011 and DPDP Act 2023; reached at supportEmail. */
  grievanceOfficer: string | null;
  /** City whose courts hear disputes, e.g. "Jaipur". */
  jurisdictionCity: string | null;
}

export const LEGAL_DETAILS: LegalDetails = {
  entityName: "Ritesh Kumar",
  supportEmail: "info@innovatex-technology.com",
  salesEmail: "sales@innovatex-technology.com",
  supportPhone: "+91 96643 61738",
  address: "18-19-A Pawan General Store, Kartarpura Rd, Jaipur, Rajasthan 302006, India",
  grievanceOfficer: "Ritesh Kumar",
  jurisdictionCity: "Jaipur",
};

export function getLegalDetails(): LegalDetails {
  return LEGAL_DETAILS;
}

/** "CafeOS" alone, or "CafeOS, operated by <entity>" when the operator is set. */
export function operatorLine(details: LegalDetails = LEGAL_DETAILS): string {
  return details.entityName ? `${PRODUCT_NAME}, operated by ${details.entityName}` : PRODUCT_NAME;
}

/** tel: link target for a phone number as written ("+91 96643 61738" -> "tel:+919664361738"). */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** Details a store or payment review expects but that are still empty; logged at start-up. */
export function missingLegalDetails(details: LegalDetails = LEGAL_DETAILS): string[] {
  const missing: string[] = [];
  if (!details.entityName) missing.push("entityName");
  if (!details.supportEmail) missing.push("supportEmail");
  if (!details.supportPhone) missing.push("supportPhone");
  if (!details.address) missing.push("address");
  if (!details.grievanceOfficer) missing.push("grievanceOfficer");
  return missing;
}
