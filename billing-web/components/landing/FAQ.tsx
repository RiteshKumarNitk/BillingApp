import { ChevronDown } from "lucide-react";
import Section from "@/components/marketing/Section";
import { LEGAL_DETAILS } from "@/lib/legal/site";

// Answers describe what the product does today. Two earlier answers promised more than the code
// does ("regular backups", a "Served" kitchen column) and were corrected in the redesign.
const faqs = [
  {
    question: "Is there a free trial?",
    answer:
      "Yes. Every new cafe gets a 90-day free trial once our team activates the account, with no credit card required. You can use billing, orders, the kitchen queue and your website before paying anything.",
  },
  {
    question: "How does QR table ordering work?",
    answer:
      "Each table gets its own QR code linked to your live menu. A customer scans it, browses and orders from their phone's browser, no app needed. The order appears on your Orders screen to accept, then goes to the kitchen queue.",
  },
  {
    question: "Can I set up combos, sizes and add-ons?",
    answer:
      "Yes. An item can have a fixed price, sizes (like Small, Medium and Large), or be a combo built from other items, and you can add extras like \"Extra shot\" with their own price.",
  },
  {
    question: "Do counter, online and table orders all show up in one place?",
    answer:
      "Yes. The kitchen queue shows POS tickets and accepted online orders together, in New, Preparing and Ready columns, and plays a chime when a new ticket arrives.",
  },
  {
    question: "Does CafeOS handle GST?",
    answer:
      "Yes. You set the GST rate on each item, inclusive or exclusive, and bills and invoices show the tax breakdown with your GSTIN. Reports include GST totals for the week, month and year.",
  },
  {
    question: "Who can see my sales and profit?",
    answer:
      "You decide. Access is role-based: a cashier can be allowed to bill and nothing else, while profit, reports and team settings stay with the people you choose. All traffic to CafeOS is encrypted (HTTPS).",
  },
  {
    question: "Do I need special hardware?",
    answer:
      "No. CafeOS runs in a web browser on a laptop, tablet or phone. You can print bills on any printer your device can print to.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes. There are no long-term contracts. If you cancel a paid plan, you keep access until the end of the period you've paid for.",
  },
  {
    question: "How do I get help?",
    answer: `Email ${LEGAL_DETAILS.supportEmail ?? "our support team"}${LEGAL_DETAILS.supportPhone ? ` or call ${LEGAL_DETAILS.supportPhone}` : ""}. Our team is based in Jaipur.`,
  },
];

export default function FAQ() {
  return (
    <Section
      id="faq"
      className="bg-white py-20 sm:py-24"
      containerClassName="mx-auto max-w-3xl px-5 sm:px-6"
      eyebrow="FAQ"
      title="Questions cafe owners ask"
    >
      <div className="mt-12 divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white">
        {faqs.map((faq) => (
          <details key={faq.question} className="group px-5 sm:px-6 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-base font-semibold text-gray-900">
              {faq.question}
              <ChevronDown className="h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="-mt-1 pb-5 text-[15px] leading-relaxed text-gray-600">{faq.answer}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
