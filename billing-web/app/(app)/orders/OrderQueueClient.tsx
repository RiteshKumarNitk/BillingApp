"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle, XCircle, Clock, ShoppingCart, Phone, PauseCircle, ChefHat, RefreshCw, AlertCircle, Ban } from "lucide-react";
import { formatDistanceStrict } from "date-fns";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/ui/cn";
import { rupees2 } from "@/lib/ui/format";
import { statusStyle } from "@/lib/ui/status";

const VALID_STATUS_TABS = ["PENDING", "ON_HOLD", "ACCEPTED", "COMPLETED", "REJECTED", "CANCELLED"];

interface OrderItem {
  id: string;
  name: string;
  salePrice: number;
  quantity: number;
  itemTotal: number;
}

interface Order {
  id: string;
  status: string;
  notes: string | null;
  totalAmount: number;
  taxAmount: number;
  netAmount: number;
  createdAt: string;
  customerAccount: { name: string; email: string; phone: string | null } | null;
  guestName: string | null;
  guestPhone: string | null;
  table: { label: string } | null;
  orderType: string | null;
  items: OrderItem[];
}

// New PENDING orders should surface without a manual refresh — polling is the pragmatic choice
// here since there's no websocket/SSE layer anywhere else in this codebase to build on.
const POLL_INTERVAL_MS = 15000;

