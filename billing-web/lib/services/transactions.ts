import prisma from "@/lib/prisma";
import type { Prisma } from "../../generated/prisma";
import { checkFeatureLimit } from "@/lib/subscription";
import { findOrCreateCustomerByPhone } from "@/lib/customers";
import { getTenantTimeZone, isSameDayInTz } from "@/lib/tenantTime";
import { LOYALTY_POINT_VALUE, loyaltyPointsFor } from "@/lib/loyalty";
import { computeBillTotals } from "@/lib/billing/totals";

export class TransactionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// Loyalty rules live in lib/loyalty.ts (shared with online-order completion and the app).

interface SelectedAddOnInput {
  id?: string;
  name: string;
  price: number | string;
}

interface CreateTransactionItemInput {
  productId: string;
  quantity: number | string;
  salePrice: number | string;
  discountAmount?: number | string;
  variantId?: string | null;
  batchId?: string | null;
  serialId?: string | null;
  titleOverride?: string;
  name?: string;
  purchasePrice?: number | string;
  mrp?: number | string;
  productType?: string;
  barcode?: string;
  // Cafe: add-ons selected for this line item (e.g. "Extra Shot"). Validated against the
  // product's real ProductAddOn rows and folded into the price-override check below.
  selectedAddOns?: SelectedAddOnInput[];
}

interface PaymentInput {
  method: string;
  amount: number | string;
}

interface CreateTransactionParams {
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
  items: CreateTransactionItemInput[];
  discount?: number | string;
  taxAmount?: number | string;
  paymentMethod?: string | null;
  amountReceived?: number | string | null;
  changeAmount?: number | string | null;
  payments?: PaymentInput[] | null;
  customerId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  notes?: string | null;
  couponCode?: string | null;
  loyaltyPointsRedeemed?: number | string | null;
  // Cafe POS. Nullable/ignored by every other business type.
  tableNumber?: string | null;
  orderType?: string | null;
  // Client-generated per checkout attempt, resent on retries — see Transaction.idempotencyKey.
  idempotencyKey?: string | null;
}

function parseOptionalAmount(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

export async function createTransaction(params: CreateTransactionParams) {
  const key = params.idempotencyKey ?? null;
  if (key !== null && !IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new TransactionError("Invalid idempotency key", 400);
  }

  // A retry of a checkout that already succeeded returns the original sale instead of selling
  // (and decrementing stock) twice.
  if (key) {
    const existing = await findTransactionByIdempotencyKey(params.tenantId, key);
    if (existing) return existing;
  }

  const plan = await buildTransactionPlan(params);
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await executeTransactionPlan(tx, plan);
      if (!key) return created;
      // Claimed inside the same DB transaction: if a concurrent request with the same key commits
      // first, this update hits the unique index and the whole sale (stock, loyalty, payments)
      // rolls back — exactly one of the two survives.
      return tx.transaction.update({
        where: { id: created.id },
        data: { idempotencyKey: key },
        include: { items: true, payments: true },
      });
    });
  } catch (err: any) {
    if (key && err?.code === "P2002") {
      const winner = await findTransactionByIdempotencyKey(params.tenantId, key);
      if (winner) return winner;
    }
    throw err;
  }
}

function findTransactionByIdempotencyKey(tenantId: string, idempotencyKey: string) {
  return prisma.transaction.findUnique({
    where: { tenantId_idempotencyKey: { tenantId, idempotencyKey } },
    include: { items: true, payments: true },
  });
}

