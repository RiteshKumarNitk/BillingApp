import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, CheckCircle2, ClipboardCheck, MessageCircle, Phone, XCircle } from 'lucide-react';
import prisma from '@/lib/prisma';
import { Badge } from '@/components/ui/Badge';
import { checkGstin, normalizeIndianMobile, phoneVariants, PLATFORM_TENANT_NAME, whatsappNumber } from '@/lib/onboarding/rules';
import ApplicationDecision from './ApplicationDecision';

// Superadmin review of a self-serve cafe signup (status PENDING, or REJECTED to reconsider).
// Shows what was submitted, checks the GSTIN format, flags possible duplicates, and offers
// Approve / Reject (lib/actions/onboarding.ts). docs/ONBOARDING.md, "Reviewing an application".
export default async function ApplicationReview({ tenant }: {
  tenant: { id: string; name: string; status: string; email: string | null; phone: string | null; gstin: string | null; address: string | null; contactPerson: string | null; createdAt: Date };
}) {
  const phone = normalizeIndianMobile(tenant.phone);
  const [owner, duplicates, rejections] = await Promise.all([
    prisma.user.findFirst({ where: { tenantId: tenant.id, role: 'ADMIN' }, orderBy: { createdAt: 'asc' }, select: { name: true, email: true, phone: true } }),
    prisma.tenant.findMany({
      where: {
        id: { not: tenant.id },
        name: { not: PLATFORM_TENANT_NAME },
        OR: [
          { name: { equals: tenant.name.trim(), mode: 'insensitive' } },
          ...(tenant.phone ? [{ phone: { in: phoneVariants(tenant.phone) } }] : []),
          ...(tenant.gstin ? [{ gstin: { equals: tenant.gstin, mode: 'insensitive' as const } }] : []),
          ...(tenant.email ? [{ email: { equals: tenant.email, mode: 'insensitive' as const } }] : []),
        ],
      },
      select: { id: true, name: true, status: true, phone: true, gstin: true, email: true },
      take: 5,
    }),
    prisma.auditLog.findMany({ where: { tenantId: tenant.id, action: 'TENANT_REJECTED' }, orderBy: { createdAt: 'desc' }, take: 3, select: { details: true, createdAt: true } }),
  ]);
  const gst = checkGstin(tenant.gstin);
  const wa = whatsappNumber(owner?.phone || tenant.phone);
  const ownerName = owner?.name || tenant.contactPerson || 'there';

  const why = (d: (typeof duplicates)[number]) => {
    const r: string[] = [];
    if (d.name.trim().toLowerCase() === tenant.name.trim().toLowerCase()) r.push('same name');
    if (d.phone && (d.phone === tenant.phone || (phone && normalizeIndianMobile(d.phone) === phone))) r.push('same phone');
    if (d.gstin && tenant.gstin && d.gstin.toUpperCase() === tenant.gstin.toUpperCase()) r.push('same GSTIN');
    if (d.email && tenant.email && d.email.toLowerCase() === tenant.email.toLowerCase()) r.push('same email');
    return r.join(', ');
  };

  return (
    <section aria-labelledby="application-title" className="mb-6 overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50 px-6 py-4">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-5 w-5 text-amber-700" aria-hidden />
          <div>
            <h2 id="application-title" className="text-base font-semibold text-gray-900">
              {tenant.status === 'REJECTED' ? 'Rejected application' : 'New cafe application'}
            </h2>
            <p className="text-sm text-gray-600">Signed up {formatDistanceToNow(tenant.createdAt, { addSuffix: true })}. Nothing is charged on approval: the free trial or free plan starts.</p>
          </div>
        </div>
        <Badge tone={tenant.status === 'REJECTED' ? 'danger' : 'warning'} dot>{tenant.status === 'REJECTED' ? 'Rejected' : 'Waiting for approval'}</Badge>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Item label="Cafe name" value={tenant.name} />
            <Item label="Owner" value={ownerName} />
            <Item label="Owner email" value={owner?.email || tenant.email} />
            <Item label="Mobile" value={tenant.phone} extra={tenant.phone && !phone ? <span className="text-xs text-amber-700">Not a valid Indian mobile</span> : null} />
            <Item label="Address" value={tenant.address} wide />
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">GSTIN</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-900">
                {tenant.gstin ? <span className="font-mono">{tenant.gstin}</span> : <span className="text-gray-400">Not given</span>}
                {gst.status === 'valid' && <Badge tone="success"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Format and check digit OK · state {gst.stateCode}</Badge>}
                {gst.status === 'invalid' && <Badge tone="danger"><XCircle className="h-3.5 w-3.5" aria-hidden /> {gst.message}</Badge>}
                {gst.status === 'missing' && <span className="text-xs text-gray-500">Optional; bills print without it.</span>}
              </dd>
              {gst.status === 'valid' && <p className="mt-1 text-xs text-gray-500">This only checks the format. Confirm the business name on the GST portal before approving.</p>}
            </div>
          </dl>

          {duplicates.length > 0 && (
            <div role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="h-4 w-4" aria-hidden /> Possibly already on CafeOS</p>
              <ul className="mt-2 space-y-1 text-sm text-amber-900">
                {duplicates.map((d) => (
                  <li key={d.id}><a href={`/tenants/${d.id}`} className="font-medium underline">{d.name}</a> ({d.status.toLowerCase()}): {why(d)}</li>
                ))}
              </ul>
            </div>
          )}

          {rejections.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
              <p className="font-semibold text-gray-900">Earlier rejection</p>
              {rejections.map((r, i) => (
                <p key={i} className="mt-1 text-gray-700">{r.details} <span className="text-xs text-gray-500">({formatDistanceToNow(r.createdAt, { addSuffix: true })})</span></p>
              ))}
            </div>
          )}

          {(tenant.phone || owner?.phone) && (
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${phone || tenant.phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"><Phone className="h-4 w-4" aria-hidden /> Call {ownerName}</a>
              {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"><MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp</a>}
            </div>
          )}
        </div>

        <ApplicationDecision
          tenantId={tenant.id}
          tenantName={tenant.name}
          status={tenant.status}
          ownerName={ownerName}
          ownerPhone={owner?.phone || tenant.phone}
          blockers={gst.status === 'invalid' ? ['The GSTIN looks wrong. Ask the owner, or approve and fix it in Edit.'] : []}
        />
      </div>
    </section>
  );
}

function Item({ label, value, wide, extra }: { label: string; value: string | null | undefined; wide?: boolean; extra?: React.ReactNode }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900">{value || <span className="text-gray-400">Not given</span>} {extra}</dd>
    </div>
  );
}