export default function OrderQueueClient() {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status");
  const [orders, setOrders] = useState<Order[]>([]);
  // "Now" for wait times and "5 min ago", ticking every 30 s so they stay current between polls.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  // Lets a dashboard card ("Pending Orders" / "Completed Orders") land directly on that tab
  // instead of always opening to Pending.
  const [activeTab, setActiveTab] = useState(
    initialStatus && VALID_STATUS_TABS.includes(initialStatus) ? initialStatus : "PENDING"
  );
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<"ACCEPT" | "HOLD" | "REJECT" | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  // Once "Load more" has appended older pages, the background poll must not replace the list with
  // just the first page again (that would yank the older orders out from under the user) — it then
  // only refreshes the tab counts until the tab is reopened or refreshed manually.
  const loadedMoreRef = useRef(false);

  const fetchOrders = useCallback(async (status: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/tenant/orders?status=${status}`);
      if (!res.ok) throw new Error("Failed to load orders");
      const data = await res.json();
      setStatusCounts(data.statusCounts || {});
      if (!silent || !loadedMoreRef.current) {
        setOrders(data.orders || []);
        setNextCursor(data.nextCursor || null);
        loadedMoreRef.current = false;
      }
      setFetchError(false);
    } catch (error) {
      console.error("Failed to fetch orders:", error);
      if (!silent) setFetchError(true);
    }
    if (!silent) setLoading(false);
  }, []);

  const loadMore = async () => {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/tenant/orders?status=${activeTab}&cursor=${encodeURIComponent(nextCursor)}`);
      if (!res.ok) throw new Error("Failed to load more orders");
      const data = await res.json();
      loadedMoreRef.current = true;
      setOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...(data.orders || []).filter((o: Order) => !seen.has(o.id))];
      });
      setNextCursor(data.nextCursor || null);
    } catch (error) {
      console.error("Failed to load more orders:", error);
      addToast("error", "Couldn't load older orders. Please try again.");
    }
    setLoadingMore(false);
  };

  useEffect(() => {
    fetchOrders(activeTab);
  }, [activeTab, fetchOrders]);

  useEffect(() => {
    const interval = setInterval(() => fetchOrders(activeTabRef.current, true), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleAction = async (orderId: string, action: "ACCEPT" | "HOLD" | "REJECT") => {
    setProcessingId(orderId);
    setProcessingAction(action);
    try {
      const res = await fetch(`/api/tenant/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
        fetchOrders(activeTab, true);
      } else {
        const data = await res.json().catch(() => ({}));
        addToast("error", data.error || "Failed to update the order. Please try again.");
      }
    } catch (error) {
      console.error("Failed to process order:", error);
      addToast("error", "Failed to update the order. Please try again.");
    }
    setProcessingId(null);
    setProcessingAction(null);
  };

  // Rejecting can't be undone, so it asks first (Accept and Hold don't).
  const rejectOrder = async (order: Order, name: string) => {
    const ok = await confirm({
      title: "Reject this order?",
      message: `${name}'s order of ${rupees2(order.netAmount)} will be marked as rejected. This can't be undone.`,
      confirmLabel: "Reject order",
      tone: "danger",
    });
    if (ok) handleAction(order.id, "REJECT");
  };

  const tabs = [
    { key: "PENDING", label: "Pending", icon: Clock },
    { key: "ON_HOLD", label: "On hold", icon: PauseCircle },
    { key: "ACCEPTED", label: "Accepted", icon: ChefHat },
    { key: "COMPLETED", label: "Completed", icon: CheckCircle },
    { key: "REJECTED", label: "Rejected", icon: XCircle },
    // Customer-cancelled from the app (only possible before the cafe accepted).
    { key: "CANCELLED", label: "Cancelled", icon: Ban },
  ];

  const EMPTY: Record<string, { title: string; description: string }> = {
    PENDING: { title: "No new orders", description: "Orders customers place from your website or a table QR code appear here. This page checks for new ones every 15 seconds." },
    ON_HOLD: { title: "Nothing on hold", description: "Orders you put on hold wait here until you accept or reject them." },
    ACCEPTED: { title: "No accepted orders", description: "Orders you accept show here while the kitchen prepares them." },
    COMPLETED: { title: "No completed orders yet", description: "Finished orders are kept here for reference." },
    REJECTED: { title: "No rejected orders", description: "Orders you turn down are listed here." },
    CANCELLED: { title: "No cancelled orders", description: "Customers can cancel from the app only before you accept an order." },
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Orders"
        description="Online and table orders from your customers. New orders appear automatically."
        actions={
          <Button variant="outline" size="sm" onClick={() => fetchOrders(activeTab)} disabled={loading} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>
            Refresh
          </Button>
        }
      />

      {/* Status tabs: one row that scrolls sideways on a phone rather than wrapping. */}
      <div role="tablist" aria-label="Order status" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          const n = statusCounts[tab.key] || 0;
          const urgent = tab.key === "PENDING" && n > 0;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                active ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
              )}
            >
              <tab.icon className="h-4 w-4" aria-hidden />
              {tab.label}
              {n > 0 && (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-xs font-semibold leading-5 tabular-nums",
                    urgent ? "bg-amber-400 text-amber-950" : active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                  )}
                >
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div role="status" aria-label="Loading orders" className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-card">
              <div className="flex justify-between gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-6 w-20" />
              </div>
              <Skeleton className="mt-4 h-20 w-full rounded-xl" />
              <Skeleton className="mt-4 h-11 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <Card>
          <EmptyState
            icon={<AlertCircle className="h-6 w-6 text-red-500" aria-hidden />}
            title="Couldn't load orders"
            description="Check your internet connection and try again."
            action={<Button onClick={() => fetchOrders(activeTab)} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>Try again</Button>}
          />
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShoppingCart className="h-6 w-6" aria-hidden />}
            title={EMPTY[activeTab]?.title ?? "No orders"}
            description={EMPTY[activeTab]?.description}
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {orders.map((order) => {
              const name = order.customerAccount?.name || order.guestName || "Guest";
              const phone = order.customerAccount?.phone || order.guestPhone;
              const isGuest = !order.customerAccount;
              const busy = processingId === order.id;
              const created = new Date(order.createdAt);
              const waitingMinutes = (now - created.getTime()) / 60000;
              const waitingLong = (order.status === "PENDING" || order.status === "ON_HOLD") && waitingMinutes >= 10;
              const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
              return (
                <article
                  key={order.id}
                  className={cn(
                    "flex flex-col rounded-2xl border bg-white p-5 shadow-card",
                    order.status === "PENDING" ? "border-amber-300" : "border-gray-200/80"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-semibold text-gray-900">{name}</h2>
                        {isGuest && order.guestName && <Badge>Guest</Badge>}
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                        <span className="font-mono">#{order.id.slice(0, 8)}</span>
                        <time
                          dateTime={order.createdAt}
                          title={created.toLocaleString()}
                          className={cn("inline-flex items-center gap-1", waitingLong && "font-semibold text-amber-700")}
                        >
                          <Clock className="h-3 w-3" aria-hidden />
                          {formatDistanceStrict(created, now, { addSuffix: true })}
                        </time>
                        {phone && (
                          <a href={`tel:${phone}`} className="inline-flex items-center gap-1 hover:text-gray-800">
                            <Phone className="h-3 w-3" aria-hidden />
                            {phone}
                          </a>
                        )}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-semibold tabular-nums text-gray-900">{rupees2(order.netAmount)}</p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {order.table && <Badge tone="primary">{order.table.label}</Badge>}
                    {order.orderType && order.orderType !== "DINE_IN" && <Badge>{statusStyle(order.orderType).label}</Badge>}
                    <Badge>{itemCount} {itemCount === 1 ? "item" : "items"}</Badge>
                  </div>

                  <ul className="mt-3 divide-y divide-gray-200/70 rounded-xl bg-gray-50 px-3">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                        <span className="min-w-0 text-gray-700">
                          <span className="font-semibold tabular-nums text-gray-900">{item.quantity}×</span> {item.name}
                        </span>
                        <span className="shrink-0 tabular-nums text-gray-900">{rupees2(item.itemTotal)}</span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      <span className="font-semibold">Note:</span> {order.notes}
                    </p>
                  )}

                  {(order.status === "PENDING" || order.status === "ON_HOLD") && (
                    <div className="mt-auto grid grid-cols-2 gap-2 pt-4 sm:flex">
                      <Button
                        size="lg"
                        className={cn("sm:flex-1", order.status === "PENDING" && "col-span-2")}
                        onClick={() => handleAction(order.id, "ACCEPT")}
                        disabled={busy}
                        loading={busy && processingAction === "ACCEPT"}
                        icon={<CheckCircle className="h-4 w-4" aria-hidden />}
                      >
                        Accept
                      </Button>
                      {order.status === "PENDING" && (
                        <Button
                          size="lg"
                          variant="outline"
                          onClick={() => handleAction(order.id, "HOLD")}
                          disabled={busy}
                          loading={busy && processingAction === "HOLD"}
                          icon={<PauseCircle className="h-4 w-4" aria-hidden />}
                        >
                          Hold
                        </Button>
                      )}
                      <Button
                        size="lg"
                        variant="dangerSoft"
                        onClick={() => rejectOrder(order, name)}
                        disabled={busy}
                        loading={busy && processingAction === "REJECT"}
                        icon={<XCircle className="h-4 w-4" aria-hidden />}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                  {order.status === "ACCEPTED" && (
                    <p className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-gray-500">
                      <ChefHat className="h-3.5 w-3.5" aria-hidden /> In the kitchen queue. Track preparation and completion from there.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {nextCursor && (
            <Button variant="outline" className="mt-4 w-full" onClick={loadMore} loading={loadingMore}>
              {loadingMore ? "Loading…" : "Load older orders"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
