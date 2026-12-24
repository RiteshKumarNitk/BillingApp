import { requireCustomerPage } from "@/lib/customer/requireCustomerPage";
import CustomerProfileClient from "./CustomerProfileClient";

export const metadata = { title: "My Profile — CafeOS" };

export default async function CustomerProfilePage() {
  await requireCustomerPage();
  return <CustomerProfileClient />;
}
