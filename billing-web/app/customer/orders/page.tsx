import { requireCustomerPage } from "@/lib/customer/requireCustomerPage";
import CustomerOrdersClient from "./CustomerOrdersClient";

export const metadata = { title: "My Orders — CafeOS" };

export default async function CustomerOrdersPage() {
  await requireCustomerPage();
  return <CustomerOrdersClient />;
}
