import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import ContactDetails from "@/components/legal/ContactDetails";
import { buildMetadata } from "@/lib/marketing/seo";

export const metadata = buildMetadata({
  title: "Shipping & Delivery Policy",
  description:
    "CafeOS is software delivered online: how and when a subscription is activated, and how cafe orders placed through CafeOS are handed over.",
  path: "/shipping-policy",
});

// Delivery orders aren't offered yet: OrderRequest.orderType supports DELIVERY in the schema, but
// checkout doesn't offer it (see the CustomerAddress comment in prisma/schema.prisma). Update
// section 3 when it ships.
export default function ShippingPolicyPage() {
  const sections: LegalSection[] = [
    {
      id: "no-physical-goods",
      title: "CafeOS subscriptions are delivered online",
      body: (
        <>
          <p>
            CafeOS is software used through a web browser and the CafeOS mobile app. We do not ship any physical
            goods, so there are no shipping charges.
          </p>
          <ul>
            <li>A paid plan is activated automatically as soon as Razorpay confirms your payment, usually within a few minutes.</li>
            <li>You can then use every feature of the plan straight away by signing in at this website.</li>
            <li>Your payment history and invoices are in your dashboard under Settings → Billing.</li>
          </ul>
          <p>
            If your payment went through but your plan is not active within 24 hours, contact us with the payment
            details and we will activate it or refund you.
          </p>
        </>
      ),
    },
    {
      id: "cafe-orders",
      title: "Orders placed with cafes",
      body: (
        <ul>
          <li>Orders placed through a cafe website, QR menu or the CafeOS app are prepared and handed over by the cafe itself.</li>
          <li><strong>Dine-in:</strong> the cafe serves your order at your table.</li>
          <li><strong>Takeaway:</strong> collect your order from the cafe counter. The app shows the order status so you know when it is ready.</li>
          <li>Preparation times are set by each cafe and may vary with how busy it is.</li>
        </ul>
      ),
    },
    {
      id: "delivery",
      title: "Home delivery",
      body: (
        <p>
          Home delivery is not offered through CafeOS at present. If a cafe arranges its own delivery, the cafe is
          responsible for it, including timing and any delivery charge.
        </p>
      ),
    },
    {
      id: "contact",
      title: "Contact us",
      body: <ContactDetails showGrievanceOfficer={false} />,
    },
  ];

  return <LegalPage title="Shipping & Delivery Policy" path="/shipping-policy" sections={sections} />;
}
