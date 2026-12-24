"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useSidebar } from "./SidebarContext";
import { LogoMark } from "@/components/ui/Logo";
import { buildNav, activeHref } from "@/lib/ui/navigation";
import { cn } from "@/lib/ui/cn";

type SidebarUser = { role?: string; permissions?: string[]; name?: string | null } | null | undefined;
type SidebarTenant = { name?: string | null; businessType?: string | null } | null;

const BUSINESS_LABEL: Record<string, string> = { CAFE: "Cafe", RESTAURANT: "Restaurant", RETAIL: "Retail store", SALON: "Salon", PHARMACY: "Pharmacy" };

export default function Sidebar({ user, tenant }: { user: SidebarUser; tenant: SidebarTenant }) {
  const pathname = usePathname();
  const { isMobileOpen, closeMobile, isCollapsed, toggleCollapsed } = useSidebar();
  const isSuperAdmin = user?.role === "SUPERADMIN";
  const sections = buildNav(user, tenant);
  const current = activeHref(sections, pathname);

  // Superadmin gets the espresso variant so the platform area is never mistaken for a cafe's.
  const dark = isSuperAdmin;
  const t = dark
    ? { aside: "bg-espresso text-gray-200 border-white/5", head: "border-white/10", section: "text-gray-500", idle: "text-gray-300 hover:bg-white/5 hover:text-white", idleIcon: "text-gray-500 group-hover:text-gray-300", active: "bg-white/10 text-white", activeIcon: "text-primary-400", foot: "border-white/10 text-gray-400 hover:text-white hover:bg-white/5" }
    : { aside: "bg-white text-gray-700 border-gray-200/80", head: "border-gray-200/80", section: "text-gray-400", idle: "text-gray-600 hover:bg-gray-100 hover:text-gray-900", idleIcon: "text-gray-400 group-hover:text-gray-600", active: "bg-primary-50 text-primary-700", activeIcon: "text-primary-600", foot: "border-gray-200/80 text-gray-500 hover:text-gray-900 hover:bg-gray-100" };

  const render = (collapsed: boolean, mobile: boolean) => (
    <>
      <div className={cn("flex h-16 shrink-0 items-center gap-3 border-b px-4", t.head, collapsed && "justify-center px-0")}>
        <LogoMark size={32} />
        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className={cn("truncate text-sm font-semibold", dark ? "text-white" : "text-gray-900")}>
              {isSuperAdmin ? "CafeOS Platform" : tenant?.name || "Your business"}
            </p>
            <p className={cn("truncate text-xs", dark ? "text-gray-400" : "text-gray-500")}>
              {isSuperAdmin ? "Platform admin" : BUSINESS_LABEL[tenant?.businessType ?? ""] ?? "CafeOS"}
            </p>
          </div>
        )}
        {mobile && (
          <button onClick={closeMobile} className={cn("rounded-lg p-1.5", dark ? "text-gray-400 hover:bg-white/10" : "text-gray-400 hover:bg-gray-100")} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className={cn("flex-1 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")} aria-label="Main">
        {sections.map((section, i) => (
          <div key={section.title ?? `s${i}`} className={cn(i > 0 && "mt-5")}>
            {section.title && !collapsed && (
              <p className={cn("mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em]", t.section)}>{section.title}</p>
            )}
            {section.title && collapsed && <div className={cn("mx-3 mb-2 border-t", dark ? "border-white/10" : "border-gray-200")} />}
            <ul className="space-y-0.5">
              {section.links.map((link) => {
                const active = link.href === current;
                const Icon = link.icon;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={closeMobile}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? link.name : undefined}
                      className={cn(
                        "group flex h-9 items-center gap-3 rounded-lg text-sm font-medium transition-colors",
                        collapsed ? "justify-center px-0" : "px-3",
                        active ? t.active : t.idle
                      )}
                    >
                      <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? t.activeIcon : t.idleIcon)} aria-hidden />
                      {!collapsed && <span className="truncate">{link.name}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {!mobile && (
        <div className={cn("border-t p-2", t.head)}>
          <button
            onClick={toggleCollapsed}
            className={cn("flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors", t.foot, collapsed && "justify-center px-0")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : undefined}
          >
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Desktop sidebar. Below 1024px (phones and portrait tablets, the usual POS device) it is a
          drawer, so the width goes to the billing screen rather than to navigation. */}
      <aside className={cn("hidden h-full shrink-0 flex-col border-r transition-[width] duration-200 lg:flex", t.aside, isCollapsed ? "w-[72px]" : "w-64")}>
        {render(isCollapsed, false)}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-gray-950/40 backdrop-blur-[2px]" onClick={closeMobile} />
          <aside className={cn("absolute bottom-0 left-0 top-0 flex w-72 max-w-[85vw] animate-slide-in-left flex-col shadow-pop", t.aside)}>
            {render(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
