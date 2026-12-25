import {
  LayoutDashboard, Receipt, Package, Users, Building, Settings, Shield, Tag, History, ClipboardList, Ruler,
  Globe, QrCode, ChefHat, BarChart3, Wallet, Percent, Boxes, CreditCard, Palette, Flag, Rocket, type LucideIcon,
} from "lucide-react";
import { getProductsAreaLabel } from "@/lib/productForm/businessTypeConfig";

export type NavLink = { name: string; href: string; icon: LucideIcon };
export type NavSection = { title?: string; links: NavLink[] };

type NavUser = { role?: string; permissions?: string[] } | null | undefined;
type NavTenant = { businessType?: string | null } | null | undefined;

// Links follow the permission the page's actions check (U4): a link the person can't use only
// leads to a screen of failing buttons. This is navigation, not access control — every page and
// action still checks for itself.
export function buildNav(user: NavUser, tenant: NavTenant): NavSection[] {
  const has = (p: string) => !!user?.permissions?.includes(p);
  const isCafe = tenant?.businessType === "CAFE";

  if (user?.role === "SUPERADMIN") {
    return [
      { links: [{ name: "Overview", href: "/dashboard", icon: LayoutDashboard }] },
      {
        title: "Platform",
        links: [
          { name: "Cafes & tenants", href: "/tenants", icon: Building },
          { name: "Subscription plans", href: "/admin/plans", icon: ClipboardList },
          { name: "Discount coupons", href: "/admin/coupons", icon: Tag },
          { name: "Website themes", href: "/admin/themes", icon: Palette },
          { name: "Discover reports", href: "/admin/discover-reports", icon: Flag },
          { name: "New cafe setup", href: "/admin/onboarding", icon: Rocket },
          { name: "Audit logs", href: "/admin/audit-logs", icon: History },
          { name: "All users", href: "/users", icon: Users },
          { name: "Platform settings", href: "/settings", icon: Settings },
        ],
      },
    ];
  }

  const sections: NavSection[] = [{ links: [{ name: "Dashboard", href: "/dashboard", icon: LayoutDashboard }] }];
  sections.push({
    title: "Sell",
    links: [
      ...(has("CREATE_BILL") ? [{ name: "Billing (POS)", href: "/billing", icon: Receipt }] : []),
      { name: "Orders", href: "/orders", icon: ClipboardList },
      ...(isCafe ? [{ name: "Kitchen", href: "/kitchen", icon: ChefHat }] : []),
      { name: "Transactions", href: "/transactions", icon: History },
      { name: "Customers", href: "/customers", icon: Users },
    ],
  });
  sections.push({
    title: "Menu & stock",
    links: [
      { name: sentenceCase(getProductsAreaLabel(tenant?.businessType)), href: "/products", icon: Package },
      ...(has("EDIT_PRODUCT") ? [{ name: "Bulk inventory", href: "/inventory", icon: Boxes }] : []),
      ...(has("EDIT_PRODUCT") ? [{ name: "Discounts & coupons", href: "/discounts", icon: Percent }] : []),
      ...(has("EDIT_PRODUCT") ? [{ name: "Units", href: "/products/units", icon: Ruler }] : []),
      { name: "Barcode labels", href: "/barcodes", icon: Tag },
    ],
  });
  if (user?.role === "ADMIN") {
    sections.push({
      title: "Online",
      links: [
        { name: "Website Studio", href: "/website-studio", icon: Globe },
        ...(isCafe ? [{ name: "Tables & QR", href: "/tables", icon: QrCode }] : []),
      ],
    });
  }
  const insights: NavLink[] = [
    ...(has("VIEW_REPORTS") ? [{ name: "Reports", href: "/reports", icon: BarChart3 }] : []),
    ...(has("VIEW_PROFIT") ? [{ name: "Expenses", href: "/expenses", icon: Wallet }] : []),
  ];
  if (insights.length) sections.push({ title: "Insights", links: insights });
  if (has("MANAGE_USERS")) {
    sections.push({ title: "Team", links: [{ name: "Team members", href: "/users", icon: Users }, { name: "Roles & access", href: "/roles", icon: Shield }] });
  }
  sections.push({
    title: "Account",
    links: [
      ...(user?.role === "ADMIN" ? [{ name: "Plan & billing", href: "/settings/billing", icon: CreditCard }] : []),
      { name: "Settings", href: "/settings", icon: Settings },
    ],
  });
  return sections;
}

/** The most specific nav link for a path: /products/units must not also light up /products. */
export function activeHref(sections: NavSection[], pathname: string): string | undefined {
  return sections
    .flatMap((s) => s.links.map((l) => l.href))
    .filter((href) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];
}

/** Section and page title for the top bar's breadcrumb. */
export function locate(sections: NavSection[], pathname: string): { section?: string; title?: string; isChild: boolean } {
  const href = activeHref(sections, pathname);
  if (!href) return { isChild: false };
  const section = sections.find((s) => s.links.some((l) => l.href === href));
  const link = section?.links.find((l) => l.href === href);
  return { section: section?.title, title: link?.name, isChild: pathname !== href };
}

const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export function roleLabel(role?: string | null): string {
  if (role === "SUPERADMIN") return "Platform admin";
  if (role === "ADMIN") return "Owner";
  if (!role) return "";
  return role.charAt(0) + role.slice(1).toLowerCase().replace(/_/g, " ");
}
