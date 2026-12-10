'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users as UsersIcon,
  Shield,
  UserPlus,
  Trash2,
  CheckCircle2,
  X,
  Key,
  ShieldAlert,
  Crown,
  Briefcase,
  Headphones,
  Megaphone,
  Package,
  ShoppingCart,
  UserCircle,
  Search,
  Check,
  Minus,
  Loader2,
  Lock,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

import { adminApi } from '@/lib/admin-api';
import type {
  AdminStaffUser,
  AdminStaffUserRole,
  AdminStaffUserStatus,
  AdminStaffRole,
  AdminPermissionRow,
  AdminPermissionRole,
  AdminStaffFilters,
  AdminStaffUserInviteWrite,
  AdminStaffUserWrite,
} from '@/lib/admin-types';

type UsersTab = 'users' | 'roles' | 'permissions';
type UserStatus = AdminStaffUserStatus;
type StaffRole = AdminPermissionRole;
type PermissionRow = AdminPermissionRow;

type ExtendedStaffUser = AdminStaffUser & { permissions?: string[] };
type InviteWithPermissions = AdminStaffUserInviteWrite & { permissions: string[] };
type WriteWithPermissions = AdminStaffUserWrite & { permissions: string[] };

const STAFF_ROLES: AdminStaffUserRole[] = [
  'Administrator',
  'Manager',
  'Sales Staff',
  'Inventory Staff',
  'Marketing Staff',
  'Support Staff',
];

const ALL_ROLES_INCLUDING_CUSTOMER: StaffRole[] = [...STAFF_ROLES, 'Customer'];

interface NavPage {
  key: string;
  label: string;
  locked?: boolean;
  warning?: boolean;
}

interface NavSection {
  section: string;
  pages: NavPage[];
}

interface PagePreset {
  name: string;
  keys: string[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    section: 'Main',
    pages: [
      { key: 'overview', label: 'Overview' },
      { key: 'analytics', label: 'Analytics' },
      { key: 'reports', label: 'Reports' },
    ],
  },
  {
    section: 'Catalog',
    pages: [
      { key: 'products', label: 'Products' },
      { key: 'categories', label: 'Categories' },
      { key: 'brands', label: 'Brands' },
      { key: 'inventory', label: 'Inventory' },
      { key: 'suppliers', label: 'Suppliers' },
      { key: 'discounts', label: 'Discounts', warning: true },
      { key: 'reviews', label: 'Reviews' },
    ],
  },
  {
    section: 'Sales',
    pages: [
      { key: 'orders', label: 'Orders' },
      { key: 'pos', label: 'POS' },
      { key: 'transactions', label: 'Transactions', warning: true },
      { key: 'payments', label: 'Payments', warning: true },
      { key: 'shipping', label: 'Shipping' },
      { key: 'returns-refunds', label: 'Returns & Refunds', warning: true },
    ],
  },
  {
    section: 'Customers',
    pages: [
      { key: 'customers', label: 'Customers' },
      { key: 'users', label: 'Users', locked: true },
      { key: 'newsletter', label: 'Newsletter' },
    ],
  },
  {
    section: 'Marketing',
    pages: [
      { key: 'campaigns', label: 'Campaigns' },
      { key: 'social', label: 'Social' },
      { key: 'tiktok', label: 'TikTok Business' },
      { key: 'whatsapp', label: 'WhatsApp' },
      { key: 'banner', label: 'Banner' },
      { key: 'posters', label: 'Posters' },
    ],
  },
  {
    section: 'System',
    pages: [{ key: 'settings', label: 'Settings', locked: true }],
  },
];

const ALL_PAGES: NavPage[] = NAV_SECTIONS.flatMap((s) => s.pages);
const ALL_PAGE_KEYS = ALL_PAGES.map((p) => p.key);
const LOCKED_PAGE_KEYS = new Set(ALL_PAGES.filter((p) => p.locked).map((p) => p.key));
const WARNING_PAGE_KEYS = new Set(ALL_PAGES.filter((p) => p.warning).map((p) => p.key));

