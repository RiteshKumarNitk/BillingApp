import type { ReactNode } from "react";
import { Building2, Mail, MapPin, Phone, UserCheck } from "lucide-react";
import { getLegalDetails, PRODUCT_NAME, telHref } from "@/lib/legal/site";

// The business's contact details (lib/legal/site.ts). Empty values are left out; the contact form
// link is always there, so the block is never empty.
export default function ContactDetails({
  showGrievanceOfficer = true,
  showSalesEmail = false,
}: {
  showGrievanceOfficer?: boolean;
  showSalesEmail?: boolean;
}) {
  const d = getLegalDetails();
  const rows: { icon: typeof Mail; label: string; value: ReactNode }[] = [];

  rows.push({ icon: Building2, label: "Business", value: d.entityName ? `${d.entityName} (${PRODUCT_NAME})` : PRODUCT_NAME });
  if (d.supportEmail) rows.push({ icon: Mail, label: "Email", value: <a href={`mailto:${d.supportEmail}`}>{d.supportEmail}</a> });
  if (showSalesEmail && d.salesEmail) rows.push({ icon: Mail, label: "Sales", value: <a href={`mailto:${d.salesEmail}`}>{d.salesEmail}</a> });
  if (d.supportPhone) rows.push({ icon: Phone, label: "Phone", value: <a href={telHref(d.supportPhone)}>{d.supportPhone}</a> });
  if (d.address) rows.push({ icon: MapPin, label: "Address", value: d.address });
  if (showGrievanceOfficer && d.grievanceOfficer) {
    rows.push({
      icon: UserCheck,
      label: "Grievance Officer",
      value: d.supportEmail ? <>{d.grievanceOfficer}, reachable at <a href={`mailto:${d.supportEmail}`}>{d.supportEmail}</a></> : d.grievanceOfficer,
    });
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 not-prose">
      <dl className="space-y-3 text-sm">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex gap-3">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
            <div>
              <dt className="font-semibold text-gray-900">{label}</dt>
              <dd className="text-gray-600 [&_a]:font-medium [&_a]:text-primary-600">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-gray-600">
        You can also write to us through the <a href="/contact" className="font-medium text-primary-600">contact form</a>.
      </p>
    </div>
  );
}
