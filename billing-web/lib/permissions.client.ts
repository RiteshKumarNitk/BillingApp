export const PERMISSIONS = {
  CREATE_PRODUCT: "CREATE_PRODUCT",
  EDIT_PRODUCT: "EDIT_PRODUCT",
  DELETE_PRODUCT: "DELETE_PRODUCT",
  VIEW_REPORTS: "VIEW_REPORTS",
  CREATE_BILL: "CREATE_BILL",
  MANAGE_USERS: "MANAGE_USERS",
  VIEW_PROFIT: "VIEW_PROFIT",
  OVERRIDE_PRICE: "OVERRIDE_PRICE",
  // Invoice Edit: routine same-day corrections need only this; an invoice from a prior day also
  // needs REOPEN_OLD_TRANSACTION (see app/api/transactions/[id]/route.ts's PUT handler).
  EDIT_TRANSACTION: "EDIT_TRANSACTION",
  REOPEN_OLD_TRANSACTION: "REOPEN_OLD_TRANSACTION",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export function hasClientPermission(session: any, permission: Permission): boolean {
  if (!session?.user) {
    return false;
  }

  if (session.user.role === "SUPERADMIN") {
    return true;
  }

  const userPermissions = session.user.permissions || [];
  return userPermissions.includes(permission);
}

/**
 * How permissions are shown to cafe owners: grouped by area, each with a plain-language label and
 * a one-line description of what it unlocks. The descriptions follow what the code actually
 * checks (grep the permission name to confirm before changing one). Every key of PERMISSIONS must
 * appear exactly once; tests/unit/permissions.test.ts enforces that.
 */
export const PERMISSION_GROUPS: {
  title: string;
  items: { key: Permission; label: string; description: string }[];
}[] = [
  {
    title: "Billing",
    items: [
      { key: "CREATE_BILL", label: "Create bills", description: "Use the POS to ring up sales." },
      { key: "OVERRIDE_PRICE", label: "Change prices on a bill", description: "Edit an item's price while billing." },
      { key: "EDIT_TRANSACTION", label: "Edit today's bills", description: "Correct a bill on the day it was made." },
      {
        key: "REOPEN_OLD_TRANSACTION",
        label: "Edit older bills",
        description: "Also correct bills from earlier days. Needs \u201cEdit today's bills\u201d too.",
      },
    ],
  },
  {
    title: "Menu & stock",
    items: [
      { key: "CREATE_PRODUCT", label: "Add menu items", description: "Create new items." },
      {
        key: "EDIT_PRODUCT",
        label: "Edit menu, stock & offers",
        description: "Change items and prices, update stock, units and discounts.",
      },
      { key: "DELETE_PRODUCT", label: "Delete menu items", description: "Remove items from the menu." },
    ],
  },
  {
    title: "Insights",
    items: [
      {
        key: "VIEW_REPORTS",
        label: "View reports & bills",
        description: "Reports, the bill history, customers and CSV exports.",
      },
      {
        key: "VIEW_PROFIT",
        label: "See costs, expenses & profit",
        description: "Purchase prices, the expenses page and profit figures.",
      },
    ],
  },
  {
    title: "Team & settings",
    items: [
      {
        key: "MANAGE_USERS",
        label: "Manage team & settings",
        description: "Add or remove team members, edit roles and business settings.",
      },
    ],
  },
];

const PERMISSION_LABELS: Record<string, string> = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])),
);

/** "Create bills" for CREATE_BILL; unknown keys fall back to "Some thing" from SOME_THING. */
export function permissionLabel(key: string): string {
  return PERMISSION_LABELS[key] ?? key.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
