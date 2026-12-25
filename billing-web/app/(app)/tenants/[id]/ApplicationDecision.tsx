'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { approveTenant, rejectTenant, type ApproveResult } from '@/lib/actions/onboarding';
import { whatsappNumber } from '@/lib/onboarding/rules';

const REASONS = [
  "We couldn't reach you on the mobile number you gave. Please reply with a number we can call.",
  'The GSTIN does not match the cafe name. Please send the correct GSTIN.',
  'This cafe is already registered on CafeOS. Please sign in with the existing account.',
  'CafeOS is for cafes only, and this business is not a cafe.',
];

export default function ApplicationDecision({ tenantId, tenantName, status, ownerName, ownerPhone, blockers }: {
  tenantId: string; tenantName: string; status: string; ownerName: string; ownerPhone: string | null; blockers: string[];
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [approved, setApproved] = useState<ApproveResult | null>(null);

  const approve = async () => {
    if (!(await confirm({
      title: `Approve ${tenantName}?`,
      message: 'The cafe goes live: the owner can sign in, its free trial or free plan starts, and it can appear in the customer app once its website is published. Nothing is charged.',
      confirmLabel: 'Approve',
    }))) return;
    setBusy('approve');
    const res = await approveTenant(tenantId);
    setBusy(null);
    if (!res.ok) return addToast('error', res.error);
    setApproved(res.data);
    addToast('success', `${tenantName} is approved.`);
    router.refresh();
  };

  const reject = async () => {
    if (reason.trim().length < 10) return addToast('error', 'Write a reason of at least 10 characters; the owner receives it.');
    if (!(await confirm({ title: `Reject ${tenantName}?`, message: 'The owner sees this reason when they try to sign in (and by email once email is set up). You can still approve the cafe later.', confirmLabel: 'Reject', tone: 'danger' }))) return;
    setBusy('reject');
    const res = await rejectTenant(tenantId, reason);
    setBusy(null);
    if (!res.ok) return addToast('error', res.error);
    addToast('success', res.data.emailSent ? 'Rejected. The owner was emailed the reason.' : 'Rejected. The owner sees the reason when they sign in.');
    setRejecting(false);
    router.refresh();
  };

  if (approved) {
    const wa = whatsappNumber(ownerPhone);
    const text = `Hi ${ownerName}, ${tenantName} is approved on CafeOS. ${approved.planLine} Sign in here with the email and password you registered with: ${approved.loginUrl}`;
    return (
      <div role="status" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" aria-hidden /> Approved</p>
        <p>{approved.planLine}</p>
        <p>{approved.emailSent ? `We emailed ${approved.ownerEmail}.` : 'Email isn\'t set up, so let the owner know yourself:'}</p>
        <a href={`https://wa.me/${wa ?? ''}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 font-medium text-white hover:bg-emerald-700">
          <MessageCircle className="h-4 w-4" aria-hidden /> Tell them on WhatsApp
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <p className="text-sm font-semibold text-gray-900">Decision</p>
      {blockers.map((b) => <p key={b} className="text-sm text-amber-800">{b}</p>)}
      <Button onClick={approve} loading={busy === 'approve'} disabled={busy !== null} className="w-full">Approve cafe</Button>
      {status === 'PENDING' && !rejecting && (
        <Button variant="dangerSoft" onClick={() => setRejecting(true)} disabled={busy !== null} className="w-full">Reject…</Button>
      )}
      {status === 'PENDING' && rejecting && (
        <div className="space-y-2">
          <label htmlFor="reject-reason" className="block text-sm font-medium text-gray-800">Reason (the owner sees this)</label>
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full border border-gray-300 bg-white px-2.5 py-1 text-left text-xs text-gray-700 hover:border-gray-400">{r.split('.')[0]}</button>
            ))}
          </div>
          <textarea id="reject-reason" rows={4} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" placeholder="Explain what the owner should do" />
          <div className="flex gap-2">
            <Button variant="danger" onClick={reject} loading={busy === 'reject'} disabled={busy !== null} className="flex-1">Reject cafe</Button>
            <Button variant="ghost" onClick={() => setRejecting(false)} disabled={busy !== null}>Cancel</Button>
          </div>
        </div>
      )}
      {status === 'REJECTED' && <p className="text-xs text-gray-500">Approving now makes the cafe live, as with a new application.</p>}
    </div>
  );
}
