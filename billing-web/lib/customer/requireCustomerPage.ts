import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";

/**
 * Server-side gate for the signed-in customer pages (/customer, /customer/orders, …).
 *
 * proxy.ts lets every /customer path through so the customer login and register pages stay
 * public, and the pages themselves load their data from /api/customer/* in the browser. Without
 * this check a signed-out visitor (or a cafe staff member) got the page shell with "Failed to
 * load." instead of the sign-in screen. getServerSession runs the jwt callback, so a revoked
 * customer session is treated as signed out here too.
 */
export async function requireCustomerPage(): Promise<void> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "CUSTOMER") {
    redirect("/customer/auth/login");
  }
}
