"use client";

import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthShell, authInput } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';

const REMEMBERED_EMAIL_KEY = 'billingapp_remembered_email';
const REMEMBER_ME_KEY = 'billingapp_remember_me';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [notice, setNotice] = useState('');

  // Load remembered email on mount
  useEffect(() => {
    // Arriving from a set-password link (app/auth/set-password): say so and fill in the email.
    const params = new URLSearchParams(window.location.search);
    if (params.get('set') === '1') {
      setNotice('Your password is saved. Sign in with it now.');
      const linked = params.get('email');
      if (linked) {
        setEmail(linked);
        return;
      }
    }
    const shouldRemember = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
    if (shouldRemember) {
      const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
        setRememberMe(true);
      }
    }
  }, []);

  const handleRememberMe = (checked: boolean) => {
    setRememberMe(checked);
    if (checked) {
      localStorage.setItem(REMEMBER_ME_KEY, 'true');
      if (email) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      }
    } else {
      localStorage.removeItem(REMEMBER_ME_KEY);
      localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (rememberMe) {
      localStorage.setItem(REMEMBERED_EMAIL_KEY, value);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await signIn('credentials', {
        redirect: false,
        email,
        password,
      });

      if (res?.error) {
        // NextAuth maps a plain `return null` from authorize() to the generic "CredentialsSignin"
        // code; anything else is the actual message we threw (e.g. no active subscription).
        setError(res.error === 'CredentialsSignin' ? 'Invalid email or password. Please try again.' : res.error);
        setLoading(false);
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch {
      setError('An error occurred during sign in. Please try again.');
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your CafeOS workspace.">
      <form className="space-y-5" onSubmit={handleSubmit} noValidate={false}>
        {notice && !error && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 animate-slide-up">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-800" htmlFor="email">Email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => handleEmailChange(e.target.value)} placeholder="you@yourcafe.com" className={authInput} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-800" htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className={`${authInput} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={rememberMe} onChange={(e) => handleRememberMe(e.target.checked)} className="h-4 w-4 rounded border-gray-300 accent-primary-600" />
            Remember my email
          </label>
          <Link href="/auth/forgot-password" className="text-sm font-medium text-primary-700 hover:text-primary-800">Forgot password?</Link>
        </div>

        <Button type="submit" size="lg" loading={loading} className="w-full">
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-gray-500">
        New to CafeOS?{' '}
        <Link href="/auth/register" className="font-semibold text-primary-700 hover:text-primary-800">Register your cafe</Link>
      </p>
      <p className="mt-3 text-center text-sm">
        <Link href="/customer/auth/login" className="text-gray-500 hover:text-gray-800">Ordering as a customer? Sign in here</Link>
      </p>
    </AuthShell>
  );
}
