import { requireCustomerPage } from "@/lib/customer/requireCustomerPage";
import CustomerStoresClient from "./CustomerStoresClient";

export const metadata = { title: "My Stores — CafeOS" };

export default async function CustomerStoresPage() {
  await requireCustomerPage();
  return <CustomerStoresClient />;
}
