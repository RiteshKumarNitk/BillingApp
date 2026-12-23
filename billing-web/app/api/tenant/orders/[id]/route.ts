import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import prisma from "@/lib/prisma";
import { sendPushNotification } from "@/lib/push-notifications";
import { deductOrderStock, OrderStockError } from "@/lib/orders/orderStock";
import { loyaltyPointsFor } from "@/lib/loyalty";

// Thrown when an order can't be completed because a managed-stock item doesn't have enough
// stock left. Rolled back (thrown inside the $transaction) so the order stays READY and the
// kitchen can deal with it instead of silently over-selling negative stock.
class OrderCompletionError extends Error {}

const ORDER_PAYMENT_METHODS = ["CASH", "UPI", "CARD"];

// Orders that never reached the kitchen or produced an invoice; anything else must be cancelled.
const DELETABLE_ORDER_STATUSES = ["PENDING", "ON_HOLD", "REJECTED", "CANCELLED"];

// Order lifecycle: PENDING -> (ACCEPT | HOLD | REJECT). ACCEPTED orders then move through the
// Kitchen Queue (Phase 9): ACCEPTED -> PREPARING -> READY -> COMPLETE (this last step is where the
// Transaction/invoice is actually created — moved out of ACCEPT so "we're making it" and "it's
// billed" are no longer the same action, which is what a real kitchen stage needs). CANCEL is
// reachable from anything not yet COMPLETED/REJECTED.
const TRANSITIONS: Record<string, { from: string[]; to: string; notify?: { type: string; title: string; message: (order: any, tenantName: string) => string } }> = {
  ACCEPT: {
    from: ["PENDING", "ON_HOLD"],
    to: "ACCEPTED",
    notify: {
      type: "ORDER_APPROVED",
      title: "Order Accepted!",
      message: (order, tenantName) => `${tenantName} has accepted your order #${order.id.slice(0, 8)}. Total: ₹${order.netAmount.toFixed(2)}.`,
    },
  },
  HOLD: {
    from: ["PENDING"],
    to: "ON_HOLD",
  },
  REJECT: {
    from: ["PENDING", "ON_HOLD"],
    to: "REJECTED",
    notify: {
      type: "ORDER_REJECTED",
      title: "Order Rejected",
      message: (order, tenantName) => `${tenantName} has rejected your order #${order.id.slice(0, 8)}. Total: ₹${order.netAmount.toFixed(2)}.`,
    },
  },
  START_PREPARING: {
    from: ["ACCEPTED"],
    to: "PREPARING",
    notify: {
      type: "ORDER_STATUS",
      title: "Being Prepared",
      message: (order, tenantName) => `${tenantName} is preparing your order #${order.id.slice(0, 8)}.`,
    },
  },
  MARK_READY: {
    from: ["PREPARING"],
    to: "READY",
    notify: {
      type: "ORDER_STATUS",
      title: "Order Ready!",
      message: (order, tenantName) => `Your order #${order.id.slice(0, 8)} from ${tenantName} is ready.`,
    },
  },
  CANCEL: {
    from: ["PENDING", "ON_HOLD", "ACCEPTED", "PREPARING", "READY"],
    to: "CANCELLED",
    notify: {
      type: "ORDER_STATUS",
      title: "Order Cancelled",
      message: (order, tenantName) => `${tenantName} has cancelled your order #${order.id.slice(0, 8)}.`,
    },
  },
};

