import { requireCustomerPage } from "@/lib/customer/requireCustomerPage";
import CustomerDashboardClient from "./CustomerDashboardClient";

export const metadata = { title: "Dashboard — CafeOS" };

export default async function CustomerDashboardPage() {
  await requireCustomerPage();
  return <CustomerDashboardClient />;
}
