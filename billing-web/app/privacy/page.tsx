import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";
import { getLegalDetails, operatorLine, LEGAL_DISCOVER_UPDATED } from "@/lib/legal/site";

export const metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "How CafeOS collects, uses, shares and protects personal data on the CafeOS website, the cafe dashboard and the CafeOS mobile app.",
  path: "/privacy",
});

// Keep this page in step with what the code actually does. Each statement below was checked
// against the implementation on 23 Dec 2026; the source is noted where it isn't obvious:
//   location        - cafeos-app sends lat/lng only as a query on GET /api/mobile/customer/cafes
//                     (not stored); saved addresses may store coordinates (address_form_page.dart)
//   camera          - mobile_scanner decodes the table QR code on the device, nothing is uploaded
//   website visits  - WebsiteVisit stores path, referrer and page title, no IP address
//   retention       - app/api/cron/retention (visits 180 days, read notifications 90 days)
//   account delete  - lib/customerAccountDeletion.ts
//   third parties   - Vercel, Neon, Razorpay, Cloudinary, SMTP provider, Google Fonts (app),
//                     OpenStreetMap tiles (app map)
// Discover (checked 25 Dec 2026, see docs/DISCOVER.md):
//   public name     - lib/discover/format.ts reviewerName ("Ananya S."), same for owners
//   ordered here    - lib/discover/serialize.ts orderedHere (an order from that cafe through CafeOS)
//   feed            - newest first, not personalised (app/api/mobile/discover/feed)
//   hidden cafes    - kept on the phone only (cafeos-app discover_prefs.dart)
//   reports         - 3 different reporters hide a post/review (lib/discover/moderation.ts); the
//                     reporter is never shown to the person reported
//   post delete     - removes likes, saves, reports and the Cloudinary files
//   photo picking   - gallery/photo picker only, no camera (post_editor_page.dart)
//   account delete  - likes, saves, reviews and reports cascade with the CustomerAccount
export default function PrivacyPage() {
  const details = getLegalDetails();
  const operator = operatorLine(details);

  const sections: LegalSection[] = [
    {
      id: "who-we-are",
      title: "Who we are",
      body: (
        <>
          <p>
            {operator}{" "}(&quot;CafeOS&quot;, &quot;we&quot;, &quot;us&quot;) provides software for cafes and
            restaurants: a POS and billing system, kitchen display, online and QR-code ordering, and a website
            builder. We also publish the <strong>CafeOS mobile app</strong>, which lets people find cafes, watch photos
            and videos the cafes post in <strong>Discover</strong>, rate and review cafes, browse menus and place
            orders.
          </p>
          <p>This policy covers:</p>
          <ul>
            <li>this website and the cafe dashboard (for cafe owners and their staff);</li>
            <li>cafe websites and QR menus built on CafeOS (for the cafes&apos; customers);</li>
            <li>the CafeOS mobile app for Android and iOS (for customers).</li>
          </ul>
        </>
      ),
    },
    {
      id: "roles",
      title: "Our role: cafes vs. CafeOS",
      body: (
        <>
          <p>
            <strong>Customer accounts in the CafeOS app and on cafe websites:</strong>{" "}we decide how this data is
            used, so we are responsible for it (the &quot;data fiduciary&quot; under India&apos;s Digital
            Personal Data Protection Act, 2023).
          </p>
          <p>
            <strong>Data a cafe records about its own customers</strong> (bills, customer lists, loyalty points,
            orders received): the cafe decides what to collect and why. We store and process it only to provide
            our service to that cafe. For requests about those records, contact the cafe; we will help them answer
            you.
          </p>
        </>
      ),
    },
    {
      id: "data-we-collect",
      title: "Data we collect",
      body: (
        <>
          <p><strong>Cafe owners and staff</strong></p>
          <ul>
            <li>Sign-up details: name, email, phone, password, business name, business address, business type and GSTIN (if you provide one).</li>
            <li>Staff accounts you create: names, emails, roles and permissions.</li>
            <li>Business data you enter: menu, prices, stock, tables, bills, orders, expenses, discounts, customer lists and loyalty points, website content and images you upload.</li>
            <li>Discover posts: the photos and videos you upload, their captions, and the music track and menu item you choose. Posts are public in the CafeOS app.</li>
            <li>Subscription details: your plan, invoices and payment status. Card, UPI and bank details are entered on Razorpay&apos;s payment page; we never see or store them.</li>
            <li>Activity records: a log of important account actions (for example plan changes or deleted bills) to keep your account secure.</li>
          </ul>

          <p><strong>Customers of cafes (website, QR menu and CafeOS app)</strong></p>
          <ul>
            <li>Account details: name, email, password and, if you add it, phone number. Passwords are stored only as a one-way hash.</li>
            <li>Orders: items, notes, order type, table number, and the cafe you ordered from. Guest orders without an account store the name and phone number you enter.</li>
            <li>Saved addresses and favourite cafes, if you add them.</li>
            <li>In-app notifications about your orders and loyalty points.</li>
            <li>
              Discover activity: the posts you like and save, your ratings and reviews of cafes, and any reports you
              make about a post or review (the reason and any details you add). Cafes you hide in Discover are
              remembered on your phone only.
            </li>
          </ul>

          <p><strong>Collected automatically</strong></p>
          <ul>
            <li>
              Cafe website page views: the page, the referring page and the page title, so cafes can see
              their traffic. We do not store your IP address with these.
            </li>
            <li>
              Technical logs: our hosting provider records requests (including IP address and device/browser type)
              to run the service securely. These logs are kept only for a short time.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "app-permissions",
      title: "Mobile app permissions",
      body: (
        <>
          <ul>
            <li>
              <strong>Location (optional):</strong>{" "}if you allow it, the app sends your current location with the
              request for the cafe list, so cafes can be sorted by distance. We do not save it or link it to your
              account. If you choose &quot;use current location&quot; when saving an address, those coordinates
              are saved with that address until you delete it.
            </li>
            <li>
              <strong>Camera (optional):</strong>{" "}used only to scan a table&apos;s QR code for dine-in ordering.
              The code is read on your phone; no photo or video leaves your device.
            </li>
            <li>
              <strong>Photos and videos (cafe owners only):</strong>{" "}when you add photos or a video to a Discover
              post, the app opens your phone&apos;s photo picker. Only the files you choose are uploaded, and only
              when you publish the post.
            </li>
          </ul>
          <p>
            You can turn these permissions off at any time in your phone&apos;s settings; the rest of the app keeps
            working. The app stores your sign-in token in your phone&apos;s secure storage, and your cart, recent
            searches and theme choice on the device only.
          </p>
        </>
      ),
    },
    {
      id: "discover",
      title: "Discover: what others can see",
      body: (
        <>
          <p>
            Discover is the part of the CafeOS app where cafes post photos and short videos, and customers like,
            save, rate and review cafes.
          </p>
          <ul>
            <li>
              <strong>Cafe posts</strong>{" "}are public: anyone using the app can see them, signed in or not, and can
              share a link to the cafe.
            </li>
            <li>
              <strong>Your reviews</strong>{" "}are public. Next to your rating and comment we show your first name and
              the initial of your last name (for example &quot;Ananya S.&quot;), the date, whether you edited it, and
              an &quot;Ordered here&quot; label if you have ordered from that cafe through CafeOS. The cafe sees the
              same. We never show your email address or phone number.
            </li>
            <li>
              <strong>Likes and saves:</strong>{" "}cafes and other users see only how many likes a post has, not who
              liked it. Your saved posts are visible only to you.
            </li>
            <li>
              <strong>Reports:</strong>{" "}we never show who made a report. A post or review reported by three
              different people is hidden from everyone until we have looked at it.
            </li>
            <li>
              <strong>The feed</strong>{" "}shows the newest posts first. It is the same for everyone (apart from cafes
              you choose to hide); we don&apos;t build a profile of you from what you watch, like or save.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "how-we-use",
      title: "How we use your data",
      body: (
        <ul>
          <li>To provide the service: run cafe dashboards, websites and menus, place orders and send them to the cafe, show order status, keep loyalty points, and produce bills and GST invoices.</li>
          <li>To run Discover: show cafe posts, count likes, saves and shares, show ratings and reviews, and act on reports.</li>
          <li>To manage accounts and subscriptions, including billing reminders and receipts.</li>
          <li>To send service emails you need, such as password reset codes and billing notices. We do not send marketing emails without your consent.</li>
          <li>To keep CafeOS secure: preventing fraud and abuse, limiting repeated sign-in attempts, and investigating problems.</li>
          <li>To meet legal duties, such as tax and accounting record keeping.</li>
        </ul>
      ),
    },
    {
      id: "sharing",
      title: "Who we share data with",
      body: (
        <>
          <p>We do not sell personal data, and we do not use it for third-party advertising. We share it only as follows:</p>
          <ul>
            <li><strong>The cafe you order from</strong> receives your order and the name and contact details on it, so it can prepare and hand over your order.</li>
            <li><strong>Everyone using the app</strong> sees your Discover reviews, as described under &quot;Discover: what others can see&quot;.</li>
            <li><strong>Service providers</strong> that run parts of CafeOS for us, under contract:
              <ul className="mt-2">
                <li>Vercel: hosting of the website, dashboard and app API;</li>
                <li>Neon: our database (stored in Singapore);</li>
                <li>Razorpay: subscription payments for cafe owners;</li>
                <li>Cloudinary: images and videos uploaded by cafes (logos, menu photos, Discover posts);</li>
                <li>our email delivery provider: service emails.</li>
              </ul>
            </li>
            <li>
              <strong>When the app loads content</strong>, your device connects directly to Google Fonts (to download
              fonts) and, on the map screen, to OpenStreetMap&apos;s tile servers. These services receive your IP
              address and the request, as with any website.
            </li>
            <li><strong>Authorities</strong>, when Indian law requires it.</li>
            <li><strong>A buyer or successor</strong> if CafeOS is sold or merged, under this same policy.</li>
          </ul>
        </>
      ),
    },
    {
      id: "storage-security",
      title: "Where your data is stored and how we protect it",
      body: (
        <>
          <p>
            Our database is hosted in Singapore, and some providers above may process data in other countries.
            We use providers that protect data under contract, and we transfer it only as Indian law permits.
          </p>
          <ul>
            <li>All connections use HTTPS encryption, and our database provider encrypts stored data.</li>
            <li>Passwords are stored as bcrypt hashes; sign-in sessions can be revoked, and changing your password signs out your other devices.</li>
            <li>Each cafe&apos;s data is kept separate; staff see only what their role permits.</li>
            <li>Access by our team is limited to what is needed to run and support the service.</li>
          </ul>
          <p>No system is perfectly secure. If a breach affects your data, we will notify you and the authorities as the law requires.</p>
        </>
      ),
    },
    {
      id: "retention",
      title: "How long we keep data",
      body: (
        <ul>
          <li>Customer accounts, saved addresses and favourites: until you delete your account.</li>
          <li>In-app notifications: deleted 90 days after you read them, or when you delete your account.</li>
          <li>Discover likes, saves and reviews: until you remove them (you can unlike, unsave or delete your review at any time) or delete your account.</li>
          <li>Discover posts: until the cafe deletes them or its account is closed. Deleting a post also deletes its photos or video from our image host, and its likes, saves and reports.</li>
          <li>Reports: kept with the post or review they are about, and deleted with it.</li>
          <li>Cafe website page-view records: 180 days.</li>
          <li>Password reset codes: they expire after 1 hour.</li>
          <li>Cafe business records (bills, invoices, orders): for as long as the cafe&apos;s account is active, then as long as Indian tax and accounting law requires.</li>
          <li>Messages sent through our contact form: as long as needed to answer and follow up.</li>
          <li>Backups: overwritten on a rolling basis within a limited period.</li>
        </ul>
      ),
    },
    {
      id: "your-rights",
      title: "Your rights and choices",
      body: (
        <>
          <p>You can ask us to:</p>
          <ul>
            <li>give you a summary of the personal data we hold about you;</li>
            <li>correct or update it (you can change your name, phone and password yourself in your profile, and edit or delete your Discover reviews on the cafe&apos;s profile in the app);</li>
            <li>delete it;</li>
            <li>withdraw a consent you gave (this doesn&apos;t affect anything done before);</li>
            <li>nominate someone to act for you if you die or become unable to.</li>
          </ul>
          <p>
            <strong>Deleting your account:</strong> you can delete your customer account yourself in the app
            (Settings → Delete account) or on the website (My Profile → Delete account). See{" "}
            <Link href="/delete-account">Delete your account</Link> for what is deleted and what is kept.
            Cafe owners can ask us to close their account and delete or export their data by contacting us.
          </p>
          <p>We reply within 30 days. We may first need to confirm it is really you.</p>
        </>
      ),
    },
    {
      id: "children",
      title: "Children",
      body: (
        <p>
          CafeOS is not meant for anyone under 18, and we do not knowingly collect their personal data. If you
          think a child has created an account, contact us and we will delete it.
        </p>
      ),
    },
    {
      id: "cookies",
      title: "Cookies",
      body: (
        <p>
          The website uses only the cookies needed for signing in and security. We use no advertising or
          tracking cookies. See our <Link href="/cookie-policy">Cookie Policy</Link>.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: (
        <p>
          We will update this page when our practices change and change the &quot;Last updated&quot; date above.
          If a change materially affects how we use your data, we will tell you by email or in the app before it
          takes effect.
        </p>
      ),
    },
    {
      id: "contact",
      title: "Contact and grievances",
      body: (
        <>
          <p>
            For questions, requests about your data, or complaints, contact us below. Our Grievance Officer will
            acknowledge your complaint and try to resolve it within 30 days. If you are not satisfied, you may complain
            to the Data Protection Board of India.
          </p>
          <ContactDetails />
        </>
      ),
    },
  ];

  return (
    <LegalPage
      title="Privacy Policy"
      path="/privacy"
      intro={
        <p>
          This policy explains what personal data CafeOS collects, why, who we share it with, and the choices you
          have. It applies to the CafeOS website, the cafe dashboard, cafe websites and QR menus built on CafeOS,
          and the CafeOS mobile app, including Discover.
        </p>
      }
      sections={sections}
      lastUpdated={LEGAL_DISCOVER_UPDATED}
    />
  );
}
