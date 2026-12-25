'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { authInput } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { setPasswordWithLink } from '@/lib/actions/onboarding';
import { LINK_PASSWORD_MIN } from '@/lib/onboarding/rules';

export function SetPasswordForm({ token, email, invite }: { token: string; email: string; invite: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < LINK_PASSWORD_MIN) return setError(`Use at least ${LINK_PASSWORD_MIN} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");
    setSaving(true);
    const res = await setPasswordWithLink(token, password).catch(() => ({ ok: false as const, error: 'Something went wrong. Please try again.' }));
    if (!res.ok) {
      setError(res.error);
      setSaving(false);
      return;
    }
    router.push(`/auth/login?set=1&email=${encodeURIComponent(email)}`);
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{error}
        </div>
      )}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div>
        <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-gray-800">{invite ? 'Choose a password' : 'New password'}</label>
        <div className="relative">
          <input id="new-password" type={show ? 'text' : 'password'} required minLength={LINK_PASSWORD_MIN} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${LINK_PASSWORD_MIN} characters`} className={`${authInput} pr-11`} />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div>
        <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium text-gray-800">Type it again</label>
        <input id="confirm-password" type={show ? 'text' : 'password'} required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={authInput} />
      </div>
      <Button type="submit" size="lg" loading={saving} className="w-full">{saving ? 'Saving…' : invite ? 'Save and go to sign in' : 'Save new password'}</Button>
      <p className="text-center text-xs text-gray-500">Saving signs this account out on every other device.</p>
    </form>
  );
}
