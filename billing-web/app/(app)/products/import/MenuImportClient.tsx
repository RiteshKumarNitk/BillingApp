'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Coffee, Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { importMenuItems, type MenuImportResult } from '@/lib/actions/menuImport';
import { GST_RATES, MENU_IMPORT_MAX_ROWS, STARTER_CAFE_MENU, menuTemplateCsv, parseCsv, tableToRows, tidyMenuRow, validateMenuRow, type MenuRow } from '@/lib/onboarding/menuImport';
import { readFirstSheet } from '@/lib/onboarding/xlsxReader';

const XLSX_ERRORS: Record<string, string> = {
  'browser-too-old': 'This browser cannot open Excel files. Save the sheet as CSV and upload that.',
  'not-a-zip': "This doesn't look like an Excel (.xlsx) file. Save it as .xlsx or CSV and try again.",
  'unsupported-compression': "This Excel file can't be read here. Save it as CSV and upload that.",
  'no-sheet': 'The Excel file has no sheet to read.',
};

const input = 'w-full min-w-0 rounded-md border border-gray-200 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500';

export default function MenuImportClient({ existingNames }: { existingNames: string[] }) {
  const router = useRouter();
  const { addToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<MenuRow[]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<MenuImportResult | null>(null);

  const existing = useMemo(() => new Set(existingNames.map((n) => n.trim().toLowerCase())), [existingNames]);
  const checked = useMemo(() => {
    const seen = new Set<string>();
    return rows.map((r) => {
      const v = validateMenuRow(r);
      const k = r.name.trim().toLowerCase();
      const duplicate = !!k && (existing.has(k) || seen.has(k));
      if (k) seen.add(k);
      return { ...v, duplicate, alreadyOnMenu: !!k && existing.has(k) };
    });
  }, [rows, existing]);
  const ready = checked.filter((c) => c.item && !c.duplicate).length;
  const problems = checked.filter((c) => c.errors.length > 0).length;
  const dupes = checked.filter((c) => c.duplicate && c.errors.length === 0).length;

  const load = (next: MenuRow[], label: string, note: string | null = null) => {
    setRows(next);
    setSource(label);
    setNotice(note);
    setResult(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const isXlsx = /\.xlsx$/i.test(file.name);
      if (/\.xls$/i.test(file.name)) return setNotice('Old .xls files are not supported. Save the sheet as .xlsx or CSV and try again.');
      const table = isXlsx ? await readFirstSheet(file) : parseCsv(await file.text());
      const { rows: parsed, error } = tableToRows(table);
      if (parsed.length === 0) return setNotice(error ?? 'The file has no menu rows.');
      load(parsed.map(tidyMenuRow), file.name, error);
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setNotice(XLSX_ERRORS[code] ?? "Couldn't read this file. Use the template, or save your sheet as CSV.");
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([menuTemplateCsv()], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cafeos-menu-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const update = (i: number, key: keyof MenuRow, value: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const remove = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i));

  const save = async () => {
    const send = rows.filter((_, i) => checked[i].item && !checked[i].duplicate);
    if (send.length === 0) return addToast('error', 'There is nothing ready to import. Fix the rows marked in red.');
    setSaving(true);
    const res = await importMenuItems(send);
    setSaving(false);
    if (!res.ok) return addToast('error', res.error);
    setResult(res.data);
    setRows([]);
    addToast('success', `${res.data.created} item${res.data.created === 1 ? '' : 's'} added to your menu.`);
    router.refresh();
  };

  if (result) {
    return (
      <Card className="p-6">
        <div role="status" className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{result.created} item{result.created === 1 ? '' : 's'} added to your menu</h2>
            <p className="mt-1 text-sm text-gray-600">
              {result.skipped.length > 0 ? `${result.skipped.length} skipped because they were already on the menu. ` : ''}
              They are set to always available. Add photos and sizes from each item&apos;s page.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/products">See the menu</ButtonLink>
              <ButtonLink href="/dashboard" variant="outline">Back to setup</ButtonLink>
              <Button variant="ghost" onClick={() => setResult(null)}>Import more</Button>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <FileSpreadsheet className="h-6 w-6 text-primary-600" aria-hidden />
          <h2 className="mt-2 text-base font-semibold text-gray-900">Upload a spreadsheet</h2>
          <p className="mt-1 text-sm text-gray-600">Excel (.xlsx) or CSV with columns <strong>Name</strong> and <strong>Price</strong>, and optionally Category, GST %, Veg / Non-veg and Description. Up to {MENU_IMPORT_MAX_ROWS} items.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" id="menu-file" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button onClick={() => fileRef.current?.click()} icon={<Upload className="h-4 w-4" />}>Choose file</Button>
            <Button variant="outline" onClick={downloadTemplate} icon={<Download className="h-4 w-4" />}>Download template</Button>
          </div>
        </Card>
        <Card className="p-5">
          <Coffee className="h-6 w-6 text-primary-600" aria-hidden />
          <h2 className="mt-2 text-base font-semibold text-gray-900">Start from our cafe menu</h2>
          <p className="mt-1 text-sm text-gray-600">{STARTER_CAFE_MENU.length} common cafe items: coffee, tea, snacks, sandwiches and desserts at 5% GST. Change names and prices below, remove what you don&apos;t serve, then import.</p>
          <div className="mt-4">
            <Button variant="secondary" onClick={() => load(STARTER_CAFE_MENU.map((r) => ({ ...r })), 'Starter cafe menu')}>Use the starter menu</Button>
          </div>
        </Card>
      </div>

      {notice && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{notice}
        </div>
      )}

      {rows.length > 0 && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Check before importing <span className="font-normal text-gray-500">· {source}</span></h2>
              <p className="mt-0.5 text-sm text-gray-600" aria-live="polite">
                <strong className="text-emerald-700">{ready} ready</strong>
                {problems > 0 && <> · <strong className="text-red-700">{problems} need fixing</strong></>}
                {dupes > 0 && <> · {dupes} already on the menu or repeated (skipped)</>}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => load([], '')} disabled={saving}>Clear</Button>
              <Button onClick={save} loading={saving} disabled={ready === 0}>Import {ready} item{ready === 1 ? '' : 's'}</Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-3 py-2 w-[22%]">Name</th>
                  <th className="px-3 py-2 w-[15%]">Category</th>
                  <th className="px-3 py-2 w-[9%]">Price (₹)</th>
                  <th className="px-3 py-2 w-[9%]">GST %</th>
                  <th className="px-3 py-2 w-[11%]">Veg / Non-veg</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 w-10"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r, i) => {
                  const c = checked[i];
                  const bad = c.errors.length > 0;
                  return (
                    <tr key={i} className={bad ? 'bg-red-50/60' : c.duplicate ? 'bg-gray-50 text-gray-500' : undefined} data-row-state={bad ? 'error' : c.duplicate ? 'duplicate' : 'ok'}>
                      <td className="px-3 py-2 align-top">
                        <input aria-label={`Row ${i + 1} name`} className={input} value={r.name} onChange={(e) => update(i, 'name', e.target.value)} />
                        {bad && <p className="mt-1 text-xs text-red-700">{c.errors.join('. ')}</p>}
                        {!bad && c.duplicate && <p className="mt-1 text-xs text-gray-500">{c.alreadyOnMenu ? 'Already on your menu; skipped' : 'Repeated in this list; skipped'}</p>}
                      </td>
                      <td className="px-3 py-2 align-top"><input aria-label={`Row ${i + 1} category`} className={input} value={r.category} onChange={(e) => update(i, 'category', e.target.value)} /></td>
                      <td className="px-3 py-2 align-top"><input aria-label={`Row ${i + 1} price`} inputMode="decimal" className={input} value={r.price} onChange={(e) => update(i, 'price', e.target.value)} /></td>
                      <td className="px-3 py-2 align-top">
                        <select aria-label={`Row ${i + 1} GST`} className={input} value={r.gst} onChange={(e) => update(i, 'gst', e.target.value)}>
                          <option value="">None</option>
                          {GST_RATES.map((g) => <option key={g} value={String(g)}>{g}%</option>)}
                          {r.gst && !(GST_RATES as readonly number[]).map(String).includes(r.gst) && <option value={r.gst}>{r.gst}</option>}
                        </select>
                      </td>
                      <td className="px-3 py-2 align-top">
                        <select aria-label={`Row ${i + 1} veg or non-veg`} className={input} value={r.type} onChange={(e) => update(i, 'type', e.target.value)}>
                          <option value="">Not set</option>
                          <option value="Veg">Veg</option>
                          <option value="Non-veg">Non-veg</option>
                          <option value="Vegan">Vegan</option>
                          <option value="Jain">Jain</option>
                          {r.type && !['Veg', 'Non-veg', 'Vegan', 'Jain'].includes(r.type) && <option value={r.type}>{r.type}</option>}
                        </select>
                      </td>
                      <td className="px-3 py-2 align-top"><input aria-label={`Row ${i + 1} description`} className={input} value={r.description} onChange={(e) => update(i, 'description', e.target.value)} /></td>
                      <td className="px-3 py-2 align-top">
                        <button type="button" onClick={() => remove(i)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600" aria-label={`Remove ${r.name || `row ${i + 1}`}`}><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <p className="text-xs text-gray-500">Prefer adding items one by one? <Link href="/products/add" className="font-medium text-primary-700 hover:underline">Add a single item</Link>.</p>
    </div>
  );
}
