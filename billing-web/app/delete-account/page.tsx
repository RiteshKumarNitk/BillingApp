import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";
import { LEGAL_DISCOVER_UPDATED } from "@/lib/legal/site";

export const metadata = buildMetadata({
  title: "Delete Your Account",
  description:
    "How to delete your CafeOS customer account from the app or the website, what is deleted, and what the cafes you ordered from keep.",
  path: "/delete-account",
});

// The account-deletion page Google Play asks for (the "web link" in the Data safety form). It must
// describe what lib/customerAccountDeletion.ts actually does; update both together.
export default function DeleteAccountPage() {
  const sections: LegalSection[] = [
    {
      id: "in-the-app",
      title: "Delete your account in the CafeOS app",
      body: (
        <ol className="list-decimal space-y-2 pl-5">
          <li>Open the CafeOS app and sign in.</li>
          <li>Go to <strong>Profile → Settings</strong>.</li>
          <li>Tap <strong>Delete account</strong>.</li>
          <li>Enter your password and confirm. Your account is deleted straight away and you are signed out.</li>
        </ol>
      ),
    },
    {
      id: "on-the-web",
      title: "Delete your account on the website",
      body: (
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <Link href="/customer/auth/login">Sign in to your customer account</Link> with the same email and password
            you use in the app.
          </li>
          <li>Open <strong>My Profile</strong>.</li>
          <li>Under <strong>Delete account</strong>, enter your password and confirm.</li>
        </ol>
      ),
    },
    {
      id: "cannot-sign-in",
      title: "If you can't sign in",
      body: (
        <>
          <p>
            Use <strong>Forgot password</strong>{" "}on the app&apos;s sign-in screen to reset your password, then follow
            the steps above. If that doesn&apos;t work, send us a deletion request from the email address on your
            account. We will confirm it is you and delete the account within 7 days.
          </p>
          <ContactDetails showGrievanceOfficer={false} />
        </>
      ),
    },
    {
      id: "what-is-deleted",
      title: "What is deleted",
      body: (
        <>
          <p>Deletion is permanent and can&apos;t be undone. We delete:</p>
          <ul>
            <li>your account details: name, email address, phone number and password;</li>
            <li>your saved addresses and favourite cafes;</li>
            <li>your in-app notifications;</li>
            <li>
              your Discover activity: the posts you liked and saved, your ratings and reviews of cafes, and any reports
              you made.
            </li>
          </ul>
          <p>
            Cafes you hid in Discover are remembered only on your phone, not on our servers.
          </p>
          <p>You are signed out on every device. You can sign up again later with the same email, as a new account.</p>
        </>
      ),
    },
    {
      id: "what-is-kept",
      title: "What the cafes keep",
      body: (
        <>
          <p>
            Each cafe you ordered from keeps its own record of your orders and bills, which may include your name, email address,
            phone number and any loyalty points you earned there. Cafes need these for their sales, tax
            and accounting records, and the law may require them to keep them for several years.
          </p>
          <p>
            After you delete your account, these records are no longer linked to it, and you can&apos;t see them in the
            app any more. To ask a cafe to remove its records about you, contact that cafe directly. See our{" "}
            <Link href="/privacy">Privacy Policy</Link> for more.
          </p>
        </>
      ),
    },
    {
      id: "cafe-owners",
      title: "Closing a cafe (business) account",
      body: (
        <p>
          Cafe owners: cancel your plan in <strong>Settings → Billing</strong>, then contact us to close the business
          account. We can send you an export of your data first. We delete the account and its data, including its
          Discover posts with their photos and videos, within 30 days of your request, except records the law
          requires us to keep. You can also delete any Discover post yourself at any time in the app.
        </p>
      ),
    },
  ];

  return (
    <LegalPage
      title="Delete Your Account"
      path="/delete-account"
      intro={
        <p>
          This page explains how to delete a CafeOS customer account, the account you use in the CafeOS app and to
          order on cafe websites built with CafeOS.
        </p>
      }
      sections={sections}
      lastUpdated={LEGAL_DISCOVER_UPDATED}
    />
  );
}
