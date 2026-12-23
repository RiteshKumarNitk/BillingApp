import type { ActionResult } from "@/lib/actionResult";

// Client-side companion to runAction (lib/actionResult.ts): turns a returned { ok:false, error }
// back into a thrown Error carrying the real message, so a screen's existing try/catch shows it.
export function unwrapAction<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
