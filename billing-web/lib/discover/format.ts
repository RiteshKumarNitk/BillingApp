// Pure helpers for the Discover API (no database or framework imports, so unit tests can load
// them directly): reviewer display names, keyset-pagination cursors and page sizes.

// "Ananya Sharma" → "Ananya S." Reviews are public, so only a first name and initial are shown.
export function reviewerName(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CafeOS customer';
  const first = parts[0].slice(0, 30);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1][0].toUpperCase()}.` : first;
}

// ── Cursors ────────────────────────────────────────────────────────────────────────────────────
// Opaque to the app: base64url of "<ISO time>|<id>", for newest-first keyset pagination.

export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | null): { createdAt: Date; id: string } | null {
  if (!cursor || cursor.length > 200) return null;
  try {
    const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
    const createdAt = new Date(iso);
    if (!id || Number.isNaN(createdAt.getTime())) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

export function beforeCursor(c: { createdAt: Date; id: string } | null) {
  if (!c) return {};
  return { OR: [{ createdAt: { lt: c.createdAt } }, { createdAt: c.createdAt, id: { lt: c.id } }] };
}

export function clampLimit(raw: string | null, fallback: number, max: number): number {
  const n = parseInt(raw ?? '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, 1), max);
}