const PAGE_PRESETS: PagePreset[] = [
  {
    name: 'Store Manager',
    keys: [
      'overview',
      'analytics',
      'reports',
      'products',
      'categories',
      'brands',
      'inventory',
      'suppliers',
      'discounts',
      'reviews',
      'orders',
      'pos',
      'shipping',
      'returns-refunds',
    ],
  },
  {
    name: 'Catalog Manager',
    keys: [
      'overview',
      'products',
      'categories',
      'brands',
      'inventory',
      'suppliers',
      'discounts',
      'reviews',
    ],
  },
  {
    name: 'Order Manager',
    keys: ['overview', 'orders', 'pos', 'transactions', 'payments', 'shipping', 'returns-refunds'],
  },
  {
    name: 'Finance',
    keys: ['overview', 'analytics', 'reports', 'transactions', 'payments', 'returns-refunds', 'orders'],
  },
  {
    name: 'Customer Support',
    keys: ['overview', 'orders', 'customers', 'reviews', 'newsletter', 'whatsapp', 'returns-refunds'],
  },
  {
    name: 'Marketing',
    keys: [
      'overview',
      'analytics',
      'campaigns',
      'social',
      'tiktok',
      'whatsapp',
      'banner',
      'posters',
      'discounts',
      'reviews',
    ],
  },
];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Crown,
  Briefcase,
  ShoppingCart,
  Package,
  Megaphone,
  Headphones,
  UserCircle,
  Shield,
};

const resolveIcon = (name: string) => ICON_MAP[name] ?? Shield;

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: AdminStaffUserRole;
  status: UserStatus;
  lastLogin: string;
  department: string;
  permissions: string[];
  raw: ExtendedStaffUser;
}

interface RoleCard {
  id: string;
  name: StaffRole;
  description: string;
  userCount: number;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  scope: string;
  isCustomer: boolean;
}

function humaniseLastLogin(iso: string | null): string {
  if (!iso) return 'Never';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 'Never';
  const diff = Date.now() - t;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
}

function initialsOf(name: string, fallback = ''): string {
  const source = (name || fallback).trim();
  if (!source) return '??';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function toUserRow(u: ExtendedStaffUser): UserRow {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    lastLogin: humaniseLastLogin(u.last_login_at),
    department: u.department,
    permissions: Array.isArray(u.permissions) ? u.permissions : [],
    raw: u,
  };
}

function toRoleCard(r: AdminStaffRole, userCount: number): RoleCard {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    userCount,
    color: r.color,
    icon: resolveIcon(r.icon),
    scope: r.scope,
    isCustomer: r.is_customer,
  };
}

function pagesOfLabel(count: number): string {
  if (count === 0) return 'No page access';
  if (count === ALL_PAGE_KEYS.length) return 'All pages';
  return `${count} page${count === 1 ? '' : 's'}`;
}

