"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AlertTriangle, Loader2, Lock, Trash2 } from "lucide-react";

// Website half of self-service account deletion (Google Play requires a web path as well as the
// in-app one). The server re-checks the password; see lib/customerAccountDeletion.ts for what is
// deleted and what stays with the cafes, and /delete-account for the public explanation.
export default function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    setOpen(false);
    setPassword("");
    setConfirmed(false);
    setError("");
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch("/api/customer/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Couldn't delete your account. Please try again.");
        setDeleting(false);
        return;
      }
      localStorage.removeItem("customer_session");
      await signOut({ callbackUrl: "/" });
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setDeleting(false);
    }
  };

  return (
    <section aria-labelledby="delete-account-heading" className="bg-white rounded-2xl border border-rose-100 shadow-sm p-5">
      <h3 id="delete-account-heading" className="text-sm font-bold text-gray-900">Delete account</h3>
      <p className="mt-1 text-xs text-gray-500">
        Permanently deletes your account, saved addresses, favourite cafes and notifications. Cafes keep their own
        records of orders you placed with them.{" "}
        <Link href="/delete-account" className="font-medium text-primary-600 hover:text-primary-700">What exactly is deleted?</Link>
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <Trash2 className="w-4 h-4" /> Delete my account
        </button>
      ) : (
        <form onSubmit={handleDelete} className="mt-4 space-y-3 rounded-xl bg-rose-50/60 border border-rose-100 p-4">
          <div className="flex gap-2 text-xs text-rose-700">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
            <p>This can&apos;t be undone. You will be signed out on every device.</p>
          </div>

          {error && (
            <div role="alert" className="bg-white border border-rose-200 text-rose-600 px-3 py-2 rounded-xl text-xs">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="delete-password" className="block text-xs font-medium text-gray-600 mb-1.5">
              Enter your password to confirm
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden />
              <input
                id="delete-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 text-gray-900"
              />
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-gray-600">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-gray-300 text-rose-600 focus:ring-rose-500"
            />
            I understand my account will be permanently deleted.
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={close}
              disabled={deleting}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting || !confirmed || password.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Delete permanently
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
