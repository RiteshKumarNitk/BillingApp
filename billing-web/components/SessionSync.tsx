"use client";

import { useEffect } from "react";

// Asks NextAuth for the session every few minutes while the app is open, and when the tab comes
// back into view. That call re-issues the session cookie, which keeps a staff session alive while
// the app is in use (M22: sessions end after a day without this; see lib/auth/sessionPolicy.ts).
// If the answer has no user, the session has ended (idle, "log out of all devices", password
// reset, cafe deactivated…) and the page goes to the login screen instead of failing on the next
// click.
const KEEPALIVE_MS = 10 * 60 * 1000;
const MIN_GAP_MS = 60 * 1000;

export default function SessionSync(_props: { session?: any, tenant?: any }) {
  // S7: older builds mirrored the session + tenant profile into localStorage and nothing read it
  // back; clear any copies they left behind.
  useEffect(() => {
    try {
      localStorage.removeItem("user_session");
      localStorage.removeItem("tenant_info");
    } catch {
      // Storage can be unavailable (private mode / blocked site data) — nothing to clean then.
    }
  }, []);

  useEffect(() => {
    let stopped = false;
    let last = 0;
    const ping = async () => {
      if (stopped || Date.now() - last < MIN_GAP_MS) return;
      last = Date.now();
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (!stopped && data && !data.user?.id) window.location.assign("/auth/login");
      } catch {
        // Offline or a network blip: try again on the next tick.
      }
    };
    const timer = setInterval(ping, KEEPALIVE_MS);
    const onVisible = () => { if (document.visibilityState === "visible") ping(); };
    document.addEventListener("visibilitychange", onVisible);
    ping();
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
