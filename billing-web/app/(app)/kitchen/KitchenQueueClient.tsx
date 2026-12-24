"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Clock, Flame, CheckCircle2, Utensils, Globe, RefreshCw, AlertCircle, Banknote, Smartphone, CreditCard, type LucideIcon } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/ui/cn";
import { statusStyle } from "@/lib/ui/status";

interface KitchenTicket {
  id: string;
  source: "online" | "pos";
  displayId: string;
  status: "ACCEPTED" | "PREPARING" | "READY";
  tableLabel: string | null;
  orderType: string | null;
  customerName: string;
  notes: string | null;
  items: { name: string; quantity: number; comboComponents?: { name: string; variantName: string | null; quantity: number }[] }[];
  createdAt: string;
}

const POLL_INTERVAL_MS = 10000;

const COLUMNS: { status: KitchenTicket["status"]; label: string; icon: LucideIcon; nextIcon: LucideIcon; nextLabel: string; dot: string; empty: string }[] = [
  { status: "ACCEPTED", label: "New", icon: Clock, nextIcon: Flame, nextLabel: "Start preparing", dot: "bg-amber-500", empty: "No new tickets" },
  { status: "PREPARING", label: "Preparing", icon: Flame, nextIcon: CheckCircle2, nextLabel: "Mark ready", dot: "bg-primary-500", empty: "Nothing on the stove" },
  { status: "READY", label: "Ready", icon: CheckCircle2, nextIcon: CheckCircle2, nextLabel: "Complete", dot: "bg-emerald-500", empty: "Nothing waiting to be served" },
];

const PAYMENT_METHODS: { value: "CASH" | "UPI" | "CARD"; label: string; icon: LucideIcon }[] = [
  { value: "CASH", label: "Cash", icon: Banknote },
  { value: "UPI", label: "UPI", icon: Smartphone },
  { value: "CARD", label: "Card", icon: CreditCard },
];

function ageMinutes(createdAt: string) {
  return Math.max(0, Math.round((Date.now() - new Date(createdAt).getTime()) / 60000));
}

// The wait-time chip turns amber at 10 minutes and red at 20, so a ticket that has been sitting is
// visible across the room. Display only: nothing about the order changes.
function elapsed(createdAt: string) {
  const mins = ageMinutes(createdAt);
  return mins < 1 ? "just now" : `${mins} min`;
}

// Short two-tone beep via WebAudio — no audio file asset needed, so there's nothing to fail to
// load. Best-effort only: browsers block audio before any user interaction with the page, which
// is an acceptable tradeoff for a kitchen display that's already been touched/loaded for a shift.
function playNewOrderChime() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1108].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.16);
    });
  } catch {
    // Audio isn't essential to the workflow — the ticket still appears either way.
  }
}

