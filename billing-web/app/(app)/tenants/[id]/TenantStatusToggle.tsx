"use client";

import { useState } from 'react';
import { toggleTenantStatus } from '@/lib/actions/tenants';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

export default function TenantStatusToggle({ tenantId, currentStatus }: { tenantId: string, currentStatus: string }) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const isActive = currentStatus === 'ACTIVE';

  const handleToggle = async () => {
    if (!(await confirm({
      title: isActive ? 'Deactivate this tenant?' : 'Activate this tenant?',
      message: isActive ? 'Their staff will be signed out and blocked until the tenant is activated again.' : 'Their staff will be able to sign in again.',
      confirmLabel: isActive ? 'Deactivate' : 'Activate',
      tone: isActive ? 'danger' : 'default',
    }))) return;
    
    setLoading(true);
    try {
      await toggleTenantStatus(tenantId);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update tenant status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${
        isActive 
          ? 'bg-rose-100 text-rose-700 hover:bg-rose-200' 
          : 'bg-green-100 text-green-700 hover:bg-green-200'
      }`}
    >
      {loading ? 'Updating...' : isActive ? 'Deactivate Tenant' : 'Activate Tenant'}
    </button>
  );
}
