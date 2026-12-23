import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";

export const metadata = buildMetadata({
  title: "Cookie Policy",
  description: "The cookies and browser storage CafeOS uses. All are needed to sign in and keep the site secure; there are no advertising or tracking cookies.",
  path: "/cookie-policy",
});

// Cookies: NextAuth's session, CSRF and callback-URL cookies (lib/auth/nextauth.ts). Browser
// storage: "remember me" on the staff login (app/auth/login), the customer session summary
// (app/customer/CustomerNav.tsx) and the scanned table's token (sessionStorage, cafe websites).
// No analytics or advertising scripts are loaded anywhere.
export default function CookiePolicyPage() {
  const sections: LegalSection[] = [
    {
      id: "cookies",
      title: "Cookies we use",
      body: (
        <>
          <p>CafeOS uses only cookies that are strictly necessary for the website to work:</p>
          <ul>
            <li><strong>Sign-in session:</strong> keeps you signed in to the cafe dashboard or your customer account.</li>
            <li><strong>Security token:</strong> protects sign-in and other forms against cross-site request forgery.</li>
            <li><strong>Sign-in return address:</strong> takes you back to the page you were on after signing in.</li>
          </ul>
          <p>These cookies are set by CafeOS itself, not by third parties, and end when you sign out or when the session expires.</p>
        </>
      ),
    },
    {
      id: "storage",
      title: "Other storage in your browser",
      body: (
        <ul>
          <li>If you tick &quot;Remember me&quot; on the dashboard sign-in, your email address is saved in your browser so you don&apos;t have to type it again.</li>
          <li>Customer accounts keep a small summary of who is signed in (name and email) to show the menu bar.</li>
          <li>On a cafe website, the table you scanned is remembered until you close the tab.</li>
        </ul>
      ),
    },
    {
      id: "no-tracking",
      title: "No advertising or tracking cookies",
      body: (
        <p>
          We don&apos;t use advertising cookies, third-party analytics cookies or cross-site tracking. Cafe website
          visit counts are recorded on our own servers without cookies.
        </p>
      ),
    },
    {
      id: "app",
      title: "The CafeOS mobile app",
      body: (
        <p>
          The app does not use cookies. It keeps your sign-in token in your phone&apos;s secure storage, and your cart,
          recent searches and theme setting on the device.
        </p>
      ),
    },
    {
      id: "managing",
      title: "Managing cookies",
      body: (
        <p>
          You can clear or block cookies in your browser settings at any time. If you block them, you won&apos;t be able to
          stay signed in.
        </p>
      ),
    },
    {
      id: "contact",
      title: "Contact us",
      body: <ContactDetails showGrievanceOfficer={false} />,
    },
  ];

  return <LegalPage title="Cookie Policy" path="/cookie-policy" sections={sections} />;
}
