"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, Store, User, Bell, LogOut } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { signOut } from "next-auth/react";
import { useState, useEffect } from "react";

const navItems = [
  { href: "/customer", label: "Home", icon: Home },
  { href: "/customer/stores", label: "Stores", icon: Store },
  { href: "/customer/orders", label: "Orders", icon: ShoppingBag },
  { href: "/customer/notifications", label: "Alerts", icon: Bell },
  { href: "/customer/profile", label: "Profile", icon: User },
];

// Bottom tab bar (phone-app style navigation for the customer web portal).
export function CustomerBottomNav() {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetch("/api/customer/notifications?unreadOnly=true")
      .then((r) => r.json())
      .then((d) => setUnreadCount(d.unreadCount || 0))
      .catch(() => {});
    const interval = setInterval(() => {
      fetch("/api/customer/notifications?unreadOnly=true")
        .then((r) => r.json())
        .then((d) => setUnreadCount(d.unreadCount || 0))
        .catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
      <div className="max-w-lg mx-auto flex items-center justify-around h-[60px] px-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/customer" && pathname.startsWith(item.href));
          const Icon = item.icon;
          const isNotifications = item.href === "/customer/notifications";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 min-w-[52px] transition-all ${
                isActive ? "text-primary-600" : "text-gray-500"
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-[22px] h-[22px] transition-transform ${isActive ? "scale-110" : ""}`}
                  strokeWidth={isActive ? 2.5 : 1.8}
                />
                {isNotifications && unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-red-500 text-white text-[7px] font-black min-w-[15px] h-[15px] rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </div>
              <span className={`text-[10px] font-semibold ${isActive ? "text-gray-900 font-black" : ""}`}>
                {item.label}
              </span>
              {isActive && (
                <div className="w-1 h-1 bg-primary-600 rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// Top bar: the CafeOS mark, a greeting and sign out. (It used to show a fake "Your Location" line.)
export function CustomerTopBar() {
  const [name, setName] = useState("Customer");

  useEffect(() => {
    fetch("/api/customer/auth/session")
      .then((r) => r.json())
      .then((d) => { 
        if (d.user?.name) {
          setName(d.user.name); 
          localStorage.setItem("customer_session", JSON.stringify(d));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/90 backdrop-blur-lg">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <LogoMark size={32} />
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight text-gray-900">Cafe<span className="text-primary-600">OS</span></p>
            <p className="truncate text-xs text-gray-500">Hi, {name.split(" ")[0]}</p>
          </div>
        </div>
        <button
          onClick={() => {
            localStorage.removeItem("customer_session");
            signOut({ callbackUrl: "/customer/auth/login" });
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
        >
          <LogOut className="h-4 w-4" aria-hidden /> Sign out
        </button>
      </div>
    </header>
  );
}