function PageSelector({
  value,
  onChange,
  preset,
  onPresetChange,
}: {
  value: string[];
  onChange: (keys: string[]) => void;
  preset: string;
  onPresetChange: (name: string) => void;
}) {
  const toggle = (key: string) => {
    if (LOCKED_PAGE_KEYS.has(key)) return;
    onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  };

  const applyPreset = (name: string) => {
    onPresetChange(name);
    if (name === 'Custom') return;
    const found = PAGE_PRESETS.find((p) => p.name === name);
    if (!found) return;
    onChange(found.keys.filter((k) => !LOCKED_PAGE_KEYS.has(k)));
  };

  const selectAll = () => {
    onPresetChange('Custom');
    onChange(ALL_PAGE_KEYS.filter((k) => !LOCKED_PAGE_KEYS.has(k)));
  };

  const clearAll = () => {
    onPresetChange('Custom');
    onChange([]);
  };

  const selectedCount = value.filter((k) => !LOCKED_PAGE_KEYS.has(k)).length;

  return (
    <div className="rounded border border-slate-200 bg-slate-50/50">
      <div className="px-2 py-2 border-b border-slate-200 bg-white rounded-t flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Key className="w-3.5 h-3.5 text-blue-950 shrink-0" />
          <p className="text-[13px] font-semibold text-slate-800 truncate">Page access</p>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto -mx-1 px-1">
          <select
            value={preset}
            onChange={(e) => applyPreset(e.target.value)}
            className="bg-white border border-slate-200 rounded px-2 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
          >
            <option value="Custom">Custom selection</option>
            {PAGE_PRESETS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={selectAll}
            className="px-2 py-1.5 rounded bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-[13px] font-medium whitespace-nowrap"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="px-2 py-1.5 rounded bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Clear
          </button>
        </div>
      </div>

      <div className="p-2 space-y-2 max-h-[340px] overflow-y-auto">
        {NAV_SECTIONS.map((section) => {
          const sectionEnabled = section.pages.filter(
            (p) => !LOCKED_PAGE_KEYS.has(p.key) && value.includes(p.key),
          ).length;
          const sectionSelectable = section.pages.filter((p) => !LOCKED_PAGE_KEYS.has(p.key)).length;
          return (
            <div key={section.section} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide">
                  {section.section}
                </p>
                <span className="text-[13px] text-slate-400">
                  {sectionEnabled}/{sectionSelectable}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {section.pages.map((page) => {
                  const isLocked = LOCKED_PAGE_KEYS.has(page.key);
                  const isWarning = WARNING_PAGE_KEYS.has(page.key);
                  const isChecked = isLocked ? true : value.includes(page.key);
                  return (
                    <button
                      key={page.key}
                      type="button"
                      onClick={() => toggle(page.key)}
                      disabled={isLocked}
                      title={
                        isLocked
                          ? 'Superadmin only — cannot be granted'
                          : isWarning
                            ? 'Sensitive — grants access to money or high-risk data'
                            : undefined
                      }
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[13px] transition whitespace-nowrap ${isLocked
                          ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                          : isChecked
                            ? 'bg-blue-950 text-white border-blue-950 hover:bg-blue-900 active:bg-blue-950'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 active:bg-slate-100'
                        }`}
                    >
                      {isLocked ? (
                        <Lock className="w-3 h-3 shrink-0" />
                      ) : isChecked ? (
                        <Check className="w-3 h-3 shrink-0" />
                      ) : (
                        <span className="w-3 h-3 rounded-sm border border-slate-300 inline-block shrink-0" />
                      )}
                      <span className="truncate">{page.label}</span>
                      {isWarning && !isLocked && (
                        <AlertTriangle
                          className={`w-3 h-3 shrink-0 ${isChecked ? 'text-amber-300' : 'text-amber-500'}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-2 py-1.5 border-t border-slate-200 bg-white rounded-b flex items-center justify-between gap-2 text-[13px]">
        <span className="text-slate-500">
          {selectedCount} of {ALL_PAGE_KEYS.length - LOCKED_PAGE_KEYS.size} pages selected
        </span>
        <span className="text-slate-400 inline-flex items-center gap-1">
          <Lock className="w-3 h-3" />
          {LOCKED_PAGE_KEYS.size} locked to superadmin
        </span>
      </div>
    </div>
  );
}

export default function UsersAndRolesPage() {
  const [activeTab, setActiveTab] = useState<UsersTab>('users');

  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleCard[]>([]);
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<AdminStaffUserRole | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserRow | null>(null);

  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminStaffUserRole>('Sales Staff');
  const [inviteDepartment, setInviteDepartment] = useState('Sales');
  const [inviteMessage, setInviteMessage] = useState(
    'Hey! Join our merchant dashboard to manage store operations and M-Pesa payments.',
  );
  const [invitePermissions, setInvitePermissions] = useState<string[]>(['overview']);
  const [invitePreset, setInvitePreset] = useState<string>('Custom');

  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [editPreset, setEditPreset] = useState<string>('Custom');

  const [saving, setSaving] = useState(false);

  const anyModalOpen = inviteOpen || editOpen || deleteOpen;

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [anyModalOpen]);

  const closeAll = () => {
    setInviteOpen(false);
    setEditOpen(false);
    setDeleteOpen(false);
  };

  const toast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    (async () => {
      try {
        const [u, r, p] = await Promise.all([
          adminApi.users.list({}).then((raw) => raw.map((x) => toUserRow(x as ExtendedStaffUser))),
          adminApi.users.roles.list().then((raw) => raw.map((rc) => toRoleCard(rc, 0))),
          adminApi.users.permissions.get(),
        ]);

        if (cancelled) return;

        setUsers(u);

        const counts: Record<string, number> = {};
        for (const user of u) {
          counts[user.role] = (counts[user.role] ?? 0) + 1;
        }
        setRoles(r.map((rc) => ({ ...rc, userCount: counts[rc.name] ?? 0 })));

        setPermissions(p);
        setInitialLoaded(true);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!initialLoaded) return;

    const ac = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const filters: AdminStaffFilters = {};
        if (roleFilter) filters.role = roleFilter;
        if (searchQuery.trim()) filters.q = searchQuery.trim();

        const raw = await adminApi.users.list(filters, ac.signal);
        if (ac.signal.aborted) return;
        setUsers(raw.map((x) => toUserRow(x as ExtendedStaffUser)));
      } catch {
        /* noop */
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [roleFilter, searchQuery, initialLoaded]);

  const groupedPermissions = useMemo(
    () =>
      permissions.reduce<Record<string, PermissionRow[]>>((acc, row) => {
        if (!acc[row.group]) acc[row.group] = [];
        acc[row.group].push(row);
        return acc;
      }, {}),
    [permissions],
  );

  const totalUsersInFilter = useMemo(() => users.length, [users]);

  const administratorExists = useMemo(
    () => roles.some((r) => r.name === 'Administrator' && r.userCount > 0),
    [roles],
  );

  const assignableRoles = useMemo(
    () => STAFF_ROLES.filter((r) => r !== 'Administrator' || !administratorExists),
    [administratorExists],
  );

  const refreshUsers = useCallback(async () => {
    const filters: AdminStaffFilters = {};
    if (roleFilter) filters.role = roleFilter;
    if (searchQuery.trim()) filters.q = searchQuery.trim();
    const raw = await adminApi.users.list(filters);
    return raw.map((x) => toUserRow(x as ExtendedStaffUser));
  }, [roleFilter, searchQuery]);

  const resetInviteForm = () => {
    setInviteName('');
    setInviteEmail('');
    setInviteRole('Sales Staff');
    setInviteDepartment('Sales');
    setInviteMessage(
      'Hey! Join our merchant dashboard to manage store operations and M-Pesa payments.',
    );
    setInvitePermissions(['overview']);
    setInvitePreset('Custom');
  };

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invitePermissions.length === 0) {
      toast('Select at least one page for this staff member');
      return;
    }
    setSaving(true);
    try {
      const payload: InviteWithPermissions = {
        name: inviteName,
        email: inviteEmail,
        role: inviteRole,
        department: inviteDepartment,
        message: inviteMessage,
        permissions: invitePermissions,
      };

      await adminApi.users.invites.create(payload);

      setInviteOpen(false);
      toast(`Invitation sent to ${inviteEmail}`);

      const refreshed = await refreshUsers();
      setUsers(refreshed);
      resetInviteForm();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to send invite');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (user: UserRow) => {
    setSelectedUser(user);
    setEditPermissions(user.permissions);
    setEditPreset('Custom');
    setEditOpen(true);
  };

  const saveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (editPermissions.length === 0) {
      toast('Select at least one page for this staff member');
      return;
    }
    setSaving(true);
    try {
      const payload: WriteWithPermissions = {
        name: selectedUser.name,
        role: selectedUser.role,
        status: selectedUser.status,
        department: selectedUser.department,
        permissions: editPermissions,
      };
      const updated = await adminApi.users.update(selectedUser.id, payload);
      const updatedRow = toUserRow(updated as ExtendedStaffUser);
      setUsers((prev) => prev.map((u) => (u.id === updatedRow.id ? updatedRow : u)));
      setEditOpen(false);
      toast(`Updated ${updatedRow.name}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const toggleSuspend = async (user: UserRow) => {
    try {
      const { status } = await adminApi.users.toggleSuspend(user.id);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, status } : u)));
      toast(`${user.name} marked ${status.toLowerCase()}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to toggle status');
    }
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setSaving(true);
    try {
      await adminApi.users.remove(userToDelete.id);
      const deletedRole = userToDelete.role;
      setUsers((prev) => prev.filter((u) => u.id !== userToDelete.id));
      setRoles((prev) =>
        prev.map((r) =>
          r.name === deletedRole ? { ...r, userCount: Math.max(0, r.userCount - 1) } : r,
        ),
      );
      setDeleteOpen(false);
      setUserToDelete(null);
      toast('Staff account deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to remove user');
    } finally {
      setSaving(false);
    }
  };

  const togglePermission = (moduleIdx: number, role: StaffRole) => {
    if (role === 'Administrator') {
      toast('Administrator permissions cannot be modified');
      return;
    }
    setPermissions((prev) =>
      prev.map((row, i) =>
        i === moduleIdx ? { ...row, roles: { ...row.roles, [role]: !row.roles[role] } } : row,
      ),
    );
  };

  const savePermissions = async () => {
    setSaving(true);
    try {
      await adminApi.users.permissions.save({ permissions });
      toast('Permission matrix saved');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save matrix');
    } finally {
      setSaving(false);
    }
  };

  const resetPassword = async () => {
    if (!selectedUser) return;
    try {
      await adminApi.users.resetPassword(selectedUser.id);
      toast(`Password reset link sent to ${selectedUser.email}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to send reset link');
    }
  };

  const statusBadge = (s: UserStatus) =>
    s === 'Active'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : s === 'Invited'
        ? 'bg-blue-50 text-blue-950 border-blue-100'
        : 'bg-red-50 text-red-600 border-red-100';

  const roleBadgeColor = (role: AdminStaffUserRole) => {
    const r = roles.find((x) => x.name === role);
    return r?.color ?? 'bg-slate-50 text-slate-700 border-slate-200';
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16 relative">
      {toastMessage && (
        <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-3 sm:right-3 z-[110] bg-slate-900 text-white px-3 py-2.5 rounded shadow-lg flex items-start sm:items-center gap-2 text-[13px] max-w-full sm:max-w-md">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
          <span className="min-w-0 flex-1 break-words">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white shrink-0 p-0.5 -mr-1"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-3 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold text-slate-900 truncate">Users & Roles</h1>
            <p className="text-[13px] text-slate-500 mt-0.5 break-words">
              Staff accounts and page-level access control
            </p>
          </div>
          <button
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 bg-blue-950 hover:bg-blue-900 active:bg-blue-950 text-white font-medium px-3 py-2.5 sm:py-2 rounded text-[13px] transition w-full sm:w-auto shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite staff</span>
          </button>
        </div>

        <div className="max-w-[1700px] mx-auto px-2 flex items-center gap-0.5 border-t border-slate-100 pt-2 overflow-x-auto">
          {[
            { id: 'users' as const, label: 'Staff users', icon: UsersIcon, count: users.length },
            { id: 'roles' as const, label: 'Roles', icon: Shield, count: roles.length },
            {
              id: 'permissions' as const,
              label: 'Permission matrix',
              icon: Key,
              count: permissions.length,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 sm:py-2 rounded text-[13px] font-medium border-b-2 transition whitespace-nowrap ${isActive
                    ? 'border-blue-950 text-blue-950'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 active:bg-slate-100'
                  }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-950' : 'text-slate-400'}`}
                />
                {tab.label}
                <span
                  className={`px-1.5 py-0.5 rounded text-[13px] ${isActive ? 'bg-blue-950 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-0.5 py-2 space-y-2">
        {loadError && (
          <div className="bg-red-50 border border-red-200 rounded p-3 sm:p-2 text-[13px] text-red-700 break-words">
            {loadError}
          </div>
        )}

        {loading && (
          <div className="bg-white border border-slate-200 rounded p-8 flex items-center justify-center gap-2 text-slate-500 text-[13px]">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading…
          </div>
        )}

        {!loading && activeTab === 'users' && (
          <>
            <div className="bg-white border border-slate-200 rounded p-2 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search staff by name, email, department…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded pl-9 pr-3 py-2.5 sm:py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5">
                <button
                  onClick={() => setRoleFilter(null)}
                  className={`px-2.5 py-1.5 rounded text-[13px] font-medium transition whitespace-nowrap shrink-0 ${roleFilter === null
                      ? 'bg-blue-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-slate-300'
                    }`}
                >
                  All roles
                </button>
                {STAFF_ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1.5 rounded text-[13px] font-medium transition whitespace-nowrap shrink-0 ${roleFilter === r
                        ? 'bg-blue-950 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-slate-300'
                      }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-3 sm:px-2 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-slate-700 truncate">Staff accounts</p>
                <p className="text-[13px] text-slate-500 shrink-0">{totalUsersInFilter} staff</p>
              </div>
              <div className="overflow-x-auto -mx-0">
                <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-2 px-2 font-medium">User</th>
                      <th className="py-2 px-2 font-medium">Department</th>
                      <th className="py-2 px-2 font-medium">Role</th>
                      <th className="py-2 px-2 font-medium">Page access</th>
                      <th className="py-2 px-2 font-medium">Status</th>
                      <th className="py-2 px-2 font-medium">Last login</th>
                      <th className="py-2 px-2 w-56"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-[13px]">
                          No staff users match your filters.
                        </td>
                      </tr>
                    ) : (
                      users.map((usr) => (
                        <tr key={usr.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-blue-950 text-white flex items-center justify-center text-[13px] font-semibold shrink-0">
                                {initialsOf(usr.name, usr.email)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate max-w-[180px]">
                                  {usr.name}
                                </p>
                                <p className="text-[13px] text-slate-400 truncate max-w-[180px]">
                                  {usr.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-slate-600 whitespace-nowrap">
                            {usr.department}
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-medium border whitespace-nowrap ${roleBadgeColor(
                                usr.role,
                              )}`}
                            >
                              {usr.role}
                            </span>
                          </td>
                          <td className="py-2 px-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 whitespace-nowrap">
                              <Key className="w-3 h-3 text-slate-400" />
                              {pagesOfLabel(usr.permissions.length)}
                            </span>
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium border whitespace-nowrap ${statusBadge(
                                usr.status,
                              )}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${usr.status === 'Active'
                                    ? 'bg-emerald-500'
                                    : usr.status === 'Invited'
                                      ? 'bg-blue-500'
                                      : 'bg-red-500'
                                  }`}
                              />
                              {usr.status}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-slate-500 whitespace-nowrap">
                            {usr.lastLogin}
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => openEdit(usr)}
                                className="px-2.5 py-2 rounded bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-medium text-[13px] whitespace-nowrap"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => toggleSuspend(usr)}
                                className={`px-2.5 py-2 rounded font-medium text-[13px] border transition whitespace-nowrap ${usr.status === 'Suspended'
                                    ? 'bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50 active:bg-emerald-100'
                                    : 'bg-white border-amber-200 text-amber-700 hover:bg-amber-50 active:bg-amber-100'
                                  }`}
                              >
                                {usr.status === 'Suspended' ? 'Activate' : 'Suspend'}
                              </button>
                              <button
                                onClick={() => {
                                  if (usr.role === 'Administrator') {
                                    toast('The primary administrator cannot be deleted');
                                    return;
                                  }
                                  setUserToDelete(usr);
                                  setDeleteOpen(true);
                                }}
                                disabled={usr.role === 'Administrator'}
                                className="p-2 rounded bg-white border border-red-200 text-red-600 hover:bg-red-50 active:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0"
                                title={usr.role === 'Administrator' ? 'Primary administrator cannot be deleted' : 'Delete staff user'}
                                aria-label="Delete user"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {!loading && activeTab === 'roles' && (
          <div className="space-y-2">
            <div className="bg-white border border-slate-200 rounded p-3 sm:p-2">
              <p className="text-[13px] font-semibold text-slate-900">Role catalogue</p>
              <p className="text-[13px] text-slate-500 break-words">
                {STAFF_ROLES.length} staff roles + 1 customer account type
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {roles.map((role) => {
                const Icon = role.icon;
                return (
                  <div
                    key={role.id}
                    className={`bg-white border rounded p-3 sm:p-2 space-y-2 flex flex-col justify-between ${role.isCustomer ? 'border-slate-300 bg-slate-50/50' : 'border-slate-200'
                      }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-9 h-9 rounded flex items-center justify-center border shrink-0 ${role.color}`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-slate-900 truncate">
                              {role.name}
                            </p>
                            <p className="text-[13px] text-slate-500 truncate">{role.scope}</p>
                          </div>
                        </div>
                        <span className="text-[13px] text-slate-500 shrink-0">
                          {role.userCount} users
                        </span>
                      </div>
                      <p className="text-[13px] text-slate-600 mt-2 leading-relaxed break-words">
                        {role.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[13px] text-slate-400 font-mono truncate">
                        {role.isCustomer ? 'Read-only · external' : 'Internal staff'}
                      </span>
                      <button
                        onClick={() => setActiveTab('permissions')}
                        className="px-2 py-2 rounded-sm bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-medium text-[13px] transition whitespace-nowrap shrink-0"
                      >
                        View permissions
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!loading && activeTab === 'permissions' && (
          <div className="space-y-2">
            <div className="bg-white border border-slate-200 rounded p-3 sm:p-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-slate-900">Permission matrix</p>
                <p className="text-[13px] text-slate-500 break-words">
                  Toggle access per module for each role. Administrator access is locked.
                </p>
              </div>
              <button
                onClick={savePermissions}
                disabled={saving}
                className="bg-blue-950 hover:bg-blue-900 active:bg-blue-950 disabled:opacity-60 text-white font-medium px-3 py-2.5 sm:py-2 rounded text-[13px] transition inline-flex items-center justify-center gap-1.5 w-full sm:w-auto shrink-0"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save matrix
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-2 px-3 font-medium sticky left-0 bg-slate-50 z-10 min-w-[220px]">
                        Module
                      </th>
                      {ALL_ROLES_INCLUDING_CUSTOMER.map((r) => (
                        <th key={r} className="py-2 px-2 font-medium text-center whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            {r === 'Administrator' && <Crown className="w-3 h-3 text-red-600" />}
                            {r === 'Customer' && <UserCircle className="w-3 h-3 text-slate-500" />}
                            {r}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {Object.entries(groupedPermissions).map(([group, rows]) => (
                      <React.Fragment key={group}>
                        <tr className="bg-slate-100/70">
                          <td
                            colSpan={ALL_ROLES_INCLUDING_CUSTOMER.length + 1}
                            className="py-1.5 px-3 text-[13px] font-semibold text-slate-600 uppercase"
                          >
                            {group}
                          </td>
                        </tr>
                        {rows.map((row) => {
                          const moduleIdx = permissions.findIndex((p) => p.module === row.module);
                          return (
                            <tr key={row.module} className="hover:bg-slate-50">
                              <td className="py-2 px-2 font-medium text-slate-800 sticky left-0 bg-white z-10">
                                {row.module}
                              </td>
                              {ALL_ROLES_INCLUDING_CUSTOMER.map((role) => {
                                const enabled = row.roles[role];
                                const isAdmin = role === 'Administrator';
                                return (
                                  <td key={role} className="py-2 px-2 text-center">
                                    <button
                                      onClick={() => togglePermission(moduleIdx, role)}
                                      disabled={isAdmin}
                                      className={`w-8 h-8 sm:w-7 sm:h-7 rounded inline-flex items-center justify-center border transition ${enabled
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 active:bg-emerald-200'
                                          : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100 active:bg-slate-200'
                                        } ${isAdmin ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'}`}
                                      title={
                                        isAdmin
                                          ? 'Administrator always has full access'
                                          : enabled
                                            ? 'Revoke access'
                                            : 'Grant access'
                                      }
                                    >
                                      {enabled ? (
                                        <Check className="w-3.5 h-3.5" />
                                      ) : (
                                        <Minus className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-4 flex-wrap text-[13px]">
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
                <span className="text-slate-600">Granted</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded bg-slate-50 text-slate-400 border border-slate-200 inline-flex items-center justify-center">
                  <Minus className="w-3 h-3" />
                </span>
                <span className="text-slate-600">Denied</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center justify-center opacity-90">
                  <Check className="w-3 h-3" />
                </span>
                <span className="text-slate-600">Administrator (locked)</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {inviteOpen && (
        <Modal
          onClose={closeAll}
          title="Invite staff member"
          subtitle="Assign page access, then send the invite email"
          maxWidth="max-w-2xl"
        >
          <form onSubmit={sendInvite} className="space-y-2 text-[13px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Field
                label="Full name"
                value={inviteName}
                onChange={setInviteName}
                placeholder="e.g. David Kamau"
                required
              />
              <Field
                label="Work email"
                type="email"
                value={inviteEmail}
                onChange={setInviteEmail}
                placeholder="david@razestore.co.ke"
                required
              />
            </div>

            <PageSelector
              value={invitePermissions}
              onChange={setInvitePermissions}
              preset={invitePreset}
              onPresetChange={setInvitePreset}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block font-medium text-slate-700 mb-1">Assigned role (label)</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as AdminStaffUserRole)}
                  className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 sm:py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                label="Department"
                value={inviteDepartment}
                onChange={setInviteDepartment}
                placeholder="e.g. Sales"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Personal message</label>
              <textarea
                rows={2}
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded p-2">
              <p className="text-blue-800 text-[13px] break-words">
                The staff member will receive an email link to set their password. Once registered,
                they will land directly on their first assigned page and only see the pages you
                selected.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={closeAll}
                className="bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-medium px-3 py-2.5 sm:py-2 rounded text-[13px] w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-950 hover:bg-blue-900 active:bg-blue-950 disabled:opacity-60 text-white font-medium px-3 py-2.5 sm:py-2 rounded text-[13px] inline-flex items-center justify-center gap-1.5 w-full sm:w-auto"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Send invitation
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editOpen && selectedUser && (
        <Modal
          onClose={closeAll}
          title="Edit staff account"
          subtitle="Update profile, status, or page access"
          maxWidth="max-w-2xl"
        >
          <form onSubmit={saveUserEdit} className="space-y-2 text-[13px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Field
                label="Full name"
                value={selectedUser.name}
                onChange={(v) => setSelectedUser({ ...selectedUser, name: v })}
                required
              />
              <div>
                <label className="block font-medium text-slate-700 mb-1">Email address</label>
                <input
                  type="email"
                  disabled
                  value={selectedUser.email}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-2.5 sm:py-2 text-[13px] text-slate-500 cursor-not-allowed break-all"
                />
              </div>
            </div>

            <PageSelector
              value={editPermissions}
              onChange={setEditPermissions}
              preset={editPreset}
              onPresetChange={setEditPreset}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block font-medium text-slate-700 mb-1">Assigned role (label)</label>
                <select
                  value={selectedUser.role}
                  onChange={(e) =>
                    setSelectedUser({
                      ...selectedUser,
                      role: e.target.value as AdminStaffUserRole,
                    })
                  }
                  className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 sm:py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                >
                  {STAFF_ROLES.filter(
                    (r) =>
                      r !== 'Administrator' ||
                      selectedUser.role === 'Administrator' ||
                      !administratorExists,
                  ).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                label="Department"
                value={selectedUser.department}
                onChange={(v) => setSelectedUser({ ...selectedUser, department: v })}
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Account status</label>
              <select
                value={selectedUser.status}
                onChange={(e) =>
                  setSelectedUser({
                    ...selectedUser,
                    status: e.target.value as UserStatus,
                  })
                }
                className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 sm:py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              >
                <option value="Active">Active</option>
                <option value="Invited">Invited</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>

            <button
              type="button"
              onClick={resetPassword}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-medium py-2.5 sm:py-2 rounded text-[13px]"
            >
              <Key className="w-3.5 h-3.5 text-blue-950" />
              Reset password & send link
            </button>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={closeAll}
                className="bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-medium px-3 py-2.5 sm:py-2 rounded text-[13px] w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-950 hover:bg-blue-900 active:bg-blue-950 disabled:opacity-60 text-white font-medium px-3 py-2.5 sm:py-2 rounded text-[13px] inline-flex items-center justify-center gap-1.5 w-full sm:w-auto"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteOpen && userToDelete && (
        <Modal onClose={closeAll} maxWidth="max-w-md">
          <div className="text-center space-y-2 text-[13px]">
            <div className="w-10 h-10 rounded bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Remove staff account?</h3>
              <p className="text-slate-500 mt-1 break-words">
                Remove <span className="font-medium text-slate-800">{userToDelete.name}</span>?
                Active orders and logs will be reassigned to the primary administrator.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row justify-center gap-2 pt-1">
              <button
                onClick={closeAll}
                className="flex-1 bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-medium py-2.5 sm:py-2 rounded text-[13px]"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={saving}
                className="flex-1 bg-red-600 hover:bg-red-500 active:bg-red-700 disabled:opacity-60 text-white font-medium py-2.5 sm:py-2 rounded text-[13px] inline-flex items-center justify-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm delete
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  children,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-md',
}: {
  children: React.ReactNode;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidth?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3"
      onClick={onClose}
    >
      <div
        className={`bg-white border border-slate-200 rounded w-full ${maxWidth} max-h-[92vh] sm:max-h-[90vh] flex flex-col shadow-xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-start justify-between gap-2 px-3 sm:px-2 py-3 sm:py-2 border-b border-slate-200 shrink-0">
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-slate-900 truncate">{title}</h3>
              {subtitle && (
                <p className="text-[13px] text-slate-500 mt-0.5 break-words">{subtitle}</p>
              )}
            </div>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded hover:bg-slate-100 active:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-3 sm:p-3">{children}</div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className="block font-medium text-slate-700 mb-1">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 sm:py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
      />
    </label>
  );
}