import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { clearCustomerSessionCache } from "@/lib/auth/nextauth";
import { checkRateLimit } from "@/lib/rateLimit";
import { log } from "@/lib/logger";

// Self-service account deletion for customers (Google Play requires it for any app that lets people
// sign up, both in the app and on the web). Called from the app (DELETE /api/mobile/customer/profile)
// and the website (DELETE /api/customer/profile). The public /delete-account page describes exactly
// this behaviour, so keep the two in step:
//   deleted   - the CustomerAccount (name, email, phone, password hash, push token, reset code) and,
//               through the ON DELETE CASCADE foreign keys, saved addresses, favourite cafes,
//               in-app notifications, and Discover likes, saves, reviews and reports
//   unlinked  - orders and each cafe's own Customer record stay with that cafe (they are the cafe's
//               sales and tax records) but no longer point at the deleted account
// The password is checked again so a stolen or borrowed session alone can't erase an account.
const ATTEMPT_LIMIT = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export type DeleteCustomerAccountResult =
  | { ok: true }
  | { ok: false; status: 400 | 404 | 429; error: string };

export async function deleteCustomerAccount(customerAccountId: string, password: unknown): Promise<DeleteCustomerAccountResult> {
  if (typeof password !== "string" || password.length === 0) {
    return { ok: false, status: 400, error: "Enter your password to confirm." };
  }
  if (!checkRateLimit(`customer-delete:${customerAccountId}`, ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS)) {
    return { ok: false, status: 429, error: "Too many attempts. Please try again in 15 minutes." };
  }

  const account = await prisma.customerAccount.findUnique({
    where: { id: customerAccountId },
    select: { password: true },
  });
  if (!account) return { ok: false, status: 404, error: "Account not found" };
  if (!(await bcrypt.compare(password, account.password))) {
    // 400, not 401: the apps treat 401 as "session expired" and sign the user out.
    return { ok: false, status: 400, error: "Password is incorrect." };
  }

  await prisma.$transaction([
    prisma.orderRequest.updateMany({ where: { customerAccountId }, data: { customerAccountId: null } }),
    prisma.customer.updateMany({ where: { customerAccountId }, data: { customerAccountId: null } }),
    // deleteMany, not delete: a double-tapped request must not fail because the first one won.
    prisma.customerAccount.deleteMany({ where: { id: customerAccountId } }),
  ]);

  // Ends open website sessions now instead of after the 30-second session-check cache. App tokens
  // stop working immediately because getCustomerIdFromAuthHeader finds no account.
  clearCustomerSessionCache(customerAccountId);
  log.info("customer.account_deleted", { customerAccountId });
  return { ok: true };
}
