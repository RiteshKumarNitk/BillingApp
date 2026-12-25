import Link from 'next/link';
import { Clock } from 'lucide-react';
import { LEGAL_DETAILS } from '@/lib/legal/site';

// Owner-only bar while a free trial has 7 days or less left (docs/ONBOARDING.md, "Trial ending").
// No payment is taken here: it points to the plans page and to CafeOS support.
export function TrialBanner({ daysLeft, endsAt, planName }: { daysLeft: number; endsAt: Date; planName: string }) {
  const date = endsAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
  const left = daysLeft <= 1 ? 'ends tomorrow' : `ends in ${daysLeft} days`;
  return (
    <div role="status" data-testid="trial-banner" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 sm:px-6 lg:px-8">
      <Clock className="h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">Your free trial of the {planName} plan {left} ({date}). Choose a plan to keep billing after that.</p>
      <div className="flex items-center gap-3">
        <Link href="/settings/billing" className="font-semibold underline underline-offset-2 hover:text-amber-950">See plans</Link>
        {LEGAL_DETAILS.supportEmail && <a href={`mailto:${LEGAL_DETAILS.supportEmail}?subject=CafeOS%20plan`} className="hover:underline">Talk to us</a>}
      </div>
    </div>
  );
}
