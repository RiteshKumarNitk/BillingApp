import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";

export const metadata = buildMetadata({
  title: "Refund & Cancellation Policy",
  description:
    "How cancelling a CafeOS subscription works, when we give refunds, how long refunds take, and how cancellations of cafe orders are handled.",
  path: "/refund-policy",
});

// Matches the billing code: cancelling from Settings -> Billing is "at period end" by default
// (lib/actions/subscription.ts cancelSubscription), a paid plan change starts a new Razorpay checkout
// and the old plan stops renewing once the new payment is confirmed (lib/actions/proration.ts),
// and customer orders are never paid through CafeOS.
export default function RefundPolicyPage() {
  const sections: LegalSection[] = [
    {
      id: "scope",
      title: "What this policy covers",
      body: (
        <p>
          This policy covers payments made to CafeOS for subscription plans by cafe owners. Payments for food
          and drink ordered from a cafe are made to the cafe, not to CafeOS; see{" "}
          <a href="#cafe-orders">section 6</a>.
        </p>
      ),
    },
    {
      id: "trial",
      title: "Free trials",
      body: (
        <p>
          Where a plan includes a free trial, you are not charged during the trial. Cancel before the trial ends and
          you pay nothing. If you don&apos;t cancel, your first payment is taken when the trial ends.
        </p>
      ),
    },
    {
      id: "cancelling",
      title: "Cancelling your subscription",
      body: (
        <ul>
          <li>You can cancel at any time in the dashboard under <strong>Settings → Billing</strong>, or by contacting us.</li>
          <li>Your plan stays active until the end of the period you have already paid for, and you will not be charged again.</li>
          <li>Your data stays in your account after cancellation. You can ask us to export or delete it (see our <Link href="/privacy">Privacy Policy</Link>).</li>
        </ul>
      ),
    },
    {
      id: "refunds",
      title: "Refunds",
      body: (
        <>
          <p>
            Subscription fees are paid in advance and are not refunded for a billing period that has already started,
            including when you cancel partway through it or stop using the service. We will refund you in full when:
          </p>
          <ul>
            <li>you were charged more than once for the same period;</li>
            <li>you were charged after cancelling, or after your trial ended when you had cancelled in time;</li>
            <li>money was taken but your plan was not activated, and we cannot activate it;</li>
            <li>you were charged the wrong amount (we refund the difference).</li>
          </ul>
          <p>
            If CafeOS was unavailable for a long time because of a problem on our side, contact us and we will
            consider a partial refund or credit.
          </p>
        </>
      ),
    },
    {
      id: "plan-changes",
      title: "Changing plans",
      body: (
        <ul>
          <li>
            Moving to a different paid plan starts that plan when its payment is confirmed; the old plan stops renewing
            at the same time. Unused time on the old plan is not refunded or carried over, so the best time to switch is
            near the end of a billing period.
          </li>
          <li>Moving to a free plan takes effect immediately and stops renewal of your paid plan. Unused paid time is not refunded.</li>
        </ul>
      ),
    },
    {
      id: "cafe-orders",
      title: "Cafe orders (customers)",
      body: (
        <ul>
          <li>Food and drink ordered through a cafe website, QR menu or the CafeOS app is sold and paid for at the cafe. CafeOS does not receive this money.</li>
          <li>You can cancel an order in the app until the cafe starts preparing it. After that, ask the cafe.</li>
          <li>Refunds or replacements for an order are decided by the cafe under its own policy. If you cannot resolve a problem with the cafe, contact us and we will help.</li>
        </ul>
      ),
    },
    {
      id: "how",
      title: "How to ask for a refund",
      body: (
        <>
          <p>
            Contact us within 30 days of the charge, with your business name, the email on your account, and the
            date and amount of the payment (the Razorpay payment ID helps if you have it). We will reply within 3 working
            days.
          </p>
          <p>
            Approved refunds are sent back to the original payment method through Razorpay. Banks usually credit them
            within 5–7 working days of approval, depending on the bank.
          </p>
          <ContactDetails showGrievanceOfficer={false} />
        </>
      ),
    },
  ];

  return <LegalPage title="Refund & Cancellation Policy" path="/refund-policy" sections={sections} />;
}
