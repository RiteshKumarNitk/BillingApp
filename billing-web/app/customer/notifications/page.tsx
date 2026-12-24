import { requireCustomerPage } from "@/lib/customer/requireCustomerPage";
import CustomerNotificationsClient from "./CustomerNotificationsClient";

export const metadata = { title: "Notifications — CafeOS" };

export default async function CustomerNotificationsPage() {
  await requireCustomerPage();
  return <CustomerNotificationsClient />;
}
