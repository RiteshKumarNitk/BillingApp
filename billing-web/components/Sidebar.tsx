"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSidebar } from './SidebarContext';
import { 
  LayoutDashboard, 
  Receipt, 
  Package, 
  Users,
  Building,
  Settings,
  Shield,
  Tag,
  History,
  X,
  ClipboardList,
  Ruler,
  Globe,
  QrCode,
  ChefHat,
  BarChart3,
  Wallet,
  Percent,
  Boxes,
  CreditCard
} from 'lucide-react';
import { getProductsAreaLabel } from '@/lib/productForm/businessTypeConfig';

export default function Sidebar({ user, tenant }: { user: any, tenant: any }) {
  const pathname = usePathname();
  const { isMobileOpen, closeMobile } = useSidebar();
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const productsAreaLabel = getProductsAreaLabel(tenant?.businessType);

  const hasManageUsers = user?.permissions?.includes('MANAGE_USERS');
  const hasViewReports = user?.permissions?.includes('VIEW_REPORTS');
  const hasViewProfit = user?.permissions?.includes('VIEW_PROFIT');
  const hasEditProduct = user?.permissions?.includes('EDIT_PRODUCT');
  const hasCreateBill = user?.permissions?.includes('CREATE_BILL');
  const isOwner = user?.role === 'ADMIN';

  type NavLink = { name: string, href: string, icon: any };
  // A section with no `title` renders with no header (used for Dashboard, which sits above every
  // group rather than inside one). Grouping here is what actually separates POS Billing/
  // Transactions from Website Builder — previously both sat in one flat, unheaded list, easy to
  // mistake as related just because they were adjacent.
  //
  // Links follow the permission the page's actions check (U4): a link the person can't use only
  // leads to a screen of failing buttons. This is navigation, not access control — every page and
  // action still checks for itself.
  let navSections: { title?: string, links: NavLink[] }[] = [];

  if (isSuperAdmin) {
    navSections = [
      { links: [{ name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }] },
      {
        title: 'Platform',
        links: [
          { name: 'Manage Tenants', href: '/tenants', icon: Building },
          { name: 'Subscription Plans', href: '/admin/plans', icon: ClipboardList },
          { name: 'Discount Coupons', href: '/admin/coupons', icon: Tag },
          { name: 'System Audit Logs', href: '/admin/audit-logs', icon: History },
          { name: 'Global Users', href: '/users', icon: Users },
          { name: 'Platform Settings', href: '/settings', icon: Settings },
        ],
      },
    ];
  } else {
    const salesLinks: NavLink[] = [
      ...(hasCreateBill ? [{ name: 'Billing', href: '/billing', icon: Receipt }] : []),
      { name: 'Transactions', href: '/transactions', icon: History },
      { name: 'Customers', href: '/customers', icon: Users },
      { name: 'Order Requests', href: '/orders', icon: ClipboardList },
      ...(tenant?.businessType === 'CAFE' ? [{ name: 'Kitchen Queue', href: '/kitchen', icon: ChefHat }] : []),
    ];

    const catalogLinks: NavLink[] = [
      { name: productsAreaLabel, href: '/products', icon: Package },
      ...(hasEditProduct
        ? [
            { name: 'Base Units', href: '/products/units', icon: Ruler },
            { name: 'Bulk Inventory', href: '/inventory', icon: Boxes },
          ]
        : []),
      { name: 'Barcode Labels', href: '/barcodes', icon: Tag },
      ...(hasEditProduct ? [{ name: 'Discounts & Coupons', href: '/discounts', icon: Percent }] : []),
    ];

    const storefrontLinks: NavLink[] = [];
    if (user?.role === 'ADMIN') {
      storefrontLinks.push({ name: 'Website Builder', href: '/website-builder', icon: Globe });
      if (tenant?.businessType === 'CAFE') {
        storefrontLinks.push({ name: 'Tables & QR', href: '/tables', icon: QrCode });
      }
    }

    const insightsLinks: NavLink[] = [];
    if (hasViewReports) {
      insightsLinks.push({ name: 'Reports', href: '/reports', icon: BarChart3 });
    }
    if (hasViewProfit) {
      insightsLinks.push({ name: 'Expenses', href: '/expenses', icon: Wallet });
    }

    const teamLinks: NavLink[] = [];
    if (hasManageUsers) {
      teamLinks.push({ name: 'Team Members', href: '/users', icon: Users });
      teamLinks.push({ name: 'Roles', href: '/roles', icon: Shield });
    }

    const accountLinks: NavLink[] = [
      ...(isOwner ? [{ name: 'Billing & Subscriptions', href: '/settings/billing', icon: CreditCard }] : []),
      { name: 'Settings', href: '/settings', icon: Settings },
    ];

    navSections = [
      { links: [{ name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }] },
      { title: 'Sales', links: salesLinks },
      { title: 'Catalog', links: catalogLinks },
      ...(storefrontLinks.length > 0 ? [{ title: 'Storefront', links: storefrontLinks }] : []),
      ...(insightsLinks.length > 0 ? [{ title: 'Insights', links: insightsLinks }] : []),
      ...(teamLinks.length > 0 ? [{ title: 'Team', links: teamLinks }] : []),
      { title: 'Account', links: accountLinks },
    ];
  }

  // Highlight only the most specific match: /products/units must not also light up /products.
  const activeHref = navSections
    .flatMap((section) => section.links.map((link) => link.href))
    .filter((href) => pathname === href || pathname.startsWith(href + '/'))
    .sort((x, y) => y.length - x.length)[0];

  const sidebarContent = (
    <>
      {/* Tenant Branding */}
      <div className="h-16 flex items-center px-6 border-b border-gray-200">
        <div className="flex items-center gap-2 flex-1">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">
            {tenant?.name?.charAt(0) || 'S'}
          </div>
          <span className="font-semibold text-gray-900 truncate">
            {isSuperAdmin ? 'Superadmin System' : tenant?.name}
          </span>
        </div>
        {/* Close button on mobile */}
        <button onClick={closeMobile} className="lg:hidden p-1 text-gray-400 hover:text-gray-600" aria-label="Close sidebar">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3">
        <nav className="space-y-4">
          {navSections.map((section, sectionIdx) => (
            <div key={section.title || `section-${sectionIdx}`}>
              {section.title && (
                <p className="px-3 mb-1.5 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                  {section.title}
                </p>
              )}
              <div className="space-y-1">
                {section.links.map((link) => {
                  const isActive = link.href === activeHref;
                  const Icon = link.icon;

                  return (
                    <Link
                      key={link.name}
                      href={link.href}
                      onClick={closeMobile}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${isActive ? 'text-blue-700' : 'text-gray-400'}`} />
                      {link.name}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar. Below 1024px (phones and portrait tablets — the usual POS device) it is a
          drawer instead, so the 256px goes to the billing screen rather than to navigation. */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 bg-white border-r border-gray-200 h-full flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
            onClick={closeMobile}
          />
          {/* Drawer */}
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white shadow-2xl flex flex-col animate-slide-in-left transition-opacity">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