// Computes everything about a sale that doesn't require mutating the database: item pricing
// (including the OVERRIDE_PRICE check), coupon/loyalty validation, and totals. Split out from
// createTransaction so resumeBill can run this once and then wrap the actual mutation together
// with deleting the held-bill record in a single atomic transaction (see resumeBill below).
async function buildTransactionPlan(params: CreateTransactionParams) {
  const {
    tenantId, userId, role, permissions,
    items, discount = 0, taxAmount = 0,
    paymentMethod, amountReceived, changeAmount, payments,
    customerId, customerName, customerPhone, notes,
    couponCode, loyaltyPointsRedeemed,
    tableNumber, orderType,
  } = params;

  if (role !== "SUPERADMIN" && !permissions.includes("CREATE_BILL")) {
    throw new TransactionError("Forbidden: Requires CREATE_BILL permission", 403);
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new TransactionError("Items are required and must be a non-empty array", 400);
  }

  // Every completed sale must be linked to a real customer (find-or-create by phone) — no more
  // walk-in/anonymous invoices. Resolves customerId from the phone regardless of what the caller
  // passed in, so a stale/mismatched customerId from the client can never diverge from the phone
  // actually entered at checkout.
  if (!customerPhone || !customerPhone.trim()) {
    throw new TransactionError("Customer mobile number is required", 400);
  }
  let resolvedCustomer;
  try {
    resolvedCustomer = await findOrCreateCustomerByPhone(tenantId, customerPhone, customerName);
  } catch (err: any) {
    throw new TransactionError(err.message || "Invalid customer mobile number", 400);
  }

  const limitCheck = await checkFeatureLimit(tenantId, "transactions");
  if (!limitCheck.allowed) {
    throw new TransactionError(limitCheck.reason || "Transaction limit reached", 403);
  }

  const canOverridePrice = role === "SUPERADMIN" || permissions.includes("OVERRIDE_PRICE");

  const parsedItems = items.map((item) => {
    const quantity = parseFloat(String(item.quantity));
    const requestedSalePrice = parseFloat(String(item.salePrice));

    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new TransactionError(`Invalid quantity for item ${item.productId}`, 400);
    }
    if (!Number.isFinite(requestedSalePrice) || requestedSalePrice < 0) {
      throw new TransactionError(`Invalid sale price for item ${item.productId}`, 400);
    }

    return {
      productId: item.productId,
      name: item.titleOverride || item.name || "Product",
      barcode: item.barcode || "",
      quantity,
      requestedSalePrice,
      discountAmountInput: parseFloat(String(item.discountAmount ?? 0)) || 0,
      variantId: item.variantId || null,
      batchId: item.batchId || null,
      serialId: item.serialId || null,
      selectedAddOns: item.selectedAddOns || [],
    };
  });

  const uniqueProductIds = Array.from(new Set(parsedItems.map((i) => i.productId)));
  const ownedProducts = await prisma.product.findMany({
    where: { id: { in: uniqueProductIds }, tenantId },
    select: {
      id: true,
      category: true,
      salePrice: true,
      purchasePrice: true,
      mrp: true,
      inventoryMode: true,
      // H2: the product type decides which price is checked and which stock row moves, so it is
      // always the catalog's — a request labelling a stocked item "SERVICE"/"COMBO" used to skip
      // the stock decrement, and a variant item sent as "SIMPLE" was priced at the parent price.
      productType: true,
      // H1: tax is computed here from the catalog, never taken from the request.
      gstRate: true,
      gstInclusive: true,
      variants: { select: { id: true, salePrice: true, purchasePrice: true, mrp: true } },
      addOns: { select: { id: true, name: true, price: true } },
      comboComponents: {
        select: {
          quantity: true,
          component: { select: { name: true } },
          componentVariant: { select: { name: true } },
        },
      },
    },
  });
  if (ownedProducts.length !== uniqueProductIds.length) {
    throw new TransactionError("Unauthorized: One or more products do not belong to your tenant", 403);
  }
  const productById = new Map(ownedProducts.map((p) => [p.id, p]));
  const categoryByProductId = new Map(ownedProducts.map((p) => [p.id, p.category]));

  // purchasePrice/mrp are cost-basis figures used for profit reporting — always taken from the
  // catalog (Product, or ProductVariant for VARIANT-type items), never from the client.
  // salePrice is the one price a cashier can actually change in the cart UI, so it's the only
  // field checked against the catalog: if it doesn't match and the caller lacks OVERRIDE_PRICE,
  // the sale is rejected outright rather than silently corrected, so the client can surface a
  // clear "price changed" error instead of quietly charging the wrong amount.
  const normalizedItems = parsedItems.map((item) => {
    const product = productById.get(item.productId)!;
    const productType = product.productType || "SIMPLE";
    let catalogSalePrice = product.salePrice;
    let purchasePrice = product.purchasePrice;
    let mrp = product.mrp;

    if (productType === "VARIANT") {
      if (!item.variantId) {
        throw new TransactionError(`Select a variant for ${item.name}`, 400);
      }
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (!variant) {
        throw new TransactionError(`Variant not found for item ${item.name}`, 400);
      }
      catalogSalePrice = variant.salePrice;
      purchasePrice = variant.purchasePrice;
      mrp = variant.mrp;
    }

    // Cafe: each selected add-on must be a real ProductAddOn on this product — the client sends
    // a name for display, but price is always re-resolved from the catalog, same rule as the
    // base item.
    const resolvedAddOns = item.selectedAddOns.map((selected) => {
      const catalogAddOn = product.addOns.find((a) => a.id === selected.id || a.name === selected.name);
      if (!catalogAddOn) {
        throw new TransactionError(`Add-on "${selected.name}" not found for item ${item.name}`, 400);
      }
      return { name: catalogAddOn.name, price: catalogAddOn.price };
    });
    const addOnsTotal = resolvedAddOns.reduce((sum, a) => sum + a.price, 0);
    catalogSalePrice += addOnsTotal;

    const priceOverridden = Math.abs(item.requestedSalePrice - catalogSalePrice) > 0.01;
    if (priceOverridden && !canOverridePrice) {
      throw new TransactionError(
        `Requires OVERRIDE_PRICE permission to sell "${item.name}" at a price different from the catalog`,
        403
      );
    }

    const salePrice = priceOverridden ? item.requestedSalePrice : catalogSalePrice;
    const itemTotal = item.quantity * salePrice;

    if (item.discountAmountInput < 0 || item.discountAmountInput > itemTotal) {
      throw new TransactionError(`Invalid discount for item ${item.name}`, 400);
    }

    // Cafe: a COMBO's contents are never client-selectable — always the catalog's current combo
    // definition, snapshotted here so a later recipe edit never rewrites this sale's receipt.
    const resolvedComboComponents = productType === "COMBO"
      ? product.comboComponents.map((c) => ({
          name: c.component.name,
          variantName: c.componentVariant?.name ?? null,
          quantity: c.quantity,
        }))
      : [];

    return {
      productId: item.productId,
      name: item.name,
      barcode: item.barcode,
      purchasePrice,
      mrp,
      salePrice,
      quantity: item.quantity,
      itemTotal,
      discountAmount: item.discountAmountInput,
      // Only the reference that matches the product's type is kept, so stock routing (here and in
      // invoice edits) can never follow a stray id.
      variantId: productType === "VARIANT" ? item.variantId : null,
      batchId: productType === "BATCH" ? item.batchId : null,
      serialId: productType === "SERIAL" ? item.serialId : null,
      productType,
      selectedAddOns: resolvedAddOns,
      comboComponents: resolvedComboComponents,
      gstRate: product.gstRate,
      gstInclusive: product.gstInclusive,
      // Variants inherit the parent product's mode — there's no separate per-variant mode (see
      // schema comment on Product.inventoryMode).
      inventoryMode: product.inventoryMode,
    };
  });

  const grossTotal = normalizedItems.reduce((sum, i) => sum + i.itemTotal, 0);

  // H1: bill-level discount is a percentage — anything outside 0–100 is a crafted request (100
  // already makes the bill free; above that the old math produced a negative discount base).
  const discountValue = parseFloat(String(discount)) || 0;
  if (discountValue < 0 || discountValue > 100) {
    throw new TransactionError("Bill discount must be between 0% and 100%", 400);
  }
  // The request's taxAmount is ignored (H1): it used to be stored as sent, so any value —
  // including a negative one — changed what the customer paid.
  void taxAmount;

  // --- Coupon / campaign discount ---
  let couponPercent = 0;
  let couponEligibleCategory: string | null = null;
  let resolvedCouponCode: string | null = null;
  if (couponCode) {
    const campaign = await prisma.discount.findFirst({
      where: { tenantId, code: { equals: couponCode, mode: "insensitive" }, isActive: true },
    });
    if (!campaign) {
      throw new TransactionError("Invalid or inactive coupon code", 400);
    }
    const now = new Date();
    if (campaign.startDate && now < campaign.startDate) {
      throw new TransactionError("Coupon is not active yet", 400);
    }
    if (campaign.endDate && now > campaign.endDate) {
      throw new TransactionError("Coupon has expired", 400);
    }

    const eligibleItems = campaign.applicableCategory
      ? normalizedItems.filter((i) => categoryByProductId.get(i.productId) === campaign.applicableCategory)
      : normalizedItems;

    const eligibleQuantity = eligibleItems.reduce((sum, i) => sum + i.quantity, 0);
    if (eligibleQuantity < campaign.minimumQuantity) {
      throw new TransactionError(
        `Coupon requires a minimum quantity of ${campaign.minimumQuantity} eligible item(s)`,
        400
      );
    }

    couponPercent = campaign.discountPercentage;
    couponEligibleCategory = campaign.applicableCategory;
    resolvedCouponCode = campaign.code;
  }

  // --- Loyalty points redemption ---
  const requestedLoyaltyRedemption = Math.max(0, Math.floor(Number(loyaltyPointsRedeemed) || 0));
  let loyaltyDiscountAmount = 0;

  if (requestedLoyaltyRedemption > 0) {
    if (resolvedCustomer.loyaltyPoints < requestedLoyaltyRedemption) {
      throw new TransactionError("Insufficient loyalty points", 400);
    }
    loyaltyDiscountAmount = requestedLoyaltyRedemption * LOYALTY_POINT_VALUE;
  }

  // Coupon → bill discount → GST on the discounted value → loyalty, in the one shared function
  // the POS screens also use (lib/billing/totals.ts), so screen and invoice always agree.
  const totals = computeBillTotals({
    lines: normalizedItems.map((i) => ({
      lineNet: i.itemTotal - i.discountAmount,
      gstRate: i.gstRate,
      gstInclusive: i.gstInclusive,
      couponEligible: couponEligibleCategory ? categoryByProductId.get(i.productId) === couponEligibleCategory : true,
    })),
    couponPercent,
    billDiscountPercent: discountValue,
    loyaltyDiscount: loyaltyDiscountAmount,
  });
  const couponDiscountAmount = totals.couponDiscount;
  const taxValue = totals.exclusiveTax;
  const netAmount = totals.netAmount;

  // Redeeming more points than the bill is worth used to zero the bill and silently burn the
  // surplus points.
  const dueBeforeLoyalty = totals.subtotal - totals.couponDiscount - totals.billDiscount + totals.exclusiveTax;
  if (loyaltyDiscountAmount > dueBeforeLoyalty + 0.01) {
    const maxPoints = Math.max(0, Math.floor(dueBeforeLoyalty / LOYALTY_POINT_VALUE));
    throw new TransactionError(`This bill can use at most ${maxPoints} loyalty points`, 400);
  }

  const loyaltyPointsEarned = loyaltyPointsFor(netAmount);

  // --- Payment(s) ---
  // Split-payment path: caller sends `payments: [{method, amount}, ...]`. Falls back to the
  // original single paymentMethod/amountReceived/changeAmount shape when omitted, so existing
  // callers (mobile) that don't know about split payments keep working unchanged.
  let resolvedPaymentMethod: string | null = paymentMethod || null;
  let resolvedAmountReceived: number | null = parseOptionalAmount(amountReceived);
  let resolvedChangeAmount: number | null = parseOptionalAmount(changeAmount);
  let normalizedPayments: { method: string; amount: number }[] = [];

  if (Array.isArray(payments) && payments.length > 0) {
    normalizedPayments = payments.map((p) => {
      const amount = parseFloat(String(p.amount));
      if (!p.method || !Number.isFinite(amount) || amount <= 0) {
        throw new TransactionError("Each payment requires a valid method and a positive amount", 400);
      }
      return { method: p.method, amount };
    });

    const paidTotal = normalizedPayments.reduce((sum, p) => sum + p.amount, 0);
    if (paidTotal < netAmount - 0.01) {
      throw new TransactionError(
        `Total payments (₹${paidTotal.toFixed(2)}) do not cover the net amount (₹${netAmount.toFixed(2)})`,
        400
      );
    }

    resolvedPaymentMethod = normalizedPayments.length > 1 ? "MIXED" : normalizedPayments[0].method;
    resolvedAmountReceived = paidTotal;
    resolvedChangeAmount = Math.max(0, paidTotal - netAmount);
  } else if (resolvedAmountReceived !== null) {
    // Single-payment path (paymentMethod + amountReceived): the received amount must actually
    // cover the net amount, and change is always recomputed server-side instead of trusting the
    // client's changeAmount figure — a caller could previously underpay and the sale still
    // completed with whatever changeAmount it sent.
    if (resolvedAmountReceived < netAmount - 0.01) {
      throw new TransactionError(
        `Amount received (₹${resolvedAmountReceived.toFixed(2)}) is less than the net amount (₹${netAmount.toFixed(2)})`,
        400
      );
    }
    resolvedChangeAmount = Math.max(0, resolvedAmountReceived - netAmount);
  }

  return {
    tenantId,
    userId,
    grossTotal,
    discountValue,
    taxValue,
    netAmount,
    resolvedPaymentMethod,
    resolvedAmountReceived,
    resolvedChangeAmount,
    customerId: resolvedCustomer.id,
    customerName: resolvedCustomer.name,
    customerPhone: resolvedCustomer.phone,
    notes: notes || null,
    tableNumber: tableNumber || null,
    orderType: orderType || null,
    resolvedCouponCode,
    couponDiscountAmount,
    requestedLoyaltyRedemption,
    loyaltyDiscountAmount,
    loyaltyPointsEarned,
    normalizedItems,
    normalizedPayments,
  };
}

