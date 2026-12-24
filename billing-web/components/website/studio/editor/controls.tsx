'use client';

import { createContext, useContext, useId, useRef, useState, type ReactNode } from 'react';
import { ImagePlus, Loader2, Trash2, ChevronUp, ChevronDown, Link2 } from 'lucide-react';
import { cn } from '@/lib/ui/cn';

/** True in the public demo customizer: nothing is uploaded or saved there. */
export const DemoContext = createContext(false);

// Form controls for the Website Studio panels. They are plain, controlled inputs in the CafeOS
// dashboard style (the tenant's theme only applies inside the preview).

export function PanelSection({ title, description, action, children, className }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('border-b border-gray-100 px-5 py-5 last:border-b-0', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          {description && <p className="mt-0.5 text-[13px] leading-5 text-gray-500">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function Field({ label, hint, error, htmlFor, children, aside }: { label: string; hint?: ReactNode; error?: string | null; htmlFor?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-gray-700">{label}</label>
        {aside}
      </div>
      {children}
      {error ? <p className="mt-1 text-xs text-red-600" role="alert">{error}</p> : hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
}

const INPUT = 'block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:bg-gray-50 disabled:text-gray-500';

export function TextInput({ label, value, onChange, placeholder, maxLength, hint, type = 'text', disabled }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; hint?: ReactNode; type?: 'text' | 'email' | 'tel' | 'url'; disabled?: boolean;
}) {
  const id = useId();
  const near = maxLength && value.length > maxLength * 0.85;
  return (
    <Field label={label} hint={hint} htmlFor={id} aside={near ? <span className="text-[11px] tabular-nums text-gray-400">{value.length}/{maxLength}</span> : undefined}>
      <input id={id} type={type} value={value} disabled={disabled} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={INPUT} />
    </Field>
  );
}

export function TextArea({ label, value, onChange, placeholder, maxLength, hint, rows = 4 }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; hint?: ReactNode; rows?: number;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id} aside={maxLength ? <span className="text-[11px] tabular-nums text-gray-400">{value.length}/{maxLength}</span> : undefined}>
      <textarea id={id} rows={rows} value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, 'resize-y leading-6')} />
    </Field>
  );
}

export function Toggle({ label, description, checked, onChange, disabled }: { label: string; description?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className={cn('text-[13px] font-medium text-gray-800', disabled && 'text-gray-400')}>{label}</label>
        {description && <p className="mt-0.5 text-xs leading-5 text-gray-500">{description}</p>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-primary-600' : 'bg-gray-300')}>
        <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      </button>
    </div>
  );
}

export interface Option<T extends string> { value: T; label: string; hint?: string }

/** Small set of mutually exclusive choices, shown as a segmented control. */
export function Segmented<T extends string>({ label, value, options, onChange, hint }: { label: string; value: T; options: Option<T>[]; onChange: (v: T) => void; hint?: ReactNode }) {
  const id = useId();
  return (
    <Field label={label} hint={hint}>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1">
        <span id={id} className="sr-only">{label}</span>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.hint} onClick={() => onChange(o.value)}
            className={cn('min-w-0 flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              value === o.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900')}>
            {o.label}
          </button>
        ))}
      </div>
    </Field>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange, hint }: { label: string; value: T; options: Option<T>[]; onChange: (v: T) => void; hint?: ReactNode }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={cn(INPUT, 'pr-8')}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Colour picker plus a HEX box. The HEX box only commits a valid #RRGGBB value. */
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) { setLastValue(value); setText(value); }
  const valid = HEX.test(text);
  const commit = (t: string) => {
    let v = t.trim();
    if (v && !v.startsWith('#')) v = `#${v}`;
    if (/^#[0-9a-fA-F]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
    setText(v);
    if (HEX.test(v)) onChange(v.toUpperCase());
  };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12px] font-medium text-gray-600">{label}</label>
      <div className={cn('flex items-center gap-2 rounded-lg border bg-white px-1.5 py-1 shadow-sm', valid ? 'border-gray-300' : 'border-red-400')}>
        <input type="color" aria-label={`${label} colour picker`} value={HEX.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-7 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border [&::-webkit-color-swatch]:border-black/10" />
        <input id={id} value={text} maxLength={7} spellCheck={false} aria-invalid={!valid}
          onChange={(e) => { setText(e.target.value); if (HEX.test(e.target.value)) onChange(e.target.value.toUpperCase()); }}
          onBlur={(e) => commit(e.target.value)}
          className="w-full min-w-0 bg-transparent font-mono text-xs uppercase text-gray-800 outline-none" />
      </div>
      {!valid && <p className="mt-1 text-[11px] text-red-600">Use a colour like #1A2B3C</p>}
    </div>
  );
}

