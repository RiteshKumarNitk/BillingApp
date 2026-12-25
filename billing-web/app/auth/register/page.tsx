'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Clock, Eye, EyeOff, Mail } from 'lucide-react';
import { AuthShell, authInput } from '@/components/auth/AuthShell';
import { Button, ButtonLink } from '@/components/ui/Button';
import { checkGstin, normalizeIndianMobile } from '@/lib/onboarding/rules';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    tenantName: '',
    phone: '',
    address: '',
    gstin: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ email: string; cafe: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const gstinCheck = checkGstin(formData.gstin);
  const phoneOk = !formData.phone || normalizeIndianMobile(formData.phone) !== null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!normalizeIndianMobile(formData.phone)) {
      setError('Enter a 10-digit Indian mobile number.');
      return;
    }
    if (gstinCheck.status === 'invalid') {
      setError(`GSTIN: ${gstinCheck.message}`);
      return;
    }
    setLoading(true);

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setSuccess({ email: formData.email.trim().toLowerCase(), cafe: formData.tenantName.trim() });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'An error occurred during registration');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthShell title="Thanks, your cafe is registered" subtitle="One last step: our team checks every new cafe before it goes live.">
        <div role="status" className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <p><strong>{success.cafe}</strong> is waiting for approval.</p>
          </div>
          <ol className="space-y-3 text-sm text-gray-700">
            <li className="flex gap-3"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" aria-hidden /><span>We usually approve new cafes within one working day. We may call you on the mobile number you gave.</span></li>
            <li className="flex gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" aria-hidden /><span>Once approved, sign in with <strong>{success.email}</strong> and the password you just chose. Your free trial starts then; no card needed.</span></li>
          </ol>
          <ButtonLink href="/auth/login" size="lg" className="w-full">Go to sign in</ButtonLink>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Register your cafe" subtitle={<>Already have an account? <Link href="/auth/login" className="font-semibold text-primary-700 hover:text-primary-800">Sign in</Link></>}>
      <form onSubmit={handleSubmit} className="space-y-8">
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{error}
          </div>
        )}

        <fieldset className="space-y-4">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-gray-400">About you</legend>
          <Field label="Full name" htmlFor="name" required>
            <input id="name" type="text" name="name" value={formData.name} onChange={handleChange} required autoComplete="name" placeholder="Your name" className={authInput} />
          </Field>
          <Field label="Email" htmlFor="email" required>
            <input id="email" type="email" name="email" value={formData.email} onChange={handleChange} required autoComplete="email" placeholder="you@yourcafe.com" className={authInput} />
          </Field>
          <Field label="Password" htmlFor="password" required hint="At least 6 characters">
            <div className="relative">
              <input id="password" type={showPassword ? 'text' : 'password'} name="password" value={formData.password} onChange={handleChange} required minLength={6} autoComplete="new-password" placeholder="Choose a password" className={`${authInput} pr-11`} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-gray-400">Your cafe</legend>
          <Field label="Cafe name" htmlFor="tenantName" required>
            <input id="tenantName" type="text" name="tenantName" value={formData.tenantName} onChange={handleChange} required autoComplete="organization" placeholder="e.g. Saffron Sips Cafe" className={authInput} />
          </Field>
          <Field label="Mobile number" htmlFor="phone" required hint={phoneOk ? 'We call or WhatsApp you about your approval.' : 'Enter a 10-digit Indian mobile number.'} invalid={!phoneOk}>
            <input id="phone" type="tel" name="phone" value={formData.phone} onChange={handleChange} required autoComplete="tel" inputMode="tel" placeholder="98765 43210" aria-invalid={!phoneOk} className={authInput} />
          </Field>
          <Field label="GSTIN" htmlFor="gstin" hint={gstinCheck.status === 'invalid' ? gstinCheck.message : 'Optional. Printed on your bills.'} invalid={gstinCheck.status === 'invalid'}>
            <input id="gstin" type="text" name="gstin" value={formData.gstin} onChange={handleChange} maxLength={15} placeholder="22AAAAA0000A1Z5" aria-invalid={gstinCheck.status === 'invalid'} className={`${authInput} uppercase`} />
          </Field>
          <Field label="Cafe address" htmlFor="address">
            <input id="address" type="text" name="address" value={formData.address} onChange={handleChange} autoComplete="street-address" placeholder="Street, city" className={authInput} />
          </Field>
        </fieldset>

        <div className="space-y-3">
          <Button type="submit" size="lg" loading={loading} className="w-full">
            {loading ? 'Creating your account…' : 'Create account'}
          </Button>
          <p className="text-center text-xs leading-5 text-gray-500">
            Our team reviews every new cafe and activates it, usually within one working day; you can sign in once it is approved.
            By registering you agree to the <Link href="/terms" className="underline hover:text-gray-800">Terms</Link> and <Link href="/privacy" className="underline hover:text-gray-800">Privacy Policy</Link>.
          </p>
        </div>
      </form>
    </AuthShell>
  );
}

function Field({ label, htmlFor, required, hint, invalid, children }: { label: string; htmlFor: string; required?: boolean; hint?: string; invalid?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-800">
        {label}{required && <span className="text-primary-700" aria-hidden> *</span>}
      </label>
      {children}
      {hint && <p className={`mt-1 text-xs ${invalid ? 'text-red-600' : 'text-gray-500'}`}>{hint}</p>}
    </div>
  );
}
