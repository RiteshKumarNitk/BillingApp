"use client";

import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from "react";

interface SidebarContextType {
  isMobileOpen: boolean;
  toggleMobile: () => void;
  closeMobile: () => void;
  /** Desktop only: icon rail instead of the full sidebar. Remembered per browser. */
  isCollapsed: boolean;
  toggleCollapsed: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
  isMobileOpen: false,
  toggleMobile: () => {},
  closeMobile: () => {},
  isCollapsed: false,
  toggleCollapsed: () => {},
});

const KEY = "cafeos.sidebar.collapsed";

// The collapse preference lives in localStorage and is read through useSyncExternalStore: the
// server render (and hydration) uses "expanded", then the browser value applies without an effect
// that sets state. In-memory fallback for browsers that block storage (private modes).
const listeners = new Set<() => void>();
let memoryCollapsed = false;
function readCollapsed(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? memoryCollapsed : v === "1";
  } catch {
    return memoryCollapsed;
  }
}
function writeCollapsed(value: boolean) {
  memoryCollapsed = value;
  try { localStorage.setItem(KEY, value ? "1" : "0"); } catch {}
  listeners.forEach((l) => l());
}
function subscribeCollapsed(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const isCollapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

  const toggleCollapsed = useCallback(() => writeCollapsed(!readCollapsed()), []);
  const toggleMobile = useCallback(() => setIsMobileOpen((prev) => !prev), []);
  const closeMobile = useCallback(() => setIsMobileOpen(false), []);

  return (
    <SidebarContext.Provider value={{ isMobileOpen, toggleMobile, closeMobile, isCollapsed, toggleCollapsed }}>
      {children}
    </SidebarContext.Provider>
  );
}

export const useSidebar = () => useContext(SidebarContext);
