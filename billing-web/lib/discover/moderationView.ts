// Pure helpers for the superadmin Discover reports screen (app/(app)/admin/discover-reports).
// No database access here, so the rules can be unit tested.
//
// How a decision is stored, without extra columns (docs/DISCOVER.md, "Moderation"):
//   - reportCount counts the reports that arrived since the last decision. Keep and Remove both
//     set it to 0, so a kept post is hidden again only after 3 NEW people report it (the same
//     person can't report twice: unique index per reporter).
//   - The report rows themselves stay, as history, until the post or review is deleted.
//   - Removed post   = status HIDDEN, hiddenReason REPORTS, reportCount 0. The owner can't show it
//                      again (owner PATCH refuses REPORTS), and the app says "Removed by CafeOS".
//   - Removed review = status HIDDEN, reportCount 0 (reviews are only ever hidden by reports).
//   - Every decision is written to AuditLog with a marker such as [discover:post:<id>].
import { REPORT_REASONS, type ReportReason } from './constants';

export type ModerationKind = 'post' | 'review';
export type ModerationDecision = 'KEEP' | 'REMOVE' | 'RESTORE' | 'DELETE';

export const MODERATION_ACTIONS: Record<ModerationDecision, string> = {
  KEEP: 'DISCOVER_REPORT_KEPT',
  REMOVE: 'DISCOVER_REPORT_REMOVED',
  RESTORE: 'DISCOVER_REPORT_RESTORED',
  DELETE: 'DISCOVER_REPORT_DELETED',
};
export const MODERATION_ACTION_LIST = Object.values(MODERATION_ACTIONS);

export const REASON_LABELS: Record<ReportReason, string> = {
  SPAM: 'Spam',
  INAPPROPRIATE: 'Inappropriate',
  MISLEADING: 'Misleading',
  OTHER: 'Other',
};

export const MODERATION_NOTE_MAX = 500;

export function reasonLabel(reason: string): string {
  return (REPORT_REASONS as readonly string[]).includes(reason) ? REASON_LABELS[reason as ReportReason] : reason;
}

export type ReportLike = { reason: string; createdAt: Date };

/**
 * The reports that arrived since the last decision: the newest `pendingCount` of them. reportCount
 * goes up by one per new report and back to 0 on a decision, so those are exactly the newest rows.
 */
export function splitReports<T extends ReportLike>(reports: T[], pendingCount: number): { pending: T[]; earlier: T[] } {
  const sorted = [...reports].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const n = Math.max(0, Math.min(pendingCount, sorted.length));
  return { pending: sorted.slice(0, n), earlier: sorted.slice(n) };
}

/** "Spam ×2 · Inappropriate", most common first, ties in the order of REPORT_REASONS. */
export function summarizeReasons(reports: { reason: string }[]): string {
  const counts = new Map<string, number>();
  for (const r of reports) counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
  const order = (reason: string) => {
    const i = (REPORT_REASONS as readonly string[]).indexOf(reason);
    return i === -1 ? REPORT_REASONS.length : i;
  };
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0]))
    .map(([reason, n]) => (n > 1 ? `${reasonLabel(reason)} ×${n}` : reasonLabel(reason)))
    .join(' · ');
}

export function auditMarker(kind: ModerationKind, id: string): string {
  return `[discover:${kind}:${id}]`;
}

const MARKER = /\[discover:(post|review):([0-9a-f-]{36})\]/i;
export function parseAuditMarker(details: string): { kind: ModerationKind; id: string } | null {
  const m = MARKER.exec(details);
  return m ? { kind: m[1].toLowerCase() as ModerationKind, id: m[2].toLowerCase() } : null;
}

/** Trims a moderator's note; empty becomes null. Throws a message for the UI when it is too long. */
export function cleanNote(note: unknown): string | null {
  if (note == null) return null;
  if (typeof note !== 'string') throw new Error('The note must be text.');
  const t = note.replace(/\s+/g, ' ').trim();
  if (t.length > MODERATION_NOTE_MAX) throw new Error(`Keep the note under ${MODERATION_NOTE_MAX} characters.`);
  return t || null;
}

/** Where an item stands, from its stored fields. */
export type ModerationState = 'HIDDEN_BY_REPORTS' | 'REPORTED_VISIBLE' | 'HIDDEN_BY_CAFE' | 'REMOVED' | 'VISIBLE';
export function moderationState(kind: ModerationKind, row: { status: string; hiddenReason?: string | null; reportCount: number }): ModerationState {
  if (row.status === 'PUBLISHED') return row.reportCount > 0 ? 'REPORTED_VISIBLE' : 'VISIBLE';
  if (kind === 'post' && row.hiddenReason !== 'REPORTS') return 'HIDDEN_BY_CAFE';
  return row.reportCount > 0 ? 'HIDDEN_BY_REPORTS' : 'REMOVED';
}

export const STATE_LABELS: Record<ModerationState, string> = {
  HIDDEN_BY_REPORTS: 'Hidden after reports',
  REPORTED_VISIBLE: 'Reported, still visible',
  HIDDEN_BY_CAFE: 'Hidden by the cafe',
  REMOVED: 'Removed by CafeOS',
  VISIBLE: 'Visible',
};

/** What Keep does to an item's fields. A post the cafe hid itself stays hidden. */
export function keepUpdate(kind: ModerationKind, row: { status: string; hiddenReason?: string | null }) {
  if (kind === 'post') {
    return row.status === 'HIDDEN' && row.hiddenReason === 'REPORTS'
      ? { status: 'PUBLISHED', hiddenReason: null, reportCount: 0 }
      : { reportCount: 0 };
  }
  return { status: 'PUBLISHED', reportCount: 0 };
}

/** What Remove does. */
export function removeUpdate(kind: ModerationKind) {
  return kind === 'post' ? { status: 'HIDDEN', hiddenReason: 'REPORTS', reportCount: 0 } : { status: 'HIDDEN', reportCount: 0 };
}
