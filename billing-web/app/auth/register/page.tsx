'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { AuthShell, authInput } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    tenantName: '',
    phone: '',
    address: '',
    gstin: '',
    businessType: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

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

      setSuccess('Registration successful! Your account is pending admin approval. Redirecting to login...');
      setTimeout(() => router.push('/auth/login'), 1500);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'An error occurred during registration');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Register your cafe" subtitle={<>Already have an account? <Link href="/auth/login" className="font-semibold text-primary-700 hover:text-primary-800">Sign in</Link></>}>
      <form onSubmit={handleSubmit} className="space-y-8">
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{error}
          </div>
        )}
        {success && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{success}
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
          <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-gray-400">Your business</legend>
          <Field label="Business name" htmlFor="tenantName" required>
            <input id="tenantName" type="text" name="tenantName" value={formData.tenantName} onChange={handleChange} required autoComplete="organization" placeholder="e.g. Saffron Sips Cafe" className={authInput} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business type" htmlFor="businessType">
              <select id="businessType" name="businessType" value={formData.businessType} onChange={handleChange} className={authInput}>
                <option value="">Not sure yet / other</option>
                <option value="CAFE">Cafe</option>
                <option value="LAUNDRY">Laundry</option>
                <option value="SALON">Salon</option>
              </select>
            </Field>
            <Field label="Phone" htmlFor="phone">
              <input id="phone" type="tel" name="phone" value={formData.phone} onChange={handleChange} autoComplete="tel" placeholder="+91 …" className={authInput} />
            </Field>
          </div>
          <Field label="GSTIN" htmlFor="gstin" hint="Optional. Printed on your bills.">
            <input id="gstin" type="text" name="gstin" value={formData.gstin} onChange={handleChange} placeholder="22AAAAA0000A1Z5" className={`${authInput} uppercase`} />
          </Field>
          <Field label="Business address" htmlFor="address">
            <input id="address" type="text" name="address" value={formData.address} onChange={handleChange} autoComplete="street-address" placeholder="Street, city" className={authInput} />
          </Field>
        </fieldset>

        <div className="space-y-3">
          <Button type="submit" size="lg" loading={loading} disabled={!!success} className="w-full">
            {loading ? 'Creating your account…' : 'Create account'}
          </Button>
          <p className="text-center text-xs leading-5 text-gray-500">
            Our team reviews every new business and activates it; you can sign in once it is approved.
            By registering you agree to the <Link href="/terms" className="underline hover:text-gray-800">Terms</Link> and <Link href="/privacy" className="underline hover:text-gray-800">Privacy Policy</Link>.
          </p>
        </div>
      </form>
    </AuthShell>
  );
}

function Field({ label, htmlFor, required, hint, children }: { label: string; htmlFor: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-800">
        {label}{required && <span className="text-primary-700" aria-hidden> *</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}
