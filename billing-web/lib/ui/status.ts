// One place that decides how a status looks, so "Pending" is the same amber chip on Orders,
// Kitchen, Transactions and the superadmin screens. Labels are plain words, not enum names.
export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

const MAP: Record<string, { tone: Tone; label: string }> = {
  // orders / kitchen
  PENDING: { tone: "warning", label: "Pending" },
  NEW: { tone: "warning", label: "New" },
  ON_HOLD: { tone: "neutral", label: "On hold" },
  ACCEPTED: { tone: "info", label: "Accepted" },
  PREPARING: { tone: "primary", label: "Preparing" },
  READY: { tone: "success", label: "Ready" },
  SERVED: { tone: "success", label: "Served" },
  COMPLETED: { tone: "success", label: "Completed" },
  REJECTED: { tone: "danger", label: "Rejected" },
  CANCELLED: { tone: "danger", label: "Cancelled" },
  // money
  PAID: { tone: "success", label: "Paid" },
  UNPAID: { tone: "danger", label: "Unpaid" },
  FAILED: { tone: "danger", label: "Failed" },
  REFUNDED: { tone: "neutral", label: "Refunded" },
  // subscriptions / tenants
  ACTIVE: { tone: "success", label: "Active" },
  TRIAL: { tone: "info", label: "Trial" },
  PAST_DUE: { tone: "warning", label: "Past due" },
  EXPIRED: { tone: "neutral", label: "Expired" },
  SUSPENDED: { tone: "danger", label: "Suspended" },
  INACTIVE: { tone: "neutral", label: "Inactive" },
  AVAILABLE: { tone: "success", label: "Available" },
  OCCUPIED: { tone: "warning", label: "Occupied" },
};

export function statusStyle(status: string | null | undefined): { tone: Tone; label: string } {
  const key = (status ?? "").toUpperCase();
  return MAP[key] ?? { tone: "neutral", label: key ? key.charAt(0) + key.slice(1).toLowerCase().replace(/_/g, " ") : "—" };
}
