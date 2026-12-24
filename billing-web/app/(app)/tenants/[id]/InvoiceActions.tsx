"use client";

import { useState } from "react";
import { markInvoiceAsPaid } from "@/lib/actions/subscription";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { unwrapAction } from "@/lib/unwrapAction";

export default function InvoiceActions({ invoiceId, status }: { invoiceId: string, status: string }) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleMarkPaid = async () => {
    if (!(await confirm({ title: 'Mark this invoice as paid?', message: 'Use this only when payment was received outside Razorpay.', confirmLabel: 'Mark as paid' }))) return;
    setLoading(true);
    try {
      const { reactivated, endDate } = unwrapAction(await markInvoiceAsPaid(invoiceId));
      addToast("success", reactivated && endDate
        ? `Invoice marked paid. Subscription active until ${new Date(endDate).toLocaleDateString()}.`
        : "Invoice marked paid.");
      router.refresh();
    } catch (err) {
      addToast('error', err instanceof Error && err.message ? err.message : "Failed to mark as paid");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-end gap-2">
      {status !== "PAID" && (
        <button
          onClick={handleMarkPaid}
          disabled={loading}
          className="flex items-center gap-1 text-emerald-600 hover:text-emerald-900 bg-emerald-50 px-3 py-1 rounded hover:bg-emerald-100 transition-colors disabled:opacity-50 text-xs font-semibold"
        >
          <Check className="w-3.5 h-3.5" />
          {loading ? "..." : "Mark Paid"}
        </button>
      )}
      <a 
        href={`/admin/invoices/${invoiceId}/print`} 
        target="_blank" 
        rel="noopener noreferrer" 
        className="text-primary-600 hover:text-primary-900 bg-primary-50 px-3 py-1 rounded hover:bg-primary-100 transition-colors text-xs font-semibold"
      >
        View Receipt
      </a>
    </div>
  );
}
