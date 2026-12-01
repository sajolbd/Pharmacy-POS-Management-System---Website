'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Shield, Users } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { Branch } from '@/types';

interface StaffRow {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  roleKey: string;
  isActive: boolean;
  roleId?: { _id: string; name: string; key: string };
  allowedBranchIds: Array<{ _id: string; name: string; code: string }>;
}

interface RoleRow {
  _id: string;
  key: string;
  name: string;
  description?: string;
  permissions: string[];
  isSystem: boolean;
}

export default function UsersRolesBranchesPage() {
  const { refreshSession, toast } = useAuth();
  const [tab, setTab] = useState<'users' | 'roles' | 'branches'>('users');
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [allPerms, setAllPerms] = useState<string[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  const [userModal, setUserModal] = useState(false);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    roleId: '',
    allowedBranchIds: [] as string[],
  });

  const [roleModal, setRoleModal] = useState(false);
  const [roleForm, setRoleForm] = useState({ name: '', description: '', permissions: [] as string[] });

  const [branchModal, setBranchModal] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: '',
    code: '',
    address: '',
    phone: '',
    drugLicenseNumber: '',
    managerName: '',
  });

  const loadAll = useCallback(async () => {
    const [uRes, rRes, bRes] = await Promise.all([
      api.get<StaffRow[]>('/tenant/users'),
      api.get<{ roles: RoleRow[]; availablePermissions: string[] }>('/tenant/roles'),
      api.get<Branch[]>('/tenant/branches'),
    ]);
    setUsers(uRes.data);
    setRoles(rRes.data.roles);
    setAllPerms(rRes.data.availablePermissions);
    setBranches(bRes.data);
  }, []);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/tenant/users', userForm);
      toast('Staff user created');
      setUserModal(false);
      setUserForm({ name: '', email: '', phone: '', password: '', roleId: '', allowedBranchIds: [] });
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to create user', 'error');
    }
  }

  async function toggleUserActive(u: StaffRow) {
    try {
      await api.patch(`/tenant/users/${u._id}`, { isActive: !u.isActive });
      toast(`User ${u.isActive ? 'deactivated' : 'activated'}`);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Update failed', 'error');
    }
  }

  async function createRole(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/tenant/roles', roleForm);
      toast('Custom role created');
      setRoleModal(false);
      setRoleForm({ name: '', description: '', permissions: [] });
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to create role', 'error');
    }
  }

  async function createBranch(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/tenant/branches', branchForm);
      toast('Branch created');
      setBranchModal(false);
      setBranchForm({ name: '', code: '', address: '', phone: '', drugLicenseNumber: '', managerName: '' });
      await Promise.all([loadAll(), refreshSession()]);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to create branch', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff, Roles &"
        accent="Branches"
        subtitle="Manage pharmacy staff accounts, custom permission matrices, and multi-branch locations."
        actions={
          <>
            {tab === 'users' && (
              <Button onClick={() => setUserModal(true)}>
                <Plus className="w-4 h-4" /> Add Staff
              </Button>
            )}
            {tab === 'roles' && (
              <Button onClick={() => setRoleModal(true)}>
                <Plus className="w-4 h-4" /> New Custom Role
              </Button>
            )}
            {tab === 'branches' && (
              <Button onClick={() => setBranchModal(true)}>
                <Plus className="w-4 h-4" /> Add Branch
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'users', label: `Staff Users (${users.length})`, icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'roles', label: `Roles & Permissions (${roles.length})`, icon: <Shield className="w-3.5 h-3.5" /> },
            { id: 'branches', label: `Branches (${branches.length})`, icon: <Building2 className="w-3.5 h-3.5" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
              tab === t.id
                ? 'bg-brand text-brand-on border-brand'
                : 'bg-surface text-ink-2 border-line-2'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Staff Member</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Assigned Branches</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="py-3 px-3">
                    <div className="font-bold text-ink">{u.name}</div>
                    <div className="text-xs text-ink-3">{u.email}</div>
                  </td>
                  <td className="py-3 px-3">
                    <Badge tone="brand">{u.roleId?.name || u.roleKey}</Badge>
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-2">
                    {u.allowedBranchIds.map((b) => b.name).join(', ') || 'All Branches'}
                  </td>
                  <td className="py-3 px-3">
                    <Badge tone={u.isActive ? 'success' : 'danger'}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => toggleUserActive(u)}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <Card key={r._id} className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base">{r.name}</h3>
                <Badge tone={r.isSystem ? 'neutral' : 'brand'}>
                  {r.isSystem ? 'System Role' : 'Custom Role'}
                </Badge>
              </div>
              <p className="text-xs text-ink-3 mt-1">{r.description}</p>
              <div className="flex flex-wrap gap-1 mt-4">
                {r.permissions.map((p) => (
                  <span
                    key={p}
                    className="px-2 py-0.5 rounded bg-bg-2 border border-line text-[10px] font-mono text-ink-2"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'branches' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {branches.map((b) => (
            <Card key={b._id} className="p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-brand">{b.code}</span>
                {b.isMain && <Badge tone="brand">Main Branch</Badge>}
              </div>
              <h3 className="font-display font-bold text-lg text-ink mt-2">{b.name}</h3>
              <p className="text-xs text-ink-3 mt-1">{b.address}</p>
              <div className="text-xs text-ink-2 mt-3 pt-3 border-t border-line space-y-0.5">
                <div>Phone: {b.phone || '—'}</div>
                <div>Manager: {b.managerName || '—'}</div>
                <div>Drug License: {b.drugLicenseNumber || '—'}</div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add User Modal */}
      <Modal open={userModal} onClose={() => setUserModal(false)} title="Add Pharmacy Staff User">
        <form onSubmit={createUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Full Name *</label>
              <input
                required
                className="tc-input"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Phone</label>
              <input
                className="tc-input"
                value={userForm.phone}
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Email *</label>
              <input
                type="email"
                required
                className="tc-input"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Temporary Password *</label>
              <input
                type="password"
                required
                minLength={6}
                className="tc-input"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Assign Role *</label>
            <select
              required
              className="tc-input"
              value={userForm.roleId}
              onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value })}
            >
              <option value="">Select role...</option>
              {roles.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Allowed Branches</label>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => {
                const checked = userForm.allowedBranchIds.includes(b._id);
                return (
                  <label
                    key={b._id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setUserForm({
                          ...userForm,
                          allowedBranchIds: e.target.checked
                            ? [...userForm.allowedBranchIds, b._id]
                            : userForm.allowedBranchIds.filter((id) => id !== b._id),
                        })
                      }
                    />
                    {b.name}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setUserModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create User</Button>
          </div>
        </form>
      </Modal>

      {/* Custom Role Modal */}
      <Modal
        open={roleModal}
        onClose={() => setRoleModal(false)}
        title="Create Custom Role"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={createRole} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Role Name *</label>
              <input
                required
                placeholder="e.g. Inventory Auditor"
                className="tc-input"
                value={roleForm.name}
                onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Description</label>
              <input
                className="tc-input"
                value={roleForm.description}
                onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-2">Select Permissions *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto p-2 rounded-xl bg-bg-2 border border-line">
              {allPerms.map((p) => (
                <label key={p} className="flex items-center gap-1.5 text-[11px] font-mono cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roleForm.permissions.includes(p)}
                    onChange={(e) =>
                      setRoleForm({
                        ...roleForm,
                        permissions: e.target.checked
                          ? [...roleForm.permissions, p]
                          : roleForm.permissions.filter((x) => x !== p),
                      })
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setRoleModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Role</Button>
          </div>
        </form>
      </Modal>

      {/* Add Branch Modal */}
      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="Add Pharmacy Branch">
        <form onSubmit={createBranch} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Branch Name *</label>
              <input
                required
                placeholder="Banani Branch"
                className="tc-input"
                value={branchForm.name}
                onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Branch Code *</label>
              <input
                required
                placeholder="BNN-03"
                className="tc-input uppercase font-mono"
                value={branchForm.code}
                onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Phone</label>
              <input
                className="tc-input"
                value={branchForm.phone}
                onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Manager Name</label>
              <input
                className="tc-input"
                value={branchForm.managerName}
                onChange={(e) => setBranchForm({ ...branchForm, managerName: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Address</label>
            <input
              className="tc-input"
              value={branchForm.address}
              onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Branch Drug License No.</label>
            <input
              className="tc-input font-mono"
              value={branchForm.drugLicenseNumber}
              onChange={(e) => setBranchForm({ ...branchForm, drugLicenseNumber: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setBranchModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Branch</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
