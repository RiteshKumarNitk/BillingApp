// Reads the first sheet of an .xlsx file in the browser, for the menu import. No library: an
// .xlsx is a zip of XML files, unpacked with the browser's DecompressionStream and DOMParser.
// Handles text, numbers and booleans (formulas give their saved value). docs/ONBOARDING.md.

type Entry = { name: string; method: number; compressedSize: number; offset: number };

function readEntries(buf: ArrayBuffer): Map<string, Entry> {
  const v = new DataView(buf);
  // End of central directory: signature 0x06054b50, searched from the end (comment up to 64 KB).
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65_557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not-a-zip');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map<string, Entry>();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('bad-zip');
    const method = v.getUint16(p + 10, true);
    const compressedSize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    out.set(name, { name, method, compressedSize, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function readText(buf: ArrayBuffer, e: Entry): Promise<string> {
  const v = new DataView(buf);
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const data = new Uint8Array(buf, start, e.compressedSize);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8) throw new Error('unsupported-compression');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const colIndex = (ref: string) => {
  const letters = ref.replace(/[0-9]/g, '');
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** Rows of the workbook's first sheet as strings. Throws Error('…') codes the page turns into text. */
export async function readFirstSheet(file: File): Promise<string[][]> {
  if (typeof DecompressionStream === 'undefined') throw new Error('browser-too-old');
  const buf = await file.arrayBuffer();
  const entries = readEntries(buf);

  const shared: string[] = [];
  const ss = entries.get('xl/sharedStrings.xml');
  if (ss) {
    for (const si of Array.from(xml(await readText(buf, ss)).getElementsByTagName('si'))) {
      shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join(''));
    }
  }

  // First sheet in workbook order (falls back to sheet1.xml).
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = entries.get('xl/workbook.xml');
  const rels = entries.get('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = xml(await readText(buf, wb)).getElementsByTagName('sheet')[0];
    const rid = first?.getAttribute('r:id') ?? first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const rel = Array.from(xml(await readText(buf, rels)).getElementsByTagName('Relationship')).find((r) => r.getAttribute('Id') === rid);
    const target = rel?.getAttribute('Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  const sheet = entries.get(sheetPath);
  if (!sheet) throw new Error('no-sheet');

  const rows: string[][] = [];
  for (const row of Array.from(xml(await readText(buf, sheet)).getElementsByTagName('row'))) {
    const cells: string[] = [];
    for (const c of Array.from(row.getElementsByTagName('c'))) {
      const ref = c.getAttribute('r');
      const i = ref ? colIndex(ref) : cells.length;
      const t = c.getAttribute('t');
      const raw = c.getElementsByTagName('v')[0]?.textContent ?? '';
      let value = raw;
      if (t === 's') value = shared[Number(raw)] ?? '';
      else if (t === 'inlineStr') value = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent ?? '').join('');
      else if (t === 'b') value = raw === '1' ? 'TRUE' : 'FALSE';
      while (cells.length < i) cells.push('');
      cells[i] = value;
    }
    if (cells.some((x) => x.trim() !== '')) rows.push(cells);
  }
  return rows;
}
