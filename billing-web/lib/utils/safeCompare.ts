import crypto from 'crypto';

// Constant-time string comparison for secrets and signatures (L1). A plain `===` returns as soon
// as one character differs, which leaks how much of a guess was right through response timing.
// Both sides are hashed first so inputs of different lengths still compare in constant time
// (timingSafeEqual itself throws on a length mismatch).
export function safeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}
