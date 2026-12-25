'use client';

import { useState } from 'react';
import { Check, Copy, Mail, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { whatsappNumber } from '@/lib/onboarding/rules';

// Shows a set-password link after it was made (new owner, invited staff, password reset), with
// copy / WhatsApp / email buttons. Until SMTP is set up nothing is emailed, so sharing it by hand
// is the way the person gets it. docs/ONBOARDING.md, "Password links".
export function ShareLinkPanel(props: {
  title: string;
  url: string;
  expiresAt: string;
  emailSent: boolean;
  emailConfigured: boolean;
  recipientName?: string | null;
  recipientEmail: string;
  recipientPhone?: string | null;
  message: string;
}) {
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);
  const expires = new Date(props.expiresAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const wa = whatsappNumber(props.recipientPhone);
  const text = `${props.message}${props.url}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.url);
      setCopied(true);
      addToast('success', 'Link copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast('error', "Couldn't copy. Select the link and copy it yourself.");
    }
  };

  return (
    <section aria-label={props.title} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">{props.title}</h2>
      <p className="mt-1 text-sm text-gray-600">
        {props.emailSent
          ? <>We emailed it to <strong>{props.recipientEmail}</strong>. You can also send it yourself.</>
          : props.emailConfigured
            ? <>The email to <strong>{props.recipientEmail}</strong> didn&apos;t go through, so send the link yourself.</>
            : <>Email isn&apos;t set up yet, so send this link to <strong>{props.recipientName || props.recipientEmail}</strong> yourself.</>}
        {' '}It works once and expires {expires}.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={props.url}
          aria-label="Set-password link"
          onFocus={(e) => e.currentTarget.select()}
          data-testid="password-link"
          className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-800"
        />
        <Button type="button" variant="secondary" size="sm" onClick={copy} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={`https://wa.me/${wa ?? ''}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
        >
          <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp{wa ? '' : ' (choose a chat)'}
        </a>
        <a
          href={`mailto:${encodeURIComponent(props.recipientEmail)}?subject=${encodeURIComponent('Your CafeOS password link')}&body=${encodeURIComponent(text)}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <Mail className="h-4 w-4" aria-hidden /> Email from my app
        </a>
      </div>
    </section>
  );
}