// Executes the mutating half of a sale (insert + stock/loyalty updates) against a caller-supplied
// transaction client. Kept separate from buildTransactionPlan so resumeBill can run this and the
// held-record delete inside one shared `prisma.$transaction`.
async function executeTransactionPlan(
  tx: Prisma.TransactionClient,
  plan: Awaited<ReturnType<typeof buildTransactionPlan>>
) {
  const {
    tenantId, userId, grossTotal, discountValue, taxValue, netAmount,
    resolvedPaymentMethod, resolvedAmountReceived, resolvedChangeAmount,
    customerId, customerName, customerPhone, notes, tableNumber, orderType,
    resolvedCouponCode, couponDiscountAmount,
    requestedLoyaltyRedemption, loyaltyDiscountAmount, loyaltyPointsEarned,
    normalizedItems, normalizedPayments,
  } = plan;

  // Re-check the monthly quota against the same connection/transaction that's about to insert
  // the row, right before inserting it — narrows the race window from "the whole request" (the
  // check in buildTransactionPlan, before any of the coupon/pricing work) down to just this
  // instant.
  const limitRecheck = await checkFeatureLimit(tenantId, "transactions", tx);
  if (!limitRecheck.allowed) {
    throw new TransactionError(limitRecheck.reason || "Transaction limit reached", 403);
  }

  const created = await tx.transaction.create({
    data: {
      tenantId,
      userId,
      totalAmount: grossTotal,
      discount: discountValue,
      taxAmount: taxValue,
      netAmount,
      status: "COMPLETED",
      paymentMethod: resolvedPaymentMethod,
      amountReceived: resolvedAmountReceived,
      changeAmount: resolvedChangeAmount,
      customerId,
      customerName,
      customerPhone,
      notes,
      tableNumber,
      orderType,
      // Cafe Kitchen Queue: any completed sale with an orderType (only ever set by the Cafe POS)
      // needs the kitchen to actually make it, regardless of payment already being done. Every
      // other business type never sets orderType, so this stays null for them — no queue clutter.
      kitchenStatus: orderType ? "PREPARING" : null,
      couponCode: resolvedCouponCode,
      couponDiscountAmount,
      loyaltyPointsRedeemed: requestedLoyaltyRedemption,
      loyaltyDiscountAmount,
      loyaltyPointsEarned,
      items: {
        create: normalizedItems.map((item) => ({
          product: { connect: { id: item.productId } },
          name: item.name,
          barcode: item.barcode,
          purchasePrice: item.purchasePrice,
          mrp: item.mrp,
          salePrice: item.salePrice,
          quantity: item.quantity,
          itemTotal: item.itemTotal,
          discountAmount: item.discountAmount,
          productType: item.productType || null,
          variantId: item.variantId,
          batchId: item.batchId,
          serialId: item.serialId,
          selectedAddOns: item.selectedAddOns.length > 0 ? item.selectedAddOns : undefined,
          comboComponents: item.comboComponents.length > 0 ? item.comboComponents : undefined,
        })),
      },
      ...(normalizedPayments.length > 0
        ? { payments: { create: normalizedPayments.map((p) => ({ method: p.method, amount: p.amount })) } }
        : {}),
    },
    include: { items: true, payments: true },
  });

  for (const item of normalizedItems) {
    // Always Available / Auto Refill items never block a sale or lose stock on one — Auto Refill's
    // depletion tracking still happens (its stock number is real and meaningful for the daily
    // reset), so it's excluded from this skip; only Always Available skips the decrement entirely.
    if (item.inventoryMode === "ALWAYS_AVAILABLE") {
      continue;
    }
    if (item.productType === "VARIANT") {
      if (!item.variantId) {
        throw new TransactionError(`Missing variant selection for ${item.name}`, 400);
      }
      const result = await tx.productVariant.updateMany({
        where: { id: item.variantId, productId: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count === 0) {
        throw new TransactionError(`Insufficient stock for ${item.name}`, 409);
      }
    } else if (item.productType === "BATCH") {
      if (!item.batchId) {
        throw new TransactionError(`Missing batch selection for ${item.name}`, 400);
      }
      const result = await tx.productBatch.updateMany({
        where: { id: item.batchId, productId: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count === 0) {
        throw new TransactionError(`Insufficient stock for ${item.name}`, 409);
      }
    } else if (item.productType === "SERIAL") {
      if (!item.serialId) {
        throw new TransactionError(`Missing serial selection for ${item.name}`, 400);
      }
      const result = await tx.productSerial.updateMany({
        where: { id: item.serialId, productId: item.productId, status: "AVAILABLE" },
        data: { status: "SOLD" },
      });
      if (result.count === 0) {
        throw new TransactionError(`Serial item unavailable for ${item.name}`, 409);
      }
    } else if (item.productType !== "SERVICE" && item.productType !== "COMBO") {
      // SIMPLE / WEIGHT / unspecified -> decrement base product stock. SERVICE and COMBO (Cafe)
      // never carry their own stock — combo component-level deduction is deferred (see the
      // ComboItem model comment in schema.prisma).
      const result = await tx.product.updateMany({
        where: { id: item.productId, tenantId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count === 0) {
        throw new TransactionError(`Insufficient stock for ${item.name}`, 409);
      }
    }
  }

  if (customerId) {
    const netPointsChange = loyaltyPointsEarned - requestedLoyaltyRedemption;
    const customerUpdate = await tx.customer.updateMany({
      where: {
        id: customerId,
        tenantId,
        ...(requestedLoyaltyRedemption > 0 ? { loyaltyPoints: { gte: requestedLoyaltyRedemption } } : {}),
      },
      data: {
        loyaltyPoints: { increment: netPointsChange },
        totalSpent: { increment: netAmount },
        lastPurchaseDate: new Date(),
      },
    });
    if (customerUpdate.count === 0 && requestedLoyaltyRedemption > 0) {
      // Another concurrent checkout already spent these points.
      throw new TransactionError("Insufficient loyalty points", 409);
    }
  }

  return created;
}

interface HoldBillParams {
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
  items: CreateTransactionItemInput[];
  discount?: number | string;
  taxAmount?: number | string;
  customerId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  notes?: string | null;
  couponCode?: string | null;
  loyaltyPointsRedeemed?: number | string | null;
  tableNumber?: string | null;
  orderType?: string | null;
}

// Holds a bill without touching stock or loyalty points — those are only ever mutated when the
// bill actually completes (see resumeBill), matching the plan's "no stock reservation" design.
// Coupon/loyalty inputs are stored as-entered but not validated here; validation happens for
// real at resume time so a coupon that expired or points that got spent elsewhere while the
// bill sat held are caught before the sale is finalized.
export async function holdBill(params: HoldBillParams) {
  const {
    tenantId, userId, role, permissions,
    items, discount = 0, taxAmount = 0,
    customerId, customerName, customerPhone, notes,
    couponCode, loyaltyPointsRedeemed,
    tableNumber, orderType,
  } = params;

  if (role !== "SUPERADMIN" && !permissions.includes("CREATE_BILL")) {
    throw new TransactionError("Forbidden: Requires CREATE_BILL permission", 403);
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new TransactionError("Items are required and must be a non-empty array", 400);
  }

  const canOverridePrice = role === "SUPERADMIN" || permissions.includes("OVERRIDE_PRICE");

  const parsedItems = items.map((item) => {
    const quantity = parseFloat(String(item.quantity));
    const requestedSalePrice = parseFloat(String(item.salePrice));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new TransactionError(`Invalid quantity for item ${item.productId}`, 400);
    }
    if (!Number.isFinite(requestedSalePrice) || requestedSalePrice < 0) {
      throw new TransactionError(`Invalid sale price for item ${item.productId}`, 400);
    }
    return {
      productId: item.productId,
      name: item.titleOverride || item.name || "Product",
      barcode: item.barcode || "",
      quantity,
      requestedSalePrice,
      discountAmountInput: parseFloat(String(item.discountAmount ?? 0)) || 0,
      variantId: item.variantId || null,
      batchId: item.batchId || null,
      serialId: item.serialId || null,
      selectedAddOns: item.selectedAddOns || [],
    };
  });

  const uniqueProductIds = Array.from(new Set(parsedItems.map((i) => i.productId)));
  const ownedProducts = await prisma.product.findMany({
    where: { id: { in: uniqueProductIds }, tenantId },
    select: {
      id: true,
      salePrice: true,
      purchasePrice: true,
      mrp: true,
      productType: true,
      gstRate: true,
      gstInclusive: true,
      variants: { select: { id: true, salePrice: true, purchasePrice: true, mrp: true } },
      addOns: { select: { id: true, name: true, price: true } },
      comboComponents: {
        select: {
          quantity: true,
          component: { select: { name: true } },
          componentVariant: { select: { name: true } },
        },
      },
    },
  });
  if (ownedProducts.length !== uniqueProductIds.length) {
    throw new TransactionError("Unauthorized: One or more products do not belong to your tenant", 403);
  }
  const productById = new Map(ownedProducts.map((p) => [p.id, p]));

  // Same authoritative-pricing rule as createTransaction (see comment there) — held bills go
  // through the full re-validation in resumeBill/createTransaction anyway, but enforcing it here
  // too means a caller without OVERRIDE_PRICE gets a clear error at hold time instead of a bill
  // that silently can't ever be resumed.
  const normalizedItems = parsedItems.map((item) => {
    const product = productById.get(item.productId)!;
    // Same catalog-authoritative type as checkout (H2).
    const productType = product.productType || "SIMPLE";
    let catalogSalePrice = product.salePrice;
    let purchasePrice = product.purchasePrice;
    let mrp = product.mrp;

    if (productType === "VARIANT" && item.variantId) {
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (!variant) {
        throw new TransactionError(`Variant not found for item ${item.name}`, 400);
      }
      catalogSalePrice = variant.salePrice;
      purchasePrice = variant.purchasePrice;
      mrp = variant.mrp;
    }

    const resolvedAddOns = item.selectedAddOns.map((selected) => {
      const catalogAddOn = product.addOns.find((a) => a.id === selected.id || a.name === selected.name);
      if (!catalogAddOn) {
        throw new TransactionError(`Add-on "${selected.name}" not found for item ${item.name}`, 400);
      }
      return { name: catalogAddOn.name, price: catalogAddOn.price };
    });
    const addOnsTotal = resolvedAddOns.reduce((sum, a) => sum + a.price, 0);
    catalogSalePrice += addOnsTotal;

    const priceOverridden = Math.abs(item.requestedSalePrice - catalogSalePrice) > 0.01;
    if (priceOverridden && !canOverridePrice) {
      throw new TransactionError(
        `Requires OVERRIDE_PRICE permission to sell "${item.name}" at a price different from the catalog`,
        403
      );
    }

    const salePrice = priceOverridden ? item.requestedSalePrice : catalogSalePrice;
    const itemTotal = item.quantity * salePrice;

    if (item.discountAmountInput < 0 || item.discountAmountInput > itemTotal) {
      throw new TransactionError(`Invalid discount for item ${item.name}`, 400);
    }

    const resolvedComboComponents = productType === "COMBO"
      ? product.comboComponents.map((c) => ({
          name: c.component.name,
          variantName: c.componentVariant?.name ?? null,
          quantity: c.quantity,
        }))
      : [];

    return {
      productId: item.productId,
      name: item.name,
      barcode: item.barcode,
      purchasePrice,
      mrp,
      salePrice,
      quantity: item.quantity,
      itemTotal,
      discountAmount: item.discountAmountInput,
      productType,
      variantId: productType === "VARIANT" ? item.variantId : null,
      batchId: productType === "BATCH" ? item.batchId : null,
      serialId: productType === "SERIAL" ? item.serialId : null,
      selectedAddOns: resolvedAddOns,
      comboComponents: resolvedComboComponents,
      gstRate: product.gstRate,
      gstInclusive: product.gstInclusive,
    };
  });

  const grossTotal = normalizedItems.reduce((sum, i) => sum + i.itemTotal, 0);
  const discountValue = Math.min(100, Math.max(0, parseFloat(String(discount)) || 0));
  void taxAmount; // tax is computed from the catalog (H1), never taken from the request
  // Preview only — the Held Bills list total. Coupon/loyalty are excluded since they are validated
  // at resume; resume recomputes everything through buildTransactionPlan.
  const preview = computeBillTotals({
    lines: normalizedItems.map((i) => ({ lineNet: i.itemTotal - i.discountAmount, gstRate: i.gstRate, gstInclusive: i.gstInclusive })),
    billDiscountPercent: discountValue,
  });
  const taxValue = preview.exclusiveTax;
  const previewNetAmount = preview.netAmount;

  const held = await prisma.transaction.create({
    data: {
      tenantId,
      userId,
      status: "HELD",
      totalAmount: grossTotal,
      discount: discountValue,
      taxAmount: taxValue,
      netAmount: previewNetAmount,
      customerId: customerId || null,
      customerName: customerName || null,
      customerPhone: customerPhone || null,
      notes: notes || null,
      tableNumber: tableNumber || null,
      orderType: orderType || null,
      couponCode: couponCode || null,
      loyaltyPointsRedeemed: Math.max(0, Math.floor(Number(loyaltyPointsRedeemed) || 0)),
      items: {
        create: normalizedItems.map((item) => ({
          product: { connect: { id: item.productId } },
          name: item.name,
          barcode: item.barcode,
          purchasePrice: item.purchasePrice,
          mrp: item.mrp,
          salePrice: item.salePrice,
          quantity: item.quantity,
          itemTotal: item.itemTotal,
          discountAmount: item.discountAmount,
          productType: item.productType,
          variantId: item.variantId,
          batchId: item.batchId,
          serialId: item.serialId,
          selectedAddOns: item.selectedAddOns.length > 0 ? item.selectedAddOns : undefined,
          comboComponents: item.comboComponents.length > 0 ? item.comboComponents : undefined,
        })),
      },
    },
    include: { items: true },
  });

  return held;
}

export async function listHeldBills(tenantId: string) {
  return prisma.transaction.findMany({
    where: { tenantId, status: "HELD" },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function deleteHeldBill(
  transactionId: string,
  tenantId: string,
  role: string,
  permissions: string[]
) {
  if (role !== "SUPERADMIN" && !permissions.includes("CREATE_BILL")) {
    throw new TransactionError("Forbidden: Requires CREATE_BILL permission", 403);
  }
  const held = await prisma.transaction.findFirst({ where: { id: transactionId, tenantId, status: "HELD" } });
  if (!held) {
    throw new TransactionError("Held bill not found", 404);
  }
  await prisma.transactionItem.deleteMany({ where: { transactionId } });
  await prisma.transaction.delete({ where: { id: transactionId } });
}

interface ResumeBillParams {
  transactionId: string;
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
  paymentMethod?: string | null;
  amountReceived?: number | string | null;
  changeAmount?: number | string | null;
  payments?: PaymentInput[] | null;
  // A held bill doesn't require a customer (see holdBill) — completing one now does, so the POS
  // can supply/correct the phone at resume time if the held record never had one.
  customerPhone?: string | null;
  customerName?: string | null;
}

// Completes a previously-held bill by re-running the full checkout validation (same
// buildTransactionPlan used by createTransaction) — stock, coupon validity, and loyalty balance
// are all re-checked at this point, not at hold time.
export async function resumeBill(params: ResumeBillParams) {
  const {
    transactionId, tenantId, userId, role, permissions,
    paymentMethod, amountReceived, changeAmount, payments,
    customerPhone, customerName,
  } = params;

  const held = await prisma.transaction.findFirst({
    where: { id: transactionId, tenantId, status: "HELD" },
    include: { items: true },
  });
  if (!held) {
    throw new TransactionError("Held bill not found", 404);
  }

  const items: CreateTransactionItemInput[] = held.items.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    salePrice: item.salePrice,
    discountAmount: item.discountAmount,
    variantId: item.variantId,
    batchId: item.batchId,
    serialId: item.serialId,
    titleOverride: item.name,
    purchasePrice: item.purchasePrice,
    mrp: item.mrp,
    productType: item.productType || undefined,
    barcode: item.barcode,
    selectedAddOns: Array.isArray(item.selectedAddOns) ? (item.selectedAddOns as unknown as SelectedAddOnInput[]) : [],
  }));

  const plan = await buildTransactionPlan({
    tenantId,
    userId,
    role,
    permissions,
    items,
    discount: held.discount,
    taxAmount: held.taxAmount,
    paymentMethod,
    amountReceived,
    changeAmount,
    payments,
    customerName: customerName || held.customerName,
    customerPhone: customerPhone || held.customerPhone,
    notes: held.notes,
    couponCode: held.couponCode,
    loyaltyPointsRedeemed: held.loyaltyPointsRedeemed,
    tableNumber: held.tableNumber,
    orderType: held.orderType,
  });

  // Completing the sale and deleting the held record happen inside one transaction: if the
  // delete fails for any reason, the newly-created sale and its stock/loyalty side effects roll
  // back too, instead of leaving a duplicate/resumable HELD record after stock has already been
  // spent.
  return prisma.$transaction(async (tx) => {
    const created = await executeTransactionPlan(tx, plan);
    await tx.transactionItem.deleteMany({ where: { transactionId } });
    await tx.transaction.delete({ where: { id: transactionId } });
    return created;
  });
}

interface EditTransactionItemInput {
  productId: string;
  quantity: number | string;
  salePrice: number | string;
  discountAmount?: number | string;
  variantId?: string | null;
  // M4: batch/serial-tracked lines must carry their batch/serial reference through an edit so
  // stock reconciliation credits/debits the right row (ProductBatch / ProductSerial) instead of
  // the base Product.
  batchId?: string | null;
  serialId?: string | null;
  titleOverride?: string;
  name?: string;
  productType?: string;
  barcode?: string;
  selectedAddOns?: SelectedAddOnInput[];
}

interface EditTransactionParams {
  transactionId: string;
  tenantId: string;
  userId: string; // the editor, not necessarily who created the sale
  role: string;
  permissions: string[];
  items: EditTransactionItemInput[];
  notes?: string | null;
  reason: string;
}

// Invoice Edit v1: item-level corrections only (quantity, remove, add, variant, notes) — the bill-
// level discount % and coupon/loyalty redemption are carried forward UNCHANGED from the original
// sale, not re-offered as edit inputs. That keeps a real correctness problem (reconciling a
// changed coupon/loyalty redemption against points already earned/spent) out of v1 scope; tax and
// the bill-level discount amount still recompute correctly because they're percentages/rates
// applied to the new item total, not frozen figures.
export async function editTransaction(params: EditTransactionParams) {
  const { transactionId, tenantId, userId, role, permissions, items, notes, reason } = params;

  if (role !== "SUPERADMIN" && !permissions.includes("EDIT_TRANSACTION")) {
    throw new TransactionError("Forbidden: Requires EDIT_TRANSACTION permission", 403);
  }
  if (!reason || !reason.trim()) {
    throw new TransactionError("A reason for the edit is required", 400);
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new TransactionError("Items are required and must be a non-empty array", 400);
  }

  const existing = await prisma.transaction.findFirst({
    where: { id: transactionId, tenantId, status: "COMPLETED" },
    include: { items: true },
  });
  if (!existing) {
    throw new TransactionError("Invoice not found", 404);
  }

  // B5: "same day" is the tenant's calendar day, not the server's (a 23:30 sale edited at 00:10
  // used to fall on different days depending on the server's timezone).
  const isSameDay = isSameDayInTz(new Date(existing.createdAt), new Date(), await getTenantTimeZone(tenantId));
  if (!isSameDay && role !== "SUPERADMIN" && !permissions.includes("REOPEN_OLD_TRANSACTION")) {
    throw new TransactionError("Editing an invoice from a previous day requires the Reopen Old Invoice permission", 403);
  }

  const canOverridePrice = role === "SUPERADMIN" || permissions.includes("OVERRIDE_PRICE");

  const parsedItems = items.map((item) => {
    const quantity = parseFloat(String(item.quantity));
    const requestedSalePrice = parseFloat(String(item.salePrice));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new TransactionError(`Invalid quantity for item ${item.productId}`, 400);
    }
    if (!Number.isFinite(requestedSalePrice) || requestedSalePrice < 0) {
      throw new TransactionError(`Invalid sale price for item ${item.productId}`, 400);
    }
    return {
      productId: item.productId,
      name: item.titleOverride || item.name || "Product",
      barcode: item.barcode || "",
      quantity,
      requestedSalePrice,
      discountAmountInput: parseFloat(String(item.discountAmount ?? 0)) || 0,
      variantId: item.variantId || null,
      batchId: item.batchId || null,
      serialId: item.serialId || null,
      productType: item.productType,
      selectedAddOns: item.selectedAddOns || [],
    };
  });

  const uniqueProductIds = Array.from(new Set(parsedItems.map((i) => i.productId)));
  const ownedProducts = await prisma.product.findMany({
    where: { id: { in: uniqueProductIds }, tenantId },
    select: {
      id: true,
      salePrice: true,
      purchasePrice: true,
      mrp: true,
      inventoryMode: true,
      productType: true,
      gstRate: true,
      gstInclusive: true,
      variants: { select: { id: true, salePrice: true, purchasePrice: true, mrp: true } },
      addOns: { select: { id: true, name: true, price: true } },
      comboComponents: {
        select: {
          quantity: true,
          component: { select: { name: true } },
          componentVariant: { select: { name: true } },
        },
      },
    },
  });
  if (ownedProducts.length !== uniqueProductIds.length) {
    throw new TransactionError("Unauthorized: One or more products do not belong to your tenant", 403);
  }
  const productById = new Map(ownedProducts.map((p) => [p.id, p]));
  // M2: an edit keeps a line's original combo snapshot (what was actually served); only lines
  // added by the edit take the catalog's current combo definition.
  const oldComboByProduct = new Map(existing.items.filter((i) => i.comboComponents).map((i) => [i.productId, i.comboComponents]));

  const normalizedItems = parsedItems.map((item) => {
    const product = productById.get(item.productId)!;
    // H2: catalog type, not the request's.
    const productType = product.productType || "SIMPLE";
    let catalogSalePrice = product.salePrice;
    let purchasePrice = product.purchasePrice;
    let mrp = product.mrp;

    if (productType === "VARIANT" && item.variantId) {
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (!variant) {
        throw new TransactionError(`Variant not found for item ${item.name}`, 400);
      }
      catalogSalePrice = variant.salePrice;
      purchasePrice = variant.purchasePrice;
      mrp = variant.mrp;
    }

    const resolvedAddOns = item.selectedAddOns.map((selected) => {
      const catalogAddOn = product.addOns.find((a) => a.id === selected.id || a.name === selected.name);
      if (!catalogAddOn) {
        throw new TransactionError(`Add-on "${selected.name}" not found for item ${item.name}`, 400);
      }
      return { name: catalogAddOn.name, price: catalogAddOn.price };
    });
    const addOnsTotal = resolvedAddOns.reduce((sum, a) => sum + a.price, 0);
    catalogSalePrice += addOnsTotal;

    const priceOverridden = Math.abs(item.requestedSalePrice - catalogSalePrice) > 0.01;
    if (priceOverridden && !canOverridePrice) {
      throw new TransactionError(
        `Requires OVERRIDE_PRICE permission to sell "${item.name}" at a price different from the catalog`,
        403
      );
    }

    const salePrice = priceOverridden ? item.requestedSalePrice : catalogSalePrice;
    const itemTotal = item.quantity * salePrice;

    if (item.discountAmountInput < 0 || item.discountAmountInput > itemTotal) {
      throw new TransactionError(`Invalid discount for item ${item.name}`, 400);
    }

    return {
      productId: item.productId,
      name: item.name,
      barcode: item.barcode,
      purchasePrice,
      mrp,
      salePrice,
      quantity: item.quantity,
      itemTotal,
      discountAmount: item.discountAmountInput,
      productType,
      variantId: productType === "VARIANT" ? item.variantId : null,
      batchId: productType === "BATCH" ? item.batchId : null,
      serialId: productType === "SERIAL" ? item.serialId : null,
      selectedAddOns: resolvedAddOns,
      comboComponents: productType === "COMBO"
        ? (oldComboByProduct.get(item.productId) ?? product.comboComponents.map((c) => ({
            name: c.component.name,
            variantName: c.componentVariant?.name ?? null,
            quantity: c.quantity,
          })))
        : null,
      inventoryMode: product.inventoryMode,
      gstRate: product.gstRate,
      gstInclusive: product.gstInclusive,
    };
  });

  const grossTotal = normalizedItems.reduce((sum, i) => sum + i.itemTotal, 0);
  const subtotalAfterItemDiscounts = normalizedItems.reduce((sum, i) => sum + i.itemTotal - i.discountAmount, 0);

  // Bill-level discount % and coupon/loyalty amounts are carried forward from the original sale
  // (see the function's doc comment) — only their base changes. The frozen coupon amount is spread
  // across the edited lines in proportion to value so GST is charged on the discounted value, the
  // same rule as checkout (lib/billing/totals.ts).
  const discountValue = existing.discount;
  const totals = computeBillTotals({
    lines: normalizedItems.map((i) => ({ lineNet: i.itemTotal - i.discountAmount, gstRate: i.gstRate, gstInclusive: i.gstInclusive })),
    couponPercent: subtotalAfterItemDiscounts > 0 ? Math.min(100, (existing.couponDiscountAmount / subtotalAfterItemDiscounts) * 100) : 0,
    billDiscountPercent: discountValue,
    loyaltyDiscount: existing.loyaltyDiscountAmount,
  });
  const taxValue = totals.exclusiveTax;
  const netAmount = totals.netAmount;

  const newLoyaltyPointsEarned = existing.customerId ? loyaltyPointsFor(netAmount) : 0;
  const loyaltyPointsEarnedDelta = newLoyaltyPointsEarned - existing.loyaltyPointsEarned;

  return prisma.$transaction(async (tx) => {
    // 0. Optimistic concurrency: every stock delta below is computed from `existing`, read before
    // this transaction. If another cashier's edit committed in between, applying these deltas
    // would double-credit/debit stock — so claim the edit only if editCount is unchanged. A
    // concurrent edit blocks on this row lock, then matches 0 rows and gets a 409 instead.
    const claimed = await tx.transaction.updateMany({
      where: { id: transactionId, tenantId, status: "COMPLETED", editCount: existing.editCount },
      data: { editCount: { increment: 1 } },
    });
    if (claimed.count === 0) {
      throw new TransactionError("This invoice was changed by someone else while you were editing. Reload it and try again.", 409);
    }

    // 1. Snapshot the full pre-edit state (transaction fields + items) — permanent, never mutated.
    await tx.transactionEditHistory.create({
      data: {
        transactionId,
        editedByUserId: userId,
        reason: reason.trim(),
        snapshotJson: JSON.parse(JSON.stringify({ transaction: existing, items: existing.items })),
      },
    });

    // 2. Reconcile stock deltas — match old vs new lines by productId+variantId+batchId+serialId
    // (M4: batch/serial refs are part of the key so a removed/reduced BATCH or SERIAL line
    // credits/debits the right row instead of the base product). Increasing quantity (or adding
    // a new line) decrements the extra amount with the same insufficient-stock guard as a fresh
    // sale; decreasing (or removing a line) credits stock back. Skipped entirely for
    // ALWAYS_AVAILABLE, exactly like a normal sale.
    const lineKey = (productId: string, variantId: string | null, batchId: string | null, serialId: string | null) =>
      `${productId}::${variantId ?? ""}::${batchId ?? ""}::${serialId ?? ""}`;
    const oldByLine = new Map<string, { qty: number; productType: string | null }>();
    for (const item of existing.items) {
      const key = lineKey(item.productId, item.variantId, item.batchId, item.serialId);
      const agg = oldByLine.get(key) || { qty: 0, productType: item.productType };
      agg.qty += item.quantity;
      oldByLine.set(key, agg);
    }
    const newByLine = new Map<string, { qty: number; productType: string | null }>();
    for (const item of normalizedItems) {
      const key = lineKey(item.productId, item.variantId, item.batchId, item.serialId);
      const agg = newByLine.get(key) || { qty: 0, productType: item.productType };
      agg.qty += item.quantity;
      newByLine.set(key, agg);
    }
    const allLineKeys = new Set([...oldByLine.keys(), ...newByLine.keys()]);
    const inventoryModeByProductId = new Map(ownedProducts.map((p) => [p.id, p.inventoryMode]));

    for (const key of allLineKeys) {
      const [productId, variantIdRaw, batchIdRaw, serialIdRaw] = key.split("::");
      const variantId = variantIdRaw || null;
      const batchId = batchIdRaw || null;
      const serialId = serialIdRaw || null;
      const oldAgg = oldByLine.get(key);
      const newAgg = newByLine.get(key);
      const oldQty = oldAgg?.qty ?? 0;
      const newQty = newAgg?.qty ?? 0;
      // Product type of the line (prefer the OLD record — the delta reconciles stock that a past
      // sale actually moved, so it must be routed the same way the sale routed it).
      const productType = oldAgg?.productType ?? newAgg?.productType ?? null;
      const delta = newQty - oldQty;
      if (delta === 0) continue;

      const inventoryMode = inventoryModeByProductId.get(productId) ?? "INVENTORY_MANAGED";
      if (inventoryMode === "ALWAYS_AVAILABLE") continue;
      // M2: SERVICE and COMBO lines never moved stock at checkout, so an edit must not either
      // (raising a combo's quantity used to fail with "Insufficient stock" and lowering it
      // credited phantom stock to the combo product).
      if (productType === "SERVICE" || productType === "COMBO") continue;

      // M4: ADDING (delta > 0) a BATCH/SERIAL line requires a real batch/serial reference — without
      // it the new stock would be silently attributed to the base product. Removals/reductions of
      // LEGACY lines whose ref is already null (created before batch/serial tracking, or corrupted
      // by the old bug this fixes) stay editable: they fall through to the base-product branch
      // below, matching the way the original sale wrote them.
      if (delta > 0) {
        if (productType === "BATCH" && !batchId) {
          throw new TransactionError(`Missing batch selection for this item`, 400);
        }
        if (productType === "SERIAL" && !serialId) {
          throw new TransactionError(`Missing serial selection for this item`, 400);
        }
      }

      if (productType === "VARIANT" && variantId) {
        if (delta > 0) {
          const result = await tx.productVariant.updateMany({
            where: { id: variantId, productId, stock: { gte: delta } },
            data: { stock: { decrement: delta } },
          });
          if (result.count === 0) throw new TransactionError(`Insufficient stock to increase quantity for this item`, 409);
        } else {
          await tx.productVariant.updateMany({ where: { id: variantId, productId }, data: { stock: { increment: -delta } } });
        }
      } else if (productType === "BATCH" && batchId) {
        // M4: batch stock lives on ProductBatch — never touch the base product for these.
        if (delta > 0) {
          const result = await tx.productBatch.updateMany({
            where: { id: batchId, productId, stock: { gte: delta } },
            data: { stock: { decrement: delta } },
          });
          if (result.count === 0) throw new TransactionError(`Insufficient stock to increase quantity for this item`, 409);
        } else {
          await tx.productBatch.updateMany({ where: { id: batchId, productId }, data: { stock: { increment: -delta } } });
        }
      } else if (productType === "SERIAL" && serialId) {
        // M4: a serial's stock is its status — adding marks it SOLD (with the same availability
        // guard as a fresh sale), removing frees it back to AVAILABLE. Idempotent on remove.
        if (delta > 0) {
          const result = await tx.productSerial.updateMany({
            where: { id: serialId, productId, status: "AVAILABLE" },
            data: { status: "SOLD" },
          });
          if (result.count === 0) throw new TransactionError(`Serial item unavailable to add on this invoice`, 409);
        } else {
          await tx.productSerial.updateMany({
            where: { id: serialId, productId, status: "SOLD" },
            data: { status: "AVAILABLE" },
          });
        }
      } else {
        if (delta > 0) {
          const result = await tx.product.updateMany({
            where: { id: productId, tenantId, stock: { gte: delta } },
            data: { stock: { decrement: delta } },
          });
          if (result.count === 0) throw new TransactionError(`Insufficient stock to increase quantity for this item`, 409);
        } else {
          await tx.product.updateMany({ where: { id: productId, tenantId }, data: { stock: { increment: -delta } } });
        }
      }
    }

    // 3. Reconcile loyalty points earned (redemption is frozen — see doc comment) and totalSpent.
    if (existing.customerId) {
      await tx.customer.updateMany({
        where: { id: existing.customerId, tenantId },
        data: {
          loyaltyPoints: { increment: loyaltyPointsEarnedDelta },
          totalSpent: { increment: netAmount - existing.netAmount },
        },
      });
    }

    // 4. Replace the item lines and update the transaction's own totals + edit metadata.
    await tx.transactionItem.deleteMany({ where: { transactionId } });
    const updated = await tx.transaction.update({
      where: { id: transactionId },
      data: {
        totalAmount: grossTotal,
        taxAmount: taxValue,
        netAmount,
        loyaltyPointsEarned: newLoyaltyPointsEarned,
        notes: notes ?? existing.notes,
        editedAt: new Date(),
        editedByUserId: userId,
        // editCount was already incremented by the optimistic-concurrency claim in step 0.
        items: {
          create: normalizedItems.map((item) => ({
            product: { connect: { id: item.productId } },
            name: item.name,
            barcode: item.barcode,
            purchasePrice: item.purchasePrice,
            mrp: item.mrp,
            salePrice: item.salePrice,
            quantity: item.quantity,
            itemTotal: item.itemTotal,
            discountAmount: item.discountAmount,
            productType: item.productType,
            variantId: item.variantId,
            batchId: item.batchId,
            serialId: item.serialId,
            selectedAddOns: item.selectedAddOns.length > 0 ? item.selectedAddOns : undefined,
            comboComponents: item.comboComponents ? (item.comboComponents as Prisma.InputJsonValue) : undefined,
          })),
        },
      },
      include: { items: true, editHistory: { orderBy: { editedAt: "desc" } } },
    });

    return updated;
  });
}
