import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";
import { getLegalDetails, operatorLine, LEGAL_DISCOVER_UPDATED } from "@/lib/legal/site";

export const metadata = buildMetadata({
  title: "Terms of Service",
  description:
    "The terms for using CafeOS: the cafe dashboard and subscriptions for cafe owners, and ordering through cafe websites, QR menus and the CafeOS app.",
  path: "/terms",
});

// Billing statements here follow the code: paid plans are Razorpay subscriptions with an auto-debit
// mandate (lib/actions/subscription.ts createCheckoutSession); a trial is offered once per business
// (hasUsedTrialOrPaid); failed renewals are retried 3 times, 3 days apart, then the plan becomes
// UNPAID and dashboard access pauses (app/api/cron/dunning); customer orders are paid to the cafe,
// and the customer can cancel only while the order is PENDING or ON_HOLD
// (app/api/mobile/customer/orders/[id]/route.ts).
// Discover (25 Dec 2026): limits from lib/discover/constants.ts (10 photos or one 90-second video,
// 20 posts per cafe per day, 3 reports hide a post or review); owners can only pick the built-in
// music (lib/discover/music.ts); one review per customer per cafe, editable and deletable.
export default function TermsPage() {
  const details = getLegalDetails();
  const operator = operatorLine(details);
  const courts = details.jurisdictionCity ? `the courts at ${details.jurisdictionCity}, India` : "the competent courts in India";

  const sections: LegalSection[] = [
    {
      id: "agreement",
      title: "About these terms",
      body: (
        <>
          <p>
            These terms are an agreement between you and {operator}{" "}(&quot;CafeOS&quot;, &quot;we&quot;,
            &quot;us&quot;). They apply when you use the CafeOS website, the cafe dashboard, a cafe website or QR
            menu built on CafeOS, or the CafeOS mobile app. By creating an account or using CafeOS you accept these
            terms and our <Link href="/privacy">Privacy Policy</Link>.
          </p>
          <p>
            Sections 3 to 5 apply to <strong>cafe owners</strong> who use CafeOS to run their business. Section 6
            applies to <strong>customers</strong> who order from cafes through CafeOS. Section 7 covers{" "}
            <strong>Discover</strong>, the part of the CafeOS app where cafes post photos and videos and customers
            review cafes. Everything else applies to everyone.
          </p>
        </>
      ),
    },
    {
      id: "accounts",
      title: "Accounts",
      body: (
        <ul>
          <li>You must be at least 18 years old to create an account.</li>
          <li>Give accurate information and keep it up to date.</li>
          <li>Keep your password secret. You are responsible for what happens under your account; tell us at once if you think someone else has used it.</li>
          <li>Cafe owners must be authorised to act for the business they register and are responsible for the staff accounts they create and the permissions they give.</li>
        </ul>
      ),
    },
    {
      id: "subscriptions",
      title: "Plans, trials and payment (cafe owners)",
      body: (
        <>
          <ul>
            <li>
              Plans, prices and features are shown on our <Link href="/pricing">pricing page</Link> and in your
              dashboard. Prices are in Indian Rupees; GST and other taxes are added where applicable.
            </li>
            <li>
              Paid plans are billed monthly or yearly through Razorpay. When you subscribe, you authorise Razorpay to
              charge you automatically at the start of each billing period until you cancel.
            </li>
            <li>
              Where a plan includes a free trial, it is available once per business. You will not be charged until the
              trial ends; cancel before then and you pay nothing.
            </li>
            <li>
              If a renewal payment fails, we will retry it and send you reminders. If it still has not been paid after
              three attempts, about three days apart, access to the dashboard pauses until the invoice is paid. Your
              data is not deleted.
            </li>
            <li>
              We may change our prices. A new price applies from your next billing period, and we will tell you at
              least 15 days before.
            </li>
          </ul>
          <p>
            Cancellation and refunds are covered by our{" "}
            <Link href="/refund-policy">Refund &amp; Cancellation Policy</Link>.
          </p>
        </>
      ),
    },
    {
      id: "cafe-responsibilities",
      title: "Your responsibilities as a cafe owner",
      body: (
        <ul>
          <li>You are the seller of everything you sell through CafeOS. You set your menu, prices and taxes and are responsible for them, for food quality and safety, and for holding the licences your business needs (such as FSSAI registration).</li>
          <li>You are responsible for the bills and GST invoices you issue and for meeting your own tax obligations. CafeOS provides the tools; check that your tax settings are correct.</li>
          <li>You must handle your customers&apos; personal data lawfully, use it only for your business with them, and respond to their requests about it.</li>
          <li>You must honour orders you accept, or cancel them promptly and tell the customer.</li>
        </ul>
      ),
    },
    {
      id: "your-data",
      title: "Your content and data (cafe owners)",
      body: (
        <>
          <p>
            You own the menu, business, customer and order data you put into CafeOS. You give us permission to store,
            process and display it only as needed to provide the service to you, for example to show your menu on
            your website and in the CafeOS app.
          </p>
          <p>
            You can ask us for an export of your data at any time. If you close your account and ask us to delete your
            data, we will do so within 30 days, except records the law requires us to keep.
          </p>
        </>
      ),
    },
    {
      id: "ordering",
      title: "Ordering from cafes (customers)",
      body: (
        <ul>
          <li>
            When you order through a cafe website, QR menu or the CafeOS app, you are buying from that cafe, not from
            CafeOS. The cafe sets the prices, prepares your order and is responsible for it. CafeOS provides the
            technology that passes your order to the cafe.
          </li>
          <li>Prices, taxes and availability are set by the cafe and may change. The bill from the cafe is final.</li>
          <li>You pay the cafe directly. CafeOS does not take payment for food orders.</li>
          <li>You can cancel an order in the app until the cafe starts preparing it. After that, ask the cafe.</li>
          <li>A cafe may decline or cancel an order, for example if an item is unavailable.</li>
          <li>If you have an allergy or dietary need, check with the cafe before ordering.</li>
          <li>Questions or complaints about an order go to the cafe first. If you cannot resolve it, contact us and we will help.</li>
        </ul>
      ),
    },
    {
      id: "discover",
      title: "Discover: posts and reviews",
      body: (
        <>
          <p><strong>Cafe owners posting to Discover</strong></p>
          <ul>
            <li>
              Post only photos, videos and captions you have the right to use, that show your own cafe, food and
              drinks truthfully. Get permission from anyone who can be recognised in them.
            </li>
            <li>
              Offers and prices in a post must be real and available. Your menu and the bill at your cafe are what
              count; don&apos;t use a post to mislead customers.
            </li>
            <li>
              Music can only be one of the tracks built into CafeOS; you can&apos;t add your own audio. A post holds up
              to 10 photos or one video of up to 90 seconds, and a cafe can publish up to 20 posts a day.
            </li>
            <li>
              You keep ownership of your posts. While a post is published, you allow us to store, resize, compress and
              show it in the CafeOS app, and to let people share a link to your cafe. When you delete a post, we stop
              showing it and delete its files.
            </li>
          </ul>

          <p><strong>Customers writing reviews</strong></p>
          <ul>
            <li>
              Reviews must be honest and about your own experience with that cafe. You can leave one review per cafe,
              and edit or delete it at any time.
            </li>
            <li>
              Don&apos;t post abuse, hate, threats, personal details about anyone, spam or ads, and don&apos;t write a
              review in return for payment, a discount or any other reward.
            </li>
            <li>Cafe owners and their staff must not review their own cafe or a competitor.</li>
          </ul>

          <p><strong>Reports and removal</strong></p>
          <ul>
            <li>
              Anyone can report a post or review. Once three different people report it, it is hidden until we have
              looked at it.
            </li>
            <li>
              We don&apos;t check posts or reviews before they appear, and each cafe or customer is responsible for
              what they post. We may remove a post or review, or stop someone from using Discover, if it breaks these
              terms or the law.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "acceptable-use",
      title: "Acceptable use",
      body: (
        <>
          <p>You agree not to:</p>
          <ul>
            <li>break any law or sell anything illegal through CafeOS;</li>
            <li>give false information, impersonate anyone, or misrepresent your business;</li>
            <li>place fake or abusive orders;</li>
            <li>post fake reviews, likes or reports, or use more than one account to do so;</li>
            <li>try to access other accounts or another cafe&apos;s data, or test, probe or break our security;</li>
            <li>overload, disrupt, copy, scrape or reverse-engineer the service, except where the law allows it;</li>
            <li>upload malware, or content you have no right to use.</li>
          </ul>
        </>
      ),
    },
    {
      id: "our-property",
      title: "Our software and brand",
      body: (
        <p>
          CafeOS, its software, designs and brand belong to us. You may use them only to use the service under these
          terms. Feedback you give us may be used to improve CafeOS without any obligation to you.
        </p>
      ),
    },
    {
      id: "third-parties",
      title: "Third-party services",
      body: (
        <p>
          Some features rely on other providers, such as Razorpay for payments and map providers for the map. Their own
          terms apply to your use of them, and we are not responsible for their services.
        </p>
      ),
    },
    {
      id: "availability",
      title: "Availability and changes to the service",
      body: (
        <p>
          We work to keep CafeOS available and reliable, but we cannot promise it will always be uninterrupted or
          error-free. We may change, add or remove features. If we remove a major feature of a paid plan, we will tell
          you in advance.
        </p>
      ),
    },
    {
      id: "termination",
      title: "Suspension and closing accounts",
      body: (
        <>
          <p>
            You can stop using CafeOS at any time. Customers can delete their account in the app or on the website
            (see <Link href="/delete-account">Delete your account</Link>). Cafe owners can cancel their plan in Settings →
            Billing and contact us to close the account.
          </p>
          <p>
            We may suspend or close an account that breaks these terms, is used for fraud, or (for cafe owners) has
            unpaid invoices. Where reasonable, we will warn you first and give you a chance to fix the problem.
          </p>
        </>
      ),
    },
    {
      id: "liability",
      title: "Disclaimers and limit of liability",
      body: (
        <>
          <p>
            CafeOS is provided &quot;as is&quot;. To the extent the law allows, we make no promises beyond those in
            these terms.
          </p>
          <p>
            To the extent the law allows, we are not liable for indirect or consequential losses, such as lost profits,
            lost sales or lost data, and our total liability for any claim is limited to the amount you paid us in the 12
            months before the claim. Nothing in these terms limits liability that cannot be limited by law.
          </p>
          <p>
            Cafe owners will compensate us for claims by others that arise from their products, their handling of their
            customers&apos; data, or their breach of these terms.
          </p>
        </>
      ),
    },
    {
      id: "law",
      title: "Governing law and disputes",
      body: (
        <p>
          These terms are governed by the laws of India. Please contact us first so we can try to resolve any dispute
          informally. If we cannot, the dispute will be decided by {courts}.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes to these terms",
      body: (
        <p>
          We may update these terms. We will change the &quot;Last updated&quot; date and, for important changes, tell
          you by email or in the app before they take effect. If you keep using CafeOS after that, the new terms apply.
        </p>
      ),
    },
    {
      id: "contact",
      title: "Contact us",
      body: <ContactDetails />,
    },
  ];

  return <LegalPage title="Terms of Service" path="/terms" sections={sections} lastUpdated={LEGAL_DISCOVER_UPDATED} />;
}
