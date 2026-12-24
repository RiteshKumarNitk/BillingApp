// M22: how long a staff web session may go without being refreshed before it ends.
//
// Sessions are NextAuth JWTs in a cookie. NextAuth re-stamps the token's `iat` every time it
// re-issues the cookie, and components/SessionSync.tsx asks for that (GET /api/auth/session) every
// few minutes while the app is open. So `iat` is "last seen", and this is an idle timeout: a
// till left open keeps working, while a cookie copied from a browser that was logged out (or
// simply closed) stops working a day later. Customer web sessions keep the 30-day maxAge.
//
// Used by both the session check (lib/auth/nextauth.ts) and the edge (proxy.ts), so the login page
// never bounces back to the dashboard for a cookie the session check would reject.
export const STAFF_SESSION_IDLE_MS = 24 * 60 * 60 * 1000;

export function isStaffSessionIdle(
  token: { role?: unknown; iat?: unknown } | null | undefined,
  now: number = Date.now()
): boolean {
  if (!token || token.role === "CUSTOMER") return false;
  if (typeof token.iat !== "number") return false;
  return now - token.iat * 1000 > STAFF_SESSION_IDLE_MS;
}
