'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { ShareLinkPanel } from '@/components/onboarding/ShareLinkPanel';
import { createPasswordLinkForUser, type IssuedLink } from '@/lib/actions/onboarding';

// Superadmin: a set-password link for a cafe owner who forgot their password (docs/ONBOARDING.md).
export default function OwnerAccessCard({ ownerId, ownerName, ownerEmail, tenantName }: { ownerId: string; ownerName: string | null; ownerEmail: string; tenantName: string }) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<IssuedLink | null>(null);

  const make = async () => {
    if (!(await confirm({ title: 'Make a password link for the owner?', message: `${ownerName || ownerEmail} can choose a new password with it for 24 hours. Their current password keeps working until they use the link.`, confirmLabel: 'Make link' }))) return;
    setBusy(true);
    const res = await createPasswordLinkForUser(ownerId);
    setBusy(false);
    if (!res.ok) return addToast('error', res.error);
    setLink(res.data);
  };

  if (link) {
    return (
      <div className="mb-6">
        <ShareLinkPanel title={`Password link for ${link.name || link.email}`} url={link.url} expiresAt={link.expiresAt} emailSent={link.emailSent} emailConfigured={link.emailConfigured} recipientName={link.name} recipientEmail={link.email} recipientPhone={link.phone} message={`Hi ${link.name || ''}, choose a new password for ${tenantName} on CafeOS here (works once, for 24 hours): `} />
      </div>
    );
  }
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-5 py-4">
      <p className="text-sm text-gray-700"><span className="font-medium text-gray-900">Owner sign-in:</span> {ownerName ? `${ownerName}, ` : ''}{ownerEmail}</p>
      <Button variant="outline" size="sm" onClick={make} loading={busy} icon={<KeyRound className="h-4 w-4" />}>Password link</Button>
    </div>
  );
}
