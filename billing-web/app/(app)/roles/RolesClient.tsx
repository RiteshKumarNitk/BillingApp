"use client";

import { useEffect, useState } from 'react';
import { unwrapAction } from '@/lib/unwrapAction';
import { PERMISSION_GROUPS, permissionLabel } from "@/lib/permissions.client";
import { createRole, updateRole, deleteRole } from '@/lib/actions/roles';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/ui/cn';
import { Plus, Pencil, Trash2, Shield, X, Lock } from 'lucide-react';

const TOTAL_PERMISSIONS = PERMISSION_GROUPS.reduce((n, g) => n + g.items.length, 0);

export default function RolesClient({ initialRoles }: { initialRoles: any[] }) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [roles, setRoles] = useState(initialRoles);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const openCreateModal = () => {
    setEditingRole(null);
    setName('');
    setSelectedPermissions([]);
    setError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (role: any) => {
    setEditingRole(role);
    setName(role.name);
    setSelectedPermissions(role.permissions);
    setError(null);
    setIsModalOpen(true);
  };

  // Escape closes the dialog (unless a save is in flight).
  useEffect(() => {
    if (!isModalOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !loading) setIsModalOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isModalOpen, loading]);

  const togglePermission = (perm: string) => {
    setSelectedPermissions(prev =>
      prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
    );
  };

  const toggleGroup = (keys: string[]) => {
    setSelectedPermissions(prev => {
      const allOn = keys.every(k => prev.includes(k));
      return allOn ? prev.filter(p => !keys.includes(p)) : [...new Set([...prev, ...keys])];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (editingRole) {
        const updated = unwrapAction(await updateRole(editingRole.id, name, selectedPermissions));
        setRoles(roles.map(r => r.id === updated.id ? { ...updated, _count: r._count } : r));
        addToast('success', `${updated.name} updated`);
      } else {
        const created = unwrapAction(await createRole(name, selectedPermissions));
        setRoles([...roles, { ...created, _count: { users: 0 } }]);
        addToast('success', `${created.name} created`);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (roleId: string) => {
    if (!(await confirm({ title: 'Delete this role?', message: 'Team members must be moved to another role first.', confirmLabel: 'Delete role', tone: 'danger' }))) return;

    try {
      unwrapAction(await deleteRole(roleId));
      setRoles(roles.filter(r => r.id !== roleId));
      addToast('success', 'Role deleted');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete role');
    }
  };

  return (
    <div>
      <div className="mb-5 flex justify-end">
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" aria-hidden />
          New role
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map(role => {
          const isOwner = role.name === 'Owner';
          const users = role._count?.users ?? 0;
          return (
            <section key={role.id} className="flex flex-col rounded-2xl border border-gray-200/80 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                    {isOwner ? <Lock className="h-5 w-5" aria-hidden /> : <Shield className="h-5 w-5" aria-hidden />}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-gray-900">{role.name}</h3>
                    <p className="text-sm text-gray-500">
                      {users} team member{users === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                {!isOwner && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(role)}
                      aria-label={`Edit ${role.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </button>
                    {users === 0 && (
                      <button
                        type="button"
                        onClick={() => handleDelete(role.id)}
                        aria-label={`Delete ${role.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-gray-100 pt-4">
                <p className="mb-2 flex items-center justify-between text-xs font-medium text-gray-500">
                  <span>Can do</span>
                  <span className="tabular-nums">{role.permissions.length} of {TOTAL_PERMISSIONS}</span>
                </p>
                {role.permissions.length === 0 ? (
                  <p className="text-sm text-gray-500">Nothing yet. Edit the role to give it access.</p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5">
                    {role.permissions.map((perm: string) => (
                      <li key={perm}><Badge tone="neutral">{permissionLabel(perm)}</Badge></li>
                    ))}
                  </ul>
                )}
                {isOwner && <p className="mt-3 text-xs text-gray-500">The owner role always has full access and can&apos;t be changed.</p>}
              </div>
            </section>
          );
        })}
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget && !loading) setIsModalOpen(false); }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="role-dialog-title" className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-pop sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
              <h2 id="role-dialog-title" className="text-lg font-semibold text-gray-900">
                {editingRole ? `Edit ${editingRole.name}` : 'New role'}
              </h2>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
                {error && (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label htmlFor="role-name" className="mb-1.5 block text-sm font-medium text-gray-700">Role name</label>
                  <input
                    id="role-name"
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Shift manager"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <fieldset>
                  <legend className="mb-1 text-sm font-medium text-gray-700">What can this role do?</legend>
                  <p className="mb-4 text-xs text-gray-500">{selectedPermissions.length} of {TOTAL_PERMISSIONS} selected</p>
                  <div className="space-y-5">
                    {PERMISSION_GROUPS.map(group => {
                      const keys = group.items.map(i => i.key as string);
                      const onCount = keys.filter(k => selectedPermissions.includes(k)).length;
                      return (
                        <div key={group.title}>
                          <div className="mb-2 flex items-center justify-between">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{group.title}</h3>
                            {keys.length > 1 && (
                              <button type="button" onClick={() => toggleGroup(keys)} className="rounded-md px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50">
                                {onCount === keys.length ? 'Clear all' : 'Select all'}
                              </button>
                            )}
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {group.items.map(item => {
                              const checked = selectedPermissions.includes(item.key);
                              return (
                                <label
                                  key={item.key}
                                  className={cn(
                                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-primary-500/30',
                                    checked ? 'border-primary-300 bg-primary-50/60' : 'border-gray-200 hover:bg-gray-50',
                                  )}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePermission(item.key)}
                                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 accent-primary-600"
                                  />
                                  <span className="min-w-0">
                                    <span className="block text-sm font-medium text-gray-900">{item.label}</span>
                                    <span className="mt-0.5 block text-xs text-gray-500">{item.description}</span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-5 py-4 sm:px-6">
                <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} disabled={loading}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Saving…' : editingRole ? 'Save changes' : 'Create role'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
