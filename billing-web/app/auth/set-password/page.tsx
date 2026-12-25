import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { ButtonLink } from '@/components/ui/Button';
import { checkPasswordLink } from '@/lib/actions/onboarding';
import { SetPasswordForm } from './SetPasswordForm';

// "Choose your password" page for the links in lib/auth/passwordLink.ts (new owners added by
// the superadmin, invited staff, password resets). docs/ONBOARDING.md, "Password links".
export const metadata: Metadata = { title: 'Set your password', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const PROBLEM: Record<'invalid' | 'expired' | 'used', { title: string; body: string }> = {
  invalid: { title: "This link doesn't work", body: 'It may have been copied only partly. Ask whoever sent it for a new link, or use "Forgot password?" on the sign-in page.' },
  expired: { title: 'This link has expired', body: 'Ask whoever sent it for a new link, or use "Forgot password?" on the sign-in page.' },
  used: { title: 'This link was already used', body: 'A password has been set with it. Sign in with that password, or ask for a new link.' },
};

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token: raw } = await searchParams;
  const token = typeof raw === 'string' ? raw : '';
  const check = token ? await checkPasswordLink(token) : ({ ok: false, reason: 'invalid' } as const);

  if (!check.ok) {
    const p = PROBLEM[check.reason];
    return (
      <AuthShell title={p.title}>
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{p.body}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/auth/login">Go to sign in</ButtonLink>
          <ButtonLink href="/auth/forgot-password" variant="outline">Forgot password?</ButtonLink>
        </div>
      </AuthShell>
    );
  }

  const first = check.name?.trim().split(/\s+/)[0];
  return (
    <AuthShell
      title={check.purpose === 'invite' ? `Welcome${first ? `, ${first}` : ''}` : 'Choose a new password'}
      subtitle={<>For <strong>{check.email}</strong> at {check.tenantName}. <Link href="/auth/login" className="font-semibold text-primary-700 hover:text-primary-800">Sign in instead</Link></>}
    >
      <SetPasswordForm token={token} email={check.email} invite={check.purpose === 'invite'} />
    </AuthShell>
  );
}