// PATCH: advance an order through its lifecycle
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { action, paymentMethod } = await request.json();

    const tenant = await prisma.tenant.findUnique({
      where: { id: session.user.tenantId },
      select: { name: true },
    });
    const tenantName = tenant?.name || "The store";

    if (action === "COMPLETE") {
      // B1: online orders are paid at the counter on pickup/serve, so completing one must record
      // how — otherwise the sale lands as paymentMethod "PENDING" with no TransactionPayment row
      // and every payment-method report undercounts online revenue.
      if (!ORDER_PAYMENT_METHODS.includes(paymentMethod)) {
        return NextResponse.json({ error: "Select how the customer paid (CASH, UPI or CARD)" }, { status: 400 });
      }

      const order = await prisma.orderRequest.findFirst({
        where: { id, tenantId: session.user.tenantId, status: "READY" },
        include: { items: true, customerAccount: true, customer: true, table: true },
      });
      if (!order) {
        return NextResponse.json({ error: "Order not found or not ready to complete" }, { status: 404 });
      }

      // Cost snapshot for profit reports (lines used to be written with purchasePrice 0, so every
      // online sale showed as 100% margin).
      const costProducts = await prisma.product.findMany({
        where: { id: { in: order.items.map((i) => i.productId) }, tenantId: session.user.tenantId },
        select: { id: true, purchasePrice: true },
      });
      const costById = new Map(costProducts.map((p) => [p.id, p.purchasePrice]));

      const transaction = await prisma.$transaction(async (tx) => {
        // Atomic claim: the READY check above ran outside this transaction, so two clicks (or two
        // kitchen screens) could both pass it and each create an invoice. Only the request whose
        // compare-and-set flips READY → COMPLETED proceeds; the other gets a 409.
        const claimed = await tx.orderRequest.updateMany({
          where: { id, tenantId: session.user.tenantId, status: "READY" },
          data: { status: "COMPLETED" },
        });
        if (claimed.count === 0) {
          throw new OrderCompletionError("This order was already completed or changed by someone else");
        }

        let stockLines;
        try {
          stockLines = await deductOrderStock(tx, session.user.tenantId, order.items);
        } catch (e) {
          if (e instanceof OrderStockError) throw new OrderCompletionError(`${e.message} — can't complete this order yet`);
          throw e;
        }

        const txn = await tx.transaction.create({
          data: {
            tenantId: session.user.tenantId,
            userId: session.user.id,
            status: "COMPLETED",
            totalAmount: order.totalAmount,
            discount: 0,
            discountType: "PERCENTAGE",
            // The order's auto-applied discount (already reflected in netAmount) — recorded so the
            // invoice and reports show it instead of an unexplained gap between total and net.
            couponDiscountAmount: order.discountAmount,
            // Recorded on the sale so a later invoice edit computes the loyalty delta from the real value
            // (it read 0 before, and would have credited these points a second time).
            loyaltyPointsEarned: order.customerId ? loyaltyPointsFor(order.netAmount) : 0,
            taxAmount: order.taxAmount,
            netAmount: order.netAmount,
            paymentMethod,
            amountReceived: order.netAmount,
            changeAmount: 0,
            payments: { create: [{ method: paymentMethod, amount: order.netAmount }] },
            customerId: order.customerId,
            customerName: order.customerAccount?.name || order.guestName || "Customer",
            customerPhone: order.customerAccount?.phone || order.guestPhone || null,
            tableNumber: order.table?.label || null,
            orderType: order.orderType,
            notes: `Online order #${order.id.slice(0, 8)}${order.guestName ? " (Guest)" : ""}`,
            items: {
              create: order.items.map((item: any, idx: number) => ({
                productId: item.productId,
                name: item.name,
                barcode: item.barcode,
                purchasePrice: costById.get(item.productId) ?? 0,
                mrp: item.salePrice,
                salePrice: item.salePrice,
                quantity: item.quantity,
                itemTotal: item.itemTotal,
                // Recorded so an invoice edit/void reverses the same stock row this sale deducted.
                productType: stockLines[idx]?.productType ?? null,
                variantId: stockLines[idx]?.variantId ?? null,
                ...(item.comboComponents ? { comboComponents: item.comboComponents } : {}),
              })),
            },
          },
          include: { items: true },
        });

        if (order.customerId) {
          await tx.customer.update({
            where: { id: order.customerId },
            data: {
              totalSpent: { increment: order.netAmount },
              lastPurchaseDate: new Date(),
              loyaltyPoints: { increment: loyaltyPointsFor(order.netAmount) },
            },
          });
        }

        await tx.orderRequest.update({
          where: { id },
          data: { status: "COMPLETED", transactionId: txn.id },
        });

        if (order.customerAccountId) {
          await tx.notification.create({
            data: {
              type: "ORDER_APPROVED",
              title: "Order Completed!",
              message: `Your order #${id.slice(0, 8)} from ${tenantName} is complete. Total: ₹${order.netAmount.toFixed(2)}.`,
              orderId: id,
              tenantId: session.user.tenantId,
              customerAccountId: order.customerAccountId,
              customerId: order.customerId || null,
            },
          });
        }

        return txn;
      });

      if (order.customerAccountId) {
        sendPushNotification(
          order.customerAccountId,
          "Order Completed!",
          `Your order #${id.slice(0, 8)} from ${tenantName} is complete. Total: ₹${order.netAmount.toFixed(2)}.`,
          { type: "ORDER_STATUS", orderId: id, status: "COMPLETED" }
        ).catch(() => {});
      }

      return NextResponse.json({ message: "Order completed and invoice generated", transaction });
    }

    const transition = TRANSITIONS[action];
    if (!transition) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const order = await prisma.orderRequest.findFirst({
      where: { id, tenantId: session.user.tenantId, status: { in: transition.from } },
      include: { items: true, customerAccount: true, customer: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found or not in a valid state for this action" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Compare-and-set: the state check above ran outside this transaction, so concurrent actions
      // (e.g. Cancel racing Complete) could both "win". Only a row still in an allowed `from`
      // state transitions; otherwise 409.
      const moved = await tx.orderRequest.updateMany({
        where: { id, tenantId: session.user.tenantId, status: { in: transition.from } },
        data: { status: transition.to },
      });
      if (moved.count === 0) {
        throw new OrderCompletionError("This order was changed by someone else — refresh and try again");
      }

      // Guest orders (no CustomerAccount) have no in-app notification/push target.
      if (transition.notify && order.customerAccountId) {
        await tx.notification.create({
          data: {
            type: transition.notify.type,
            title: transition.notify.title,
            message: transition.notify.message(order, tenantName),
            orderId: id,
            tenantId: session.user.tenantId,
            customerAccountId: order.customerAccountId,
            customerId: order.customerId || null,
          },
        });
      }
    });

    if (transition.notify && order.customerAccountId) {
      sendPushNotification(
        order.customerAccountId,
        transition.notify.title,
        transition.notify.message(order, tenantName),
        { type: "ORDER_STATUS", orderId: id, status: transition.to }
      ).catch(() => {});
    }

    return NextResponse.json({ message: `Order ${transition.to.toLowerCase()}` });
  } catch (error) {
    if (error instanceof OrderCompletionError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Error processing order:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// DELETE: tenant removes an order (used for stray/duplicate requests, distinct from REJECT which
// notifies the customer)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;
    const tenantId = session.user.tenantId;
    const order = await prisma.orderRequest.findFirst({ where: { id, tenantId }, select: { id: true, status: true } });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    // Only orders that never reached the kitchen or the books can be removed. Accepted / in-progress
    // / completed orders carry stock and invoice history (M6) — those must be cancelled instead.
    if (!DELETABLE_ORDER_STATUSES.includes(order.status)) {
      return NextResponse.json(
        { error: `A ${order.status.toLowerCase()} order can't be deleted. Cancel it instead.` },
        { status: 409 }
      );
    }
    // Compare-and-set: the status is re-checked inside the delete so an order accepted between the
    // read above and this write is never removed. Items go with it (onDelete: Cascade).
    const removed = await prisma.orderRequest.deleteMany({
      where: { id, tenantId, status: { in: DELETABLE_ORDER_STATUSES }, transactionId: null },
    });
    if (removed.count === 0) {
      return NextResponse.json({ error: "The order changed while deleting. Refresh and try again." }, { status: 409 });
    }
    return NextResponse.json({ message: "Order deleted" });
  } catch (error) {
    console.error("Error deleting order:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
