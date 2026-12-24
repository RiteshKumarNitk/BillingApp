"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";

// In-app replacement for window.confirm() (U1). The browser dialog can't be styled, shows the
// site's origin instead of a title, blocks the whole tab, and some kiosk/tablet browsers suppress
// it entirely — which silently turned "Delete?" into "yes". Usage:
//
//   const confirm = useConfirm();
//   if (!(await confirm({ title: "Delete product?", message: "…", confirmLabel: "Delete", tone: "danger" }))) return;

export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger = destructive (red button, Cancel focused first); default = neutral (blue). */
  tone?: "danger" | "default";
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        // A second request while one is open answers the first with "no" rather than leaving
        // its caller waiting forever.
        setPending((previous) => {
          previous?.resolve(false);
          return { ...options, resolve };
        });
      }),
    []
  );

  const settle = useCallback((ok: boolean) => {
    setPending((current) => {
      current?.resolve(ok);
      return null;
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmModal options={pending} onSettle={settle} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmModal({ options, onSettle }: { options: ConfirmOptions; onSettle: (ok: boolean) => void }) {
  const danger = options.tone === "danger";
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Destructive dialogs focus Cancel so a stray Enter doesn't delete anything.
    (danger ? cancelRef : confirmRef).current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onSettle(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [danger, onSettle]);

  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-gray-900/50 animate-fade-in" onClick={() => onSettle(false)} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={options.message ? "confirm-dialog-message" : undefined}
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl animate-slide-up"
      >
        <div className="p-6 flex gap-4">
          <div
            className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
              danger ? "bg-red-100 text-red-600" : "bg-primary-100 text-primary-600"
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 id="confirm-dialog-title" className="text-base font-semibold text-gray-900">
              {options.title}
            </h2>
            {options.message && (
              <div id="confirm-dialog-message" className="mt-1.5 text-sm text-gray-600 leading-relaxed">
                {options.message}
              </div>
            )}
          </div>
        </div>
        <div className="px-6 py-4 bg-gray-50 rounded-b-2xl flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => onSettle(false)}
            className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            {options.cancelLabel ?? "Cancel"}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => onSettle(true)}
            className={`px-4 py-2.5 text-sm font-semibold text-white rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
              danger ? "bg-red-600 hover:bg-red-700 focus-visible:ring-red-500" : "bg-primary-600 hover:bg-primary-700 focus-visible:ring-primary-500"
            }`}
          >
            {options.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Returns an async confirm(). Outside a ConfirmProvider it falls back to the browser dialog. */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  return useCallback(
    async (options: ConfirmOptions) => {
      if (ctx) return ctx(options);
      const text = typeof options.message === "string" ? `${options.title}\n\n${options.message}` : options.title;
      return window.confirm(text);
    },
    [ctx]
  );
}
