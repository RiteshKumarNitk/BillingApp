'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthShell, authInput } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { requestPasswordReset } from '@/lib/actions/onboarding';
import { LEGAL_DETAILS } from '@/lib/legal/site';

// Staff "Forgot password?" (docs/ONBOARDING.md). Always gives the same answer whether or not the
// email has an account. Until SMTP is set up it says so and points to the cafe owner / support.
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'no-email'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setState('sending');
    const res = await requestPasswordReset(email).catch(() => ({ ok: false as const, error: 'Something went wrong. Please try again.' }));
    if (!res.ok) {
      setError(res.error);
      setState('idle');
      return;
    }
    setState(res.data.emailConfigured ? 'sent' : 'no-email');
  };

  const support = LEGAL_DETAILS.supportEmail;
  return (
    <AuthShell title="Forgot your password?" subtitle={<>Remembered it? <Link href="/auth/login" className="font-semibold text-primary-700 hover:text-primary-800">Sign in</Link></>}>
      {state === 'sent' ? (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>If <strong>{email.trim()}</strong> has a CafeOS staff account, we&apos;ve emailed it a link to choose a new password. It works for 24 hours. Check your spam folder too.</p>
        </div>
      ) : state === 'no-email' ? (
        <div role="status" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          <p>We can&apos;t send emails yet. To get a new password:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Staff:</strong> ask your cafe owner. They can make you a password link from Team.</li>
            <li><strong>Cafe owners:</strong> write to {support ? <a className="font-semibold underline" href={`mailto:${support}?subject=CafeOS%20password%20help`}>{support}</a> : 'CafeOS support'} from your account email.</li>
          </ul>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{error}
            </div>
          )}
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-gray-800">Email you sign in with</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourcafe.com" className={authInput} />
          </div>
          <Button type="submit" size="lg" loading={state === 'sending'} className="w-full">Send me a link</Button>
          <p className="text-center text-xs text-gray-500">Ordering as a customer? Reset your password in the CafeOS app.</p>
        </form>
      )}
    </AuthShell>
  );
}