function isSafeImageUrl(v: string) {
  if (!v) return true;
  if (v.startsWith('/') && !v.startsWith('//')) return true;
  try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

/** Upload an image (Cloudinary, via /api/upload) or paste a link to one. */
export function ImageField({ label, value, onChange, hint, aspect = 'wide', allowEmpty = true }: {
  label: string; value: string; onChange: (v: string) => void; hint?: ReactNode; aspect?: 'wide' | 'square'; allowEmpty?: boolean;
}) {
  const demo = useContext(DemoContext);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [link, setLink] = useState('');

  const upload = async (file: File) => {
    setError(null);
    if (!file.type.startsWith('image/')) { setError('Choose an image file (JPEG, PNG, WebP or GIF).'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Images must be smaller than 5 MB.'); return; }
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) throw new Error(json.error || 'Upload failed. Please try again.');
      onChange(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const applyLink = () => {
    const v = link.trim();
    if (!isSafeImageUrl(v) || !v) { setError('Paste a full image link starting with https://'); return; }
    setError(null); onChange(v); setLink(''); setShowLink(false);
  };

  return (
    <Field label={label} hint={hint} error={error}>
      <div className="flex items-start gap-3">
        <div className={cn('relative shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-[repeating-conic-gradient(#f3f4f6_0_25%,#fff_0_50%)] bg-[length:14px_14px]', aspect === 'square' ? 'h-16 w-16' : 'h-16 w-24')}>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className={cn('h-full w-full', aspect === 'square' ? 'object-contain p-1' : 'object-cover')} />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-gray-400"><ImagePlus className="h-5 w-5" aria-hidden /></div>
          )}
          {busy && <div className="absolute inset-0 flex items-center justify-center bg-white/70"><Loader2 className="h-5 w-5 animate-spin text-gray-600" aria-label="Uploading" /></div>}
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" tabIndex={-1} aria-hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
          <button type="button" disabled={busy || demo} title={demo ? 'Uploads are switched off in the demo. Paste an image link instead.' : undefined} onClick={() => fileRef.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 text-xs font-medium text-gray-800 shadow-sm hover:bg-gray-50 disabled:opacity-60">
            <ImagePlus className="h-3.5 w-3.5" aria-hidden /> {value ? 'Replace' : 'Upload'}
          </button>
          <button type="button" onClick={() => setShowLink((s) => !s)} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-gray-600 hover:bg-gray-100">
            <Link2 className="h-3.5 w-3.5" aria-hidden /> Link
          </button>
          {value && allowEmpty && (
            <button type="button" onClick={() => onChange('')} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-red-600 hover:bg-red-50">
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
            </button>
          )}
          {showLink && (
            <div className="flex w-full gap-1.5">
              <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } }}
                placeholder="https://…" aria-label={`${label} image link`} className={cn(INPUT, 'h-8 py-1 text-xs')} />
              <button type="button" onClick={applyLink} className="h-8 shrink-0 rounded-lg bg-gray-900 px-2.5 text-xs font-semibold text-white hover:bg-gray-800">Use</button>
            </div>
          )}
        </div>
      </div>
    </Field>
  );
}

/** Up / down buttons for reordering a list item without drag and drop (keyboard friendly). */
export function MoveButtons({ index, count, onMove, label }: { index: number; count: number; onMove: (from: number, to: number) => void; label: string }) {
  return (
    <div className="flex shrink-0 flex-col">
      <button type="button" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${label} up`}
        className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:invisible"><ChevronUp className="h-4 w-4" /></button>
      <button type="button" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${label} down`}
        className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:invisible"><ChevronDown className="h-4 w-4" /></button>
    </div>
  );
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function Notice({ tone = 'info', children, icon }: { tone?: 'info' | 'warning' | 'success' | 'danger'; children: ReactNode; icon?: ReactNode }) {
  const tones = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    danger: 'border-red-200 bg-red-50 text-red-900',
  } as const;
  return <div className={cn('flex gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] leading-5', tones[tone])}>{icon && <span className="mt-0.5 shrink-0">{icon}</span>}<div className="min-w-0">{children}</div></div>;
}
