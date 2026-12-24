"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { ChevronDown, ChevronRight, LogOut, Menu, MonitorSmartphone, Plus, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useSidebar } from "./SidebarContext";
import { buildNav, locate, roleLabel } from "@/lib/ui/navigation";
import { logOutAllDevices } from "@/lib/actions/session";

type TopNavUser = { name?: string | null; email?: string | null; role?: string; permissions?: string[] } | null | undefined;

function initials(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "U";
}

export default function TopNav({ user, tenant }: { user: TopNavUser; tenant?: { businessType?: string | null } | null }) {
  const [open, setOpen] = useState(false);
  // "Log out of all devices" asks once inside the menu before acting.
  const [confirmAll, setConfirmAll] = useState(false);
  const [allBusy, setAllBusy] = useState(false);
  const [allError, setAllError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { toggleMobile } = useSidebar();
  const pathname = usePathname();
  const where = locate(buildNav(user, tenant), pathname);
  const canBill = !!user?.permissions?.includes("CREATE_BILL") && user?.role !== "SUPERADMIN";

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [open]);

  return (
    <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-gray-200/80 bg-white/90 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button onClick={toggleMobile} className="-ml-1 rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        {where.title && (
          <nav aria-label="You are here" className="flex min-w-0 items-center gap-1.5 text-sm">
            {where.section && <span className="hidden text-gray-400 sm:inline">{where.section}</span>}
            {where.section && <ChevronRight className="hidden h-3.5 w-3.5 text-gray-300 sm:inline" aria-hidden />}
            <span className={where.isChild ? "truncate text-gray-500" : "truncate font-semibold text-gray-900"}>{where.title}</span>
          </nav>
        )}
      </div>

      <div className="flex items-center gap-2">
        {canBill && !pathname.startsWith("/billing") && (
          <Link href="/billing" className="hidden h-9 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 sm:inline-flex">
            <Plus className="h-4 w-4" aria-hidden /> New bill
          </Link>
        )}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => { setOpen((v) => !v); setConfirmAll(false); setAllError(null); }}
            className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-gray-100"
            aria-expanded={open}
            aria-haspopup="menu"
            aria-label="Account menu"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-800">{initials(user?.name)}</span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block max-w-[10rem] truncate text-sm font-medium text-gray-900">{user?.name}</span>
              <span className="block text-xs text-gray-500">{roleLabel(user?.role)}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-gray-400 md:block" aria-hidden />
          </button>

          {open && (
            <div className="absolute right-0 z-50 mt-2 w-60 animate-slide-up overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-pop" role="menu">
              <div className="border-b border-gray-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-gray-900">{user?.name}</p>
                <p className="mt-0.5 truncate text-xs text-gray-500">{user?.email}</p>
              </div>
              <Link href="/settings" role="menuitem" className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50">
                <Settings className="h-4 w-4 text-gray-400" /> Settings
              </Link>
              <button
                onClick={() => {
                  localStorage.removeItem("user_session");
                  localStorage.removeItem("tenant_info");
                  signOut({ callbackUrl: "/auth/login" });
                }}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
                role="menuitem"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
              {!confirmAll ? (
                <button
                  onClick={() => setConfirmAll(true)}
                  className="flex w-full items-center gap-2 border-t border-gray-100 px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  role="menuitem"
                >
                  <MonitorSmartphone className="h-4 w-4 text-gray-400" /> Log out of all devices
                </button>
              ) : (
                <div className="border-t border-gray-100 px-4 py-3" role="group" aria-label="Log out of all devices">
                  <p className="text-xs text-gray-600">Signs you out on every phone, tablet and browser, including this one.</p>
                  {allError && <p className="mt-1.5 text-xs text-red-600" role="alert">{allError}</p>}
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    <button
                      onClick={async () => {
                        setAllBusy(true);
                        setAllError(null);
                        const res = await logOutAllDevices();
                        if (res.ok) {
                          signOut({ callbackUrl: "/auth/login" });
                        } else {
                          setAllError(res.error);
                          setAllBusy(false);
                        }
                      }}
                      disabled={allBusy}
                      className="w-full whitespace-nowrap rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                    >
                      {allBusy ? "Signing out…" : "Log out everywhere"}
                    </button>
                    <button
                      onClick={() => setConfirmAll(false)}
                      disabled={allBusy}
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
