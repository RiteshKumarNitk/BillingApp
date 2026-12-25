// The new-cafe setup checklist: what a cafe still has to do after approval. Pure, so it is unit
// tested (tests/unit/onboarding.test.ts); the database side is lib/onboarding/setupFacts.ts.
// Shown to the owner on the dashboard and to the superadmin on /admin/onboarding.
// docs/ONBOARDING.md, "Setup checklist".

export type SetupFacts = {
  hasPhone: boolean;
  hasAddress: boolean;
  hasUpi: boolean;
  productCount: number;
  tableCount: number;
  staffCount: number;
  websitePublished: boolean;
  billCount: number;
  discoverPostCount: number;
};

export type SetupStepId = 'details' | 'bill' | 'menu' | 'tables' | 'staff' | 'website' | 'firstBill' | 'discover';

export type SetupStep = {
  id: SetupStepId;
  title: string;
  description: string;
  done: boolean;
  optional: boolean;
  href: string | null;
  cta: string;
};

export const MENU_MIN_ITEMS = 5;

export function buildSetupSteps(f: SetupFacts): SetupStep[] {
  return [
    { id: 'details', title: 'Add your cafe phone and address', description: 'Printed on bills and shown on your website and in the customer app.', done: f.hasPhone && f.hasAddress, optional: false, href: '/settings', cta: 'Open settings' },
    { id: 'bill', title: 'Add your UPI ID for bills', description: 'Customers can pay straight to you from the bill.', done: f.hasUpi, optional: false, href: '/settings#bill-details', cta: 'Add UPI ID' },
    { id: 'menu', title: `Add your menu (at least ${MENU_MIN_ITEMS} items)`, description: f.productCount > 0 ? `${f.productCount} item${f.productCount === 1 ? '' : 's'} so far. Import a spreadsheet or start from our cafe menu.` : 'Import a spreadsheet, or start from our ready-made cafe menu and edit prices.', done: f.productCount >= MENU_MIN_ITEMS, optional: false, href: '/products/import', cta: 'Import menu' },
    { id: 'tables', title: 'Set up tables and QR codes', description: 'Guests scan the table QR code to see your menu and order.', done: f.tableCount > 0, optional: false, href: '/tables', cta: 'Add tables' },
    { id: 'staff', title: 'Invite your staff', description: 'Each person gets their own sign-in, with only the access their role needs.', done: f.staffCount > 0, optional: true, href: '/users', cta: 'Invite staff' },
    { id: 'website', title: 'Publish your website', description: 'Pick a theme, add photos and publish. Your menu fills in by itself.', done: f.websitePublished, optional: false, href: '/website-studio', cta: 'Open Website Studio' },
    { id: 'firstBill', title: 'Make your first bill', description: 'Ring up a sale and print or share the bill. Completed bills are kept for your GST records.', done: f.billCount > 0, optional: false, href: '/billing', cta: 'Start billing' },
    { id: 'discover', title: 'Post on Discover in the CafeOS app', description: 'Your cafe already shows in the customer app. A post with photos or a short video helps customers find you.', done: f.discoverPostCount > 0, optional: true, href: null, cta: 'Open the CafeOS app' },
  ];
}

export type SetupSummary = { done: number; total: number; percent: number; complete: boolean; next: SetupStep | null; missing: SetupStep[] };

/** Progress counts the required steps; optional ones show but never hold a cafe back. */
export function summarizeSetup(steps: SetupStep[]): SetupSummary {
  const required = steps.filter((s) => !s.optional);
  const done = required.filter((s) => s.done).length;
  const missing = steps.filter((s) => !s.done);
  return {
    done,
    total: required.length,
    percent: required.length ? Math.round((done / required.length) * 100) : 100,
    complete: done === required.length,
    next: missing.find((s) => !s.optional) ?? missing[0] ?? null,
    missing,
  };
}