export default function KitchenQueueClient() {
  const { addToast } = useToast();
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [mobileColumn, setMobileColumn] = useState<KitchenTicket["status"]>("ACCEPTED");
  const [, forceTick] = useState(0);
  const knownIds = useRef<Set<string> | null>(null);
  const [newTicketIds, setNewTicketIds] = useState<Set<string>>(new Set());
  // The API returns the oldest ~150 active tickets per source; anything beyond is counted here so
  // a backlog is visible instead of silently missing.
  const [hiddenCount, setHiddenCount] = useState(0);

  const fetchTickets = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/tenant/kitchen");
      if (!res.ok) throw new Error("Failed to load kitchen tickets");
      const data = await res.json();
      const nextTickets: KitchenTicket[] = data.tickets || [];
      setHiddenCount(Number(data.hiddenCount) || 0);

      // Diff against the previous poll (not the first load) to detect genuinely new tickets, so
      // the kitchen gets an audible/visual nudge instead of having to keep staring at the screen.
      if (knownIds.current) {
        const arrived = nextTickets.filter((t) => t.status === "ACCEPTED" && !knownIds.current!.has(t.id));
        if (arrived.length > 0) {
          playNewOrderChime();
          setNewTicketIds((prev) => new Set([...prev, ...arrived.map((t) => t.id)]));
          setTimeout(() => {
            setNewTicketIds((prev) => {
              const next = new Set(prev);
              arrived.forEach((t) => next.delete(t.id));
              return next;
            });
          }, 8000);
        }
      }
      knownIds.current = new Set(nextTickets.map((t) => t.id));

      setTickets(nextTickets);
      setFetchError(false);
    } catch (error) {
      console.error("Failed to fetch kitchen tickets:", error);
      if (!silent) setFetchError(true);
    }
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);
  useEffect(() => {
    const interval = setInterval(() => fetchTickets(true), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchTickets]);
  // Re-render every 30s so "Xm ago" labels stay fresh without needing a full refetch.
  useEffect(() => {
    const t = setInterval(() => forceTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // paymentMethod is only sent when completing an online order — that's the moment the customer
  // pays at the counter, and the server records it as the sale's payment (POS tickets were
  // already paid at billing time).
  const advance = async (ticket: KitchenTicket, paymentMethod?: string) => {
    setProcessingId(ticket.id);
    const [kind, uuid] = ticket.id.split(":");
    try {
      let res: Response;
      if (kind === "order") {
        const action = ticket.status === "ACCEPTED" ? "START_PREPARING" : ticket.status === "PREPARING" ? "MARK_READY" : "COMPLETE";
        res = await fetch(`/api/tenant/orders/${uuid}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...(action === "COMPLETE" ? { paymentMethod } : {}) }),
        });
      } else {
        res = await fetch(`/api/tenant/kitchen/transaction/${uuid}`, { method: "PATCH" });
      }
      if (res.ok) {
        setTickets((prev) => prev.filter((t) => t.id !== ticket.id));
        fetchTickets(true);
      } else {
        const data = await res.json().catch(() => ({}));
        addToast("error", data.error || "Failed to update the ticket. Please try again.");
      }
    } catch (error) {
      console.error("Failed to advance ticket:", error);
      addToast("error", "Failed to update the ticket. Please try again.");
    }
    setProcessingId(null);
  };

  const counts = Object.fromEntries(COLUMNS.map((c) => [c.status, tickets.filter((t) => t.status === c.status).length])) as Record<KitchenTicket["status"], number>;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Kitchen"
        description="Accepted online orders and POS tickets sent to the kitchen. Updates every 10 seconds, with a chime for new tickets."
        actions={
          <Button variant="outline" size="sm" onClick={() => fetchTickets()} disabled={loading} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>
            Refresh
          </Button>
        }
      />

      {hiddenCount > 0 && (
        <p className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Showing the oldest tickets first. {hiddenCount} more are waiting: complete or cancel old orders to clear the backlog.
        </p>
      )}

      {loading ? (
        <div role="status" aria-label="Loading tickets" className="grid gap-4 md:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.status} className="space-y-3 rounded-2xl bg-gray-100/70 p-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-40 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <Card>
          <EmptyState
            icon={<AlertCircle className="h-6 w-6 text-red-500" aria-hidden />}
            title="Couldn't load the kitchen queue"
            description="Check your internet connection and try again."
            action={<Button onClick={() => fetchTickets()} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>Try again</Button>}
          />
        </Card>
      ) : (
        <>
          {/* On a phone, one column at a time; from tablet width up, all three side by side. */}
          <div role="tablist" aria-label="Ticket stage" className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 md:hidden">
            {COLUMNS.map((col) => (
              <button
                key={col.status}
                role="tab"
                aria-selected={mobileColumn === col.status}
                onClick={() => setMobileColumn(col.status)}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors",
                  mobileColumn === col.status ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"
                )}
              >
                {col.label}
                <span className="rounded-full bg-gray-200/80 px-1.5 text-xs font-semibold leading-5 tabular-nums text-gray-700">{counts[col.status]}</span>
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {COLUMNS.map((col) => {
              const colTickets = tickets.filter((t) => t.status === col.status);
              return (
                <section
                  key={col.status}
                  aria-label={`${col.label} tickets`}
                  className={cn("min-h-[220px] flex-col rounded-2xl bg-gray-100/70 p-3", mobileColumn === col.status ? "flex" : "hidden md:flex")}
                >
                  <div className="mb-3 flex items-center gap-2 px-1">
                    <span className={cn("h-2.5 w-2.5 rounded-full", col.dot)} aria-hidden />
                    <h2 className="text-sm font-semibold text-gray-900">{col.label}</h2>
                    <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-gray-600 ring-1 ring-inset ring-gray-200">
                      {colTickets.length}
                    </span>
                  </div>

                  {colTickets.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 px-4 py-10 text-center">
                      <col.icon className="mb-2 h-5 w-5 text-gray-400" aria-hidden />
                      <p className="text-sm text-gray-500">{col.empty}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {colTickets.map((ticket) => {
                        const minutes = ageMinutes(ticket.createdAt);
                        const busy = processingId === ticket.id;
                        const isNew = newTicketIds.has(ticket.id);
                        return (
                          <article
                            key={ticket.id}
                            className={cn(
                              "rounded-xl border bg-white p-4 shadow-card transition-shadow",
                              isNew ? "border-amber-300 ring-2 ring-amber-200" : "border-gray-200/80"
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="truncate text-base font-semibold text-gray-900">{ticket.customerName}</h3>
                                  {isNew && <Badge tone="warning" dot>New</Badge>}
                                </div>
                                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                                  {ticket.source === "online" ? <Globe className="h-3 w-3" aria-hidden /> : <Utensils className="h-3 w-3" aria-hidden />}
                                  {ticket.source === "online" ? "Online order" : "POS bill"}
                                  <span className="font-mono">#{ticket.displayId}</span>
                                </p>
                              </div>
                              <time
                                dateTime={ticket.createdAt}
                                title={new Date(ticket.createdAt).toLocaleString()}
                                className={cn(
                                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                                  minutes >= 20 ? "bg-red-50 text-red-700" : minutes >= 10 ? "bg-amber-50 text-amber-800" : "bg-gray-100 text-gray-600"
                                )}
                              >
                                <Clock className="h-3 w-3" aria-hidden />
                                {elapsed(ticket.createdAt)}
                              </time>
                            </div>

                            {(ticket.tableLabel || (ticket.orderType && ticket.orderType !== "DINE_IN")) && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {ticket.tableLabel && <Badge tone="primary">{ticket.tableLabel}</Badge>}
                                {ticket.orderType && ticket.orderType !== "DINE_IN" && <Badge>{statusStyle(ticket.orderType).label}</Badge>}
                              </div>
                            )}

                            {/* Items are the point of a kitchen ticket, so they get the biggest text on the card. */}
                            <ul className="mt-3 space-y-1.5 border-t border-gray-100 pt-3">
                              {ticket.items.map((item, idx) => (
                                <li key={idx} className="text-[15px] leading-snug text-gray-900">
                                  <span className="mr-1.5 inline-block min-w-[2ch] font-bold tabular-nums">{item.quantity}×</span>
                                  {item.name}
                                  {item.comboComponents && item.comboComponents.length > 0 && (
                                    <ul className="mt-0.5 space-y-0.5 pl-7 text-sm text-gray-500">
                                      {item.comboComponents.map((c, cIdx) => (
                                        <li key={cIdx}>
                                          {c.quantity}× {c.name}
                                          {c.variantName ? ` (${c.variantName})` : ""}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              ))}
                            </ul>

                            {ticket.notes && (
                              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                <span className="font-semibold">Note:</span> {ticket.notes}
                              </p>
                            )}

                            <div className="mt-4">
                              {ticket.source === "online" && ticket.status === "READY" ? (
                                <>
                                  <p className="mb-1.5 text-xs font-medium text-gray-500">{busy ? "Updating…" : "Collect payment to complete"}</p>
                                  <div className="grid grid-cols-3 gap-2">
                                    {PAYMENT_METHODS.map((m) => (
                                      <Button key={m.value} size="md" variant="secondary" onClick={() => advance(ticket, m.value)} disabled={busy} icon={<m.icon className="h-4 w-4" aria-hidden />}>
                                        {m.label}
                                      </Button>
                                    ))}
                                  </div>
                                </>
                              ) : (
                                <Button size="lg" className="w-full" onClick={() => advance(ticket)} loading={busy} icon={<col.nextIcon className="h-4 w-4" aria-hidden />}>
                                  {busy ? "Updating…" : col.nextLabel}
                                </Button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
