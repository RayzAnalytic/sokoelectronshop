'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  DollarSign,
  Download,
  Edit3,
  Eye,
  Heart,
  Inbox as InboxIcon,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MoreVertical,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import type {
  AdminCustomerDetail,
  AdminCustomerFilters,
  AdminCustomerFull,
  AdminCustomerListResponse,
  AdminCustomerStatsFull,
  AdminDirectOrder,
  AdminFollowUp,
  AdminFollowUpWrite,
  AdminInboxConversation,
  AdminLead,
  AdminLeadWrite,
  AdminMarketingConsent,
  AdminSupportTicket,
  AdminSupportTicketWrite,
} from '@/lib/admin-types';

type StorefrontSegment = NonNullable<AdminCustomerFilters['segment']>;

interface DirectSegmentRow {
  id: number | string;
  name: string;
  slug?: string;
  description?: string;
  color?: string;
  memberCount: number;
}

interface ActivityItem {
  id: string;
  icon: React.ReactNode;
  title: string;
  detail: string;
  time: string;
}

type UnifiedTab =
  | 'customers'
  | 'direct-customers'
  | 'leads'
  | 'inbox'
  | 'followups'
  | 'segments'
  | 'tickets'
  | 'activity';

const STOREFRONT_SEGMENTS: StorefrontSegment[] = [
  'VIP',
  'Loyal',
  'New',
  'At Risk',
  'Churned',
  'Regular',
] as StorefrontSegment[];

const DIRECT_SEGMENTS = [
  'New',
  'Repeat',
  'VIP',
  'Regular',
  'Wholesale',
  'COD Risk',
  'Inactive',
] as const;

const ORDER_COUNT_OPTIONS = ['1', '2-5', '5+'];
const SPENT_RANGE_OPTIONS = ['100k+', '50k-100k', '<50k'];
const SPENT_LABELS: Record<string, string> = {
  '100k+': 'KES 100k+ (VIP)',
  '50k-100k': 'KES 50k–100k',
  '<50k': 'Under KES 50k',
};

const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Interested',
  'Negotiating',
  'Awaiting Decision',
  'Converted',
  'Lost',
] as const;

const TICKET_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const;

const KES = (n: number | string | null | undefined): string => {
  if (n === null || n === undefined) return 'KES —';
  const num = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(num)) return 'KES —';
  return `KES ${num.toLocaleString('en-KE')}`;
};

const NUM = (n: number | string | null | undefined): string => {
  const num = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(num)) return '—';
  return num.toLocaleString('en-KE');
};

const pct = (n: number | string | null | undefined): string => {
  const num = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(num)) return '—';
  return `${num.toFixed(1)}%`;
};

const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  try {
    return new Date(ts).toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
};

const formatAgo = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
};

const channelLabel = (c: string | null | undefined): string => {
  if (c === 'whatsapp') return 'WhatsApp';
  if (c === 'tiktok_dm') return 'TikTok DM';
  if (c === 'tiktok_comment') return 'TikTok Comment';
  if (c === 'instagram_dm') return 'Instagram DM';
  if (c === 'live') return 'TikTok LIVE';
  if (c === 'video_dm') return 'Video DM';
  if (c === 'bio_link') return 'Bio Link';
  if (c === 'phone') return 'Phone';
  if (c === 'email') return 'Email';
  return String(c || '').charAt(0).toUpperCase() + String(c || '').slice(1);
};

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

const storefrontSegmentBadge = (s: string) =>
  s === 'VIP'
    ? 'bg-amber-50 text-amber-800 border-amber-100'
    : s === 'Loyal'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : s === 'New'
        ? 'bg-blue-50 text-blue-950 border-blue-100'
        : s === 'At Risk'
          ? 'bg-red-50 text-red-600 border-red-100'
          : s === 'Churned'
            ? 'bg-slate-100 text-slate-600 border-slate-200'
            : 'bg-slate-50 text-slate-700 border-slate-200';

const directSegmentBadge = (s: string) =>
  s === 'VIP'
    ? 'bg-amber-50 text-amber-800 border-amber-100'
    : s === 'Repeat'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : s === 'New'
        ? 'bg-blue-50 text-blue-950 border-blue-100'
        : s === 'COD Risk' || s === 'Inactive'
          ? 'bg-red-50 text-red-600 border-red-100'
          : s === 'Wholesale'
            ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
            : 'bg-slate-50 text-slate-700 border-slate-200';

const ticketStatusBadge = (s: string) =>
  s === 'Open'
    ? 'bg-amber-50 text-amber-700 border-amber-100'
    : s === 'In Progress' || s === 'Waiting for Staff'
      ? 'bg-blue-50 text-blue-950 border-blue-100'
      : s === 'Waiting for Customer'
        ? 'bg-amber-50 text-amber-700 border-amber-100'
        : s === 'Resolved' || s === 'Closed'
          ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
          : 'bg-slate-100 text-slate-600 border-slate-200';

const priorityBadge = (p: string) =>
  p === 'Urgent'
    ? 'bg-red-50 text-red-600 border-red-100'
    : p === 'High'
      ? 'bg-amber-50 text-amber-700 border-amber-100'
      : p === 'Medium' || p === 'Normal'
        ? 'bg-blue-50 text-blue-950 border-blue-100'
        : 'bg-slate-100 text-slate-600 border-slate-200';

const channelBadge = (c: string) =>
  c === 'WhatsApp' || c === 'whatsapp'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
    : c === 'Email' || c === 'email'
      ? 'bg-blue-50 text-blue-950 border-blue-100'
      : c === 'SMS'
        ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
        : c === 'tiktok_dm' || c === 'tiktok_comment' || c === 'instagram_dm'
          ? 'bg-blue-50 text-blue-950 border-blue-100'
          : 'bg-amber-50 text-amber-700 border-amber-100';

export default function CustomersPage() {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16 relative">
      {selectedCustomerId ? (
        <CustomerDetailPage
          customerId={selectedCustomerId}
          onBack={() => setSelectedCustomerId(null)}
        />
      ) : (
        <UnifiedCustomersWorkspace onSelectStorefrontCustomer={setSelectedCustomerId} />
      )}
    </div>
  );
}

function UnifiedCustomersWorkspace({
  onSelectStorefrontCustomer,
}: {
  onSelectStorefrontCustomer: (id: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<UnifiedTab>('customers');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Storefront customers state (dashboard/customers)
  const [sfData, setSfData] = useState<AdminCustomerListResponse | null>(null);
  const [sfLoading, setSfLoading] = useState(true);
  const [sfError, setSfError] = useState<string | null>(null);
  const [sfSearch, setSfSearch] = useState('');
  const [sfSegment, setSfSegment] = useState<StorefrontSegment | null>(null);
  const [sfOrdersFilter, setSfOrdersFilter] = useState<string | null>(null);
  const [sfSpentFilter, setSfSpentFilter] = useState<string | null>(null);
  const [sfSelectedIds, setSfSelectedIds] = useState<string[]>([]);

  // Direct / TikTok CRM state (dashboard/direct_orders)
  const [directLoading, setDirectLoading] = useState(true);
  const [directError, setDirectError] = useState<string | null>(null);
  const [directCustomers, setDirectCustomers] = useState<AdminCustomerFull[]>([]);
  const [directStats, setDirectStats] = useState<AdminCustomerStatsFull | null>(null);
  const [inbox, setInbox] = useState<AdminInboxConversation[]>([]);
  const [directOrders, setDirectOrders] = useState<AdminDirectOrder[]>([]);
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [followups, setFollowups] = useState<AdminFollowUp[]>([]);
  const [directTickets, setDirectTickets] = useState<AdminSupportTicket[]>([]);
  const [directSegments, setDirectSegments] = useState<DirectSegmentRow[]>([]);

  const [directSearch, setDirectSearch] = useState('');
  const [directSegmentFilter, setDirectSegmentFilter] = useState<string | null>(null);
  const [selectedDirectCustomer, setSelectedDirectCustomer] = useState<AdminCustomerFull | null>(null);

  const [inboxChannelFilter, setInboxChannelFilter] = useState<string | null>(null);
  const [inboxSearch, setInboxSearch] = useState('');
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [followupModalOpen, setFollowupModalOpen] = useState(false);

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3200);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  const anyModalOpen =
    Boolean(selectedDirectCustomer) ||
    leadModalOpen ||
    ticketModalOpen ||
    followupModalOpen;

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedDirectCustomer(null);
        setLeadModalOpen(false);
        setTicketModalOpen(false);
        setFollowupModalOpen(false);
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [anyModalOpen]);

  // Fetch Storefront Customers
  const fetchStorefrontCustomers = useCallback(async () => {
    setSfLoading(true);
    setSfError(null);
    try {
      const filters: AdminCustomerFilters = {};
      if (sfSearch.trim()) filters.search = sfSearch.trim();
      if (sfSegment) filters.segment = sfSegment;
      if (sfOrdersFilter) filters.orders = sfOrdersFilter as '1' | '2-5' | '5+';
      if (sfSpentFilter) filters.spent = sfSpentFilter as '100k+' | '50k-100k' | '<50k';

      const res = await adminApi.customers.list(filters);
      setSfData(res);
    } catch (err) {
      setSfError(err instanceof Error ? err.message : 'Failed to load customers.');
    } finally {
      setSfLoading(false);
    }
  }, [sfSearch, sfSegment, sfOrdersFilter, sfSpentFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchStorefrontCustomers();
    }, 250);
    return () => clearTimeout(t);
  }, [fetchStorefrontCustomers]);

  // Fetch Direct Orders CRM Data
  const fetchDirectCrm = useCallback(async () => {
    setDirectLoading(true);
    setDirectError(null);

    const results = await Promise.allSettled([
      adminApi.directOrders.customers.list({ limit: 500 }),
      adminApi.directOrders.customers.stats(),
      adminApi.directOrders.inbox.list(),
      adminApi.directOrders.orders.list(),
      adminApi.directOrders.leads.list(),
      adminApi.directOrders.followups.list(),
      adminApi.directOrders.tickets.list(),
      adminApi.directOrders.segments.list(),
    ]);

    if (results[0].status === 'fulfilled') {
      const v = results[0].value;
      setDirectCustomers(Array.isArray(v) ? v : v?.results ?? []);
    }
    if (results[1].status === 'fulfilled') setDirectStats(results[1].value);
    if (results[2].status === 'fulfilled') setInbox(results[2].value || []);
    if (results[3].status === 'fulfilled') setDirectOrders(results[3].value || []);
    if (results[4].status === 'fulfilled') {
      const v = results[4].value;
      setLeads(Array.isArray(v) ? v : v?.results ?? []);
    }
    if (results[5].status === 'fulfilled') setFollowups(results[5].value || []);
    if (results[6].status === 'fulfilled') setDirectTickets(results[6].value || []);
    if (results[7].status === 'fulfilled') {
      setDirectSegments((results[7].value || []) as unknown as DirectSegmentRow[]);
    }

    if (results.every((r) => r.status === 'rejected')) {
      const first = results[0] as PromiseRejectedResult;
      setDirectError(first.reason instanceof Error ? first.reason.message : 'Failed to load direct CRM data.');
    }
    setDirectLoading(false);
  }, []);

  useEffect(() => {
    void fetchDirectCrm();
  }, [fetchDirectCrm]);

  const handleRefreshAll = () => {
    void fetchStorefrontCustomers();
    void fetchDirectCrm();
  };

  // Storefront computed values
  const sfCustomers = sfData?.results ?? [];
  const sfStats = sfData?.stats;
  const sfSegmentCounts = sfData?.segment_counts ?? {};
  const sfTotalCustomers = sfStats?.total_customers ?? 0;
  const sfNewThisMonth = sfStats?.new_this_month ?? 0;
  const sfRepeatRate = sfStats?.repeat_rate ?? 0;
  const sfAvgOrderValue = sfStats?.avg_order_value ?? 0;

  const sfAllSelected = sfCustomers.length > 0 && sfSelectedIds.length === sfCustomers.length;
  const toggleSfSelectAll = () =>
    setSfSelectedIds(sfAllSelected ? [] : sfCustomers.map((c) => c.id));
  const toggleSfRow = (id: string) =>
    setSfSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );

  const sfActiveFilterCount =
    (sfSegment ? 1 : 0) + (sfOrdersFilter ? 1 : 0) + (sfSpentFilter ? 1 : 0);

  const clearSfFilters = () => {
    setSfSearch('');
    setSfSegment(null);
    setSfOrdersFilter(null);
    setSfSpentFilter(null);
  };

  // Direct CRM computed values
  const filteredDirectCustomers = useMemo(() => {
    const q = directSearch.trim().toLowerCase();
    return directCustomers.filter((c) => {
      if (directSegmentFilter && c.segment !== directSegmentFilter) return false;
      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.phone || '').toLowerCase().includes(q) ||
        String(c.email || '').toLowerCase().includes(q) ||
        String(c.username || '').toLowerCase().includes(q)
      );
    });
  }, [directCustomers, directSearch, directSegmentFilter]);

  const directTotalCount = directStats?.total ?? directCustomers.length;
  const directRepeatRate =
    directStats?.repeatRate ??
    (directCustomers.length === 0
      ? 0
      : Math.round(
        (directCustomers.filter((c) => (c.totalOrders || 0) >= 2).length /
          directCustomers.length) *
        100,
      ));
  const directVipCount =
    directStats?.vip ?? directCustomers.filter((c) => c.segment === 'VIP').length;
  const directAvgSpend =
    directStats?.avgSpend ??
    (directCustomers.length
      ? directCustomers.reduce((a, c) => a + Number(c.lifetimeSpend || 0), 0) /
      directCustomers.length
      : 0);

  const filteredInbox = useMemo(() => {
    const q = inboxSearch.trim().toLowerCase();
    return inbox.filter((c) => {
      if (inboxChannelFilter && c.channel !== inboxChannelFilter) return false;
      if (!q) return true;
      return (
        String(c.contactName || '').toLowerCase().includes(q) ||
        String(c.contactHandle || '').toLowerCase().includes(q) ||
        String(c.subject || '').toLowerCase().includes(q)
      );
    });
  }, [inbox, inboxChannelFilter, inboxSearch]);

  const activeConversation =
    inbox.find((c) => c.id === activeConversationId) || null;

  const selectedDirectOrders = useMemo(() => {
    if (!selectedDirectCustomer) return [];
    const phone = (selectedDirectCustomer.phone || '').trim();
    const email = (selectedDirectCustomer.email || '').trim().toLowerCase();
    const name = (selectedDirectCustomer.name || '').trim().toLowerCase();
    return directOrders.filter(
      (o) =>
        (phone && o.customerPhone === phone) ||
        (email && (o.customerEmail || '').toLowerCase() === email) ||
        (name && (o.customerName || '').toLowerCase() === name),
    );
  }, [directOrders, selectedDirectCustomer]);

  const selectedDirectConversations = useMemo(() => {
    if (!selectedDirectCustomer) return [];
    return inbox.filter(
      (c) =>
        c.customerId === selectedDirectCustomer.id ||
        (selectedDirectCustomer.name && c.contactName === selectedDirectCustomer.name) ||
        (selectedDirectCustomer.phone && c.contactHandle === selectedDirectCustomer.phone),
    );
  }, [inbox, selectedDirectCustomer]);

  const directCustomerTimeline = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];
    if (!selectedDirectCustomer) return items;

    items.push({
      id: 'reg',
      icon: <UserRound className="w-3.5 h-3.5" />,
      title: 'Customer registered',
      detail: selectedDirectCustomer.email || selectedDirectCustomer.phone || '—',
      time: selectedDirectCustomer.createdAt,
    });
    selectedDirectOrders.forEach((o) => {
      items.push({
        id: `order-${o.reference}`,
        icon: <ShoppingBag className="w-3.5 h-3.5" />,
        title: `Order ${o.reference}`,
        detail: `${o.status} · ${KES(o.total)}`,
        time: o.createdAt,
      });
    });
    selectedDirectConversations.forEach((c) => {
      items.push({
        id: `conv-${c.id}`,
        icon: <InboxIcon className="w-3.5 h-3.5" />,
        title: `Conversation via ${channelLabel(c.channel)}`,
        detail: c.subject || c.messages?.[0]?.body || '—',
        time: c.lastMessageAt || c.createdAt,
      });
    });
    return items
      .filter((i) => i.time)
      .sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  }, [selectedDirectCustomer, selectedDirectOrders, selectedDirectConversations]);

  const globalActivity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];
    directCustomers.slice(0, 12).forEach((c) => {
      items.push({
        id: `cust-${c.id}`,
        icon: <UserRound className="w-3.5 h-3.5" />,
        title: `${c.name} registered`,
        detail: c.phone || c.email || 'Direct customer',
        time: c.createdAt,
      });
    });
    directOrders.slice(0, 12).forEach((o) => {
      items.push({
        id: `ord-${o.reference}`,
        icon: <ShoppingBag className="w-3.5 h-3.5" />,
        title: `Order ${o.reference} created`,
        detail: `${o.customerName} · ${KES(o.total)}`,
        time: o.createdAt,
      });
    });
    inbox.slice(0, 12).forEach((c) => {
      items.push({
        id: `inb-${c.id}`,
        icon: <InboxIcon className="w-3.5 h-3.5" />,
        title: `New message from ${c.contactName || c.contactHandle || 'Unknown'}`,
        detail: channelLabel(c.channel),
        time: c.lastMessageAt || c.createdAt,
      });
    });
    return items
      .filter((i) => i.time)
      .sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
      .slice(0, 30);
  }, [directCustomers, directOrders, inbox]);

  // Actions
  const handleExport = async () => {
    if (activeTab === 'direct-customers') {
      const rows: Array<Array<string | number>> = [
        ['Name', 'Phone', 'Email', 'Orders', 'Spend', 'Segment', 'Joined'],
        ...filteredDirectCustomers.map((c) => [
          `"${String(c.name || '').replace(/"/g, '""')}"`,
          c.phone || '',
          c.email || '',
          c.totalOrders || 0,
          c.lifetimeSpend || 0,
          c.segment || '',
          c.createdAt || '',
        ]),
      ];
      const csv = rows.map((r) => r.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `direct-customers-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setToastMessage(`Exported ${filteredDirectCustomers.length} direct buyers`);
      return;
    }

    setToastMessage('Exporting customers CSV…');
    try {
      const filters: AdminCustomerFilters = {};
      if (sfSearch.trim()) filters.search = sfSearch.trim();
      if (sfSegment) filters.segment = sfSegment;
      if (sfOrdersFilter) filters.orders = sfOrdersFilter as '1' | '2-5' | '5+';
      if (sfSpentFilter) filters.spent = sfSpentFilter as '100k+' | '50k-100k' | '<50k';

      const { csv } = await adminApi.customers.export(filters);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setToastMessage(`Exported ${sfCustomers.length} customers`);
    } catch {
      setToastMessage('Export failed');
    }
  };

  const handleSendReply = async () => {
    if (!activeConversation || !replyText.trim() || sendingReply) return;
    const body = replyText.trim();
    setSendingReply(true);
    setReplyText('');
    try {
      const msg = await adminApi.directOrders.inbox.messages.create({
        conversation: activeConversation.id,
        direction: 'out',
        body,
      });
      setInbox((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
              ...c,
              messages: [...(c.messages || []), msg],
              lastMessageAt: new Date().toISOString(),
            }
            : c,
        ),
      );
      setToastMessage('Reply sent');
    } catch (e) {
      setReplyText(body);
      setToastMessage(e instanceof Error ? e.message : 'Failed to send reply');
    } finally {
      setSendingReply(false);
    }
  };

  const handleAdvanceLead = async (lead: AdminLead, next: (typeof LEAD_STATUSES)[number]) => {
    try {
      const updated = await adminApi.directOrders.leads.update(lead.id, { status: next });
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? updated : l)));
      setToastMessage(`${lead.name} moved to ${next}`);
    } catch (e) {
      setToastMessage(e instanceof Error ? e.message : 'Failed to update lead');
    }
  };

  const handleConvertLead = async (lead: AdminLead) => {
    try {
      const res = await adminApi.directOrders.leads.convert(lead.id, {
        customerName: lead.name,
        customerPhone: lead.phone,
        source: lead.source,
        items: [],
      });
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? res.lead : l)));
      setDirectOrders((prev) => [res.order, ...prev]);
      setToastMessage(`${lead.name} converted`);
    } catch (e) {
      setToastMessage(e instanceof Error ? e.message : 'Failed to convert lead');
    }
  };

  const handleCreateLead = async (payload: AdminLeadWrite) => {
    const created = await adminApi.directOrders.leads.create(payload);
    setLeads((prev) => [created, ...prev]);
    setLeadModalOpen(false);
    setToastMessage(`Lead ${created.name} created`);
  };

  const handleCreateTicket = async (payload: AdminSupportTicketWrite) => {
    const created = await adminApi.directOrders.tickets.create(payload);
    setDirectTickets((prev) => [created, ...prev]);
    setTicketModalOpen(false);
    setToastMessage('Support ticket created');
  };

  const handleCreateFollowup = async (payload: AdminFollowUpWrite) => {
    const created = await adminApi.directOrders.followups.create(payload);
    setFollowups((prev) => [created, ...prev]);
    setFollowupModalOpen(false);
    setToastMessage('Follow-up scheduled');
  };

  const openInboxForDirectCustomer = (customer: AdminCustomerFull) => {
    const match = inbox.find(
      (c) =>
        c.customerId === customer.id ||
        (customer.name && c.contactName === customer.name) ||
        (customer.phone && c.contactHandle === customer.phone),
    );
    if (match) {
      setActiveConversationId(match.id);
    }
    setSelectedDirectCustomer(null);
    setActiveTab('inbox');
  };

  const unreadInboxTotal = inbox.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const tabs: { key: UnifiedTab; label: string; count?: number }[] = [
    { key: 'customers', label: 'Storefront Customers', count: sfTotalCustomers },
    { key: 'direct-customers', label: 'TikTok & Direct Buyers', count: directTotalCount },
    { key: 'leads', label: 'Leads', count: leads.length },
    { key: 'inbox', label: 'Inbox', count: unreadInboxTotal || inbox.length },
    { key: 'followups', label: 'Follow-ups', count: followups.length },
    { key: 'segments', label: 'Segments' },
    { key: 'tickets', label: 'Support', count: directTickets.length },
    { key: 'activity', label: 'Activity' },
  ];

  return (
    <>
      {toastMessage && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-2 py-2 rounded flex items-center gap-2 text-[13px]">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-3 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-[15px] font-semibold text-slate-900">Customers</h1>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Unified CRM — storefront profiles, TikTok/direct buyers, leads, inbox &amp; support
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleRefreshAll}
              disabled={sfLoading || directLoading}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px] disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${sfLoading || directLoading ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button
              onClick={() => setLeadModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New lead</span>
            </button>
          </div>
        </div>

        <div className="max-w-[1700px] mx-auto px-3 pb-2 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded text-[13px] font-medium transition shrink-0 ${activeTab === tab.key
                  ? 'bg-blue-950 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
                }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={`text-[13px] px-1.5 rounded ${activeTab === tab.key
                      ? 'bg-blue-900 text-white'
                      : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
        {/* TAB 1: STOREFRONT CUSTOMERS (dashboard/customers) */}
        {activeTab === 'customers' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Total customers</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {NUM(sfTotalCustomers)}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">New this month</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {NUM(sfNewThisMonth)}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Repeat rate</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {sfRepeatRate}%
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Avg. order value</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
                    KES {sfAvgOrderValue.toLocaleString()}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <DollarSign className="w-4 h-4" />
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[13px] font-medium text-slate-500 shrink-0 inline-flex items-center gap-1 pr-1">
                  <Tag className="w-3 h-3" />
                  Segments:
                </span>
                <button
                  onClick={() => setSfSegment(null)}
                  className={`px-2.5 py-1.5 rounded text-[13px] font-medium transition shrink-0 ${sfSegment === null
                      ? 'bg-blue-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                >
                  All ({sfTotalCustomers})
                </button>
                {STOREFRONT_SEGMENTS.map((s) => (
                  <button
                    key={String(s)}
                    onClick={() => setSfSegment(s)}
                    className={`px-2.5 py-1.5 rounded text-[13px] font-medium transition shrink-0 ${sfSegment === s
                        ? 'bg-blue-950 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {String(s)} ({(sfSegmentCounts as Record<string, number>)[String(s)] ?? 0})
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, email, phone…"
                  value={sfSearch}
                  onChange={(e) => setSfSearch(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded pl-9 pr-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <FilterDropdown
                  label="Orders"
                  value={sfOrdersFilter}
                  options={ORDER_COUNT_OPTIONS}
                  labels={{ '1': '1 order', '2-5': '2–5 orders', '5+': '5+ orders' }}
                  onChange={setSfOrdersFilter}
                />
                <FilterDropdown
                  label="Spend"
                  value={sfSpentFilter}
                  options={SPENT_RANGE_OPTIONS}
                  labels={SPENT_LABELS}
                  onChange={setSfSpentFilter}
                />

                {sfActiveFilterCount > 0 && (
                  <button
                    onClick={clearSfFilters}
                    className="text-[13px] text-red-600 hover:underline font-medium px-2 py-2"
                  >
                    Clear ({sfActiveFilterCount})
                  </button>
                )}
              </div>
            </div>

            {sfSelectedIds.length > 0 && (
              <div className="bg-blue-950 text-white rounded px-2 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium">
                  {sfSelectedIds.length} selected
                </span>
                <button
                  onClick={() => {
                    const chosen = sfCustomers.filter((c) => sfSelectedIds.includes(c.id));
                    const rows = [
                      ['Name', 'Email', 'Phone', 'Segment', 'Orders', 'Total Spent', 'Status'],
                      ...chosen.map((c) => [
                        `"${c.name.replace(/"/g, '""')}"`,
                        c.email,
                        c.phone || '',
                        String(c.segment),
                        String(c.ordersCount),
                        String(c.totalSpent),
                        c.status,
                      ]),
                    ];
                    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], {
                      type: 'text/csv;charset=utf-8;',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `selected-customers-${new Date().toISOString().slice(0, 10)}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setToastMessage(`Exported ${chosen.length} selected customers`);
                    setSfSelectedIds([]);
                  }}
                  className="bg-blue-900 hover:bg-blue-800 px-2.5 py-2 rounded text-[13px] font-medium transition"
                >
                  Export selected
                </button>
              </div>
            )}

            {sfError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded flex items-center gap-2 text-[13px]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="flex-1">{sfError}</span>
                <button
                  onClick={() => void fetchStorefrontCustomers()}
                  className="font-medium underline"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-2 px-2 w-10">
                        <input
                          type="checkbox"
                          checked={sfAllSelected}
                          onChange={toggleSfSelectAll}
                          className="rounded border-slate-300 text-blue-950 focus:ring-blue-950 cursor-pointer"
                        />
                      </th>
                      <th className="py-2 px-2 font-medium">Customer</th>
                      <th className="py-2 px-2 font-medium">Contact</th>
                      <th className="py-2 px-2 font-medium">Segment</th>
                      <th className="py-2 px-2 font-medium text-center">Orders</th>
                      <th className="py-2 px-2 font-medium text-right">Spent</th>
                      <th className="py-2 px-2 font-medium">Last order</th>
                      <th className="py-2 px-2 font-medium">Status</th>
                      <th className="py-2 px-2 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sfLoading ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400 text-[13px]">
                          <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                          Loading customers…
                        </td>
                      </tr>
                    ) : sfCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400 text-[13px]">
                          No customers match your filters.
                        </td>
                      </tr>
                    ) : (
                      sfCustomers.map((c) => {
                        const isSelected = sfSelectedIds.includes(c.id);
                        return (
                          <tr
                            key={c.id}
                            onClick={() => onSelectStorefrontCustomer(c.id)}
                            className={`hover:bg-slate-50 transition-colors cursor-pointer ${isSelected ? 'bg-blue-50/50' : ''
                              }`}
                          >
                            <td className="py-2 px-2" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSfRow(c.id)}
                                className="rounded border-slate-300 text-blue-950 focus:ring-blue-950 cursor-pointer"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <div className="flex items-center gap-2">
                                <span className="w-8 h-8 rounded-full bg-blue-50 text-blue-950 border border-blue-100 flex items-center justify-center shrink-0 text-[13px] font-semibold">
                                  {c.name.slice(0, 1).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-900 truncate">
                                    {c.name}
                                  </p>
                                  <p className="text-[13px] text-slate-400 truncate">
                                    {c.location || '—'}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-2 px-2">
                              <p className="text-slate-600 truncate max-w-[180px]">
                                {c.email}
                              </p>
                              <p className="font-mono text-[13px] text-slate-400">
                                {c.phone || '—'}
                              </p>
                            </td>
                            <td className="py-2 px-2">
                              <span
                                className={`inline-block px-2 py-0.5 rounded font-medium border ${storefrontSegmentBadge(
                                  String(c.segment),
                                )}`}
                              >
                                {String(c.segment)}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-center text-slate-700">
                              {c.ordersCount}
                            </td>
                            <td className="py-2 px-2 text-right font-medium text-slate-900">
                              {c.totalSpent.toLocaleString()}
                            </td>
                            <td className="py-2 px-2 font-mono text-slate-400">
                              {c.lastOrderDate || '—'}
                            </td>
                            <td className="py-2 px-2">
                              <span
                                className={`inline-block px-2 py-0.5 rounded font-medium border ${c.status === 'Active'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                    : 'bg-red-50 text-red-600 border-red-100'
                                  }`}
                              >
                                {c.status}
                              </span>
                            </td>
                            <td className="py-2 px-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => onSelectStorefrontCustomer(c.id)}
                                className="p-1.5 rounded bg-slate-100 hover:bg-blue-950 hover:text-white text-slate-700 transition"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* TAB 2: TIKTOK & DIRECT BUYERS (dashboard/direct_orders/customers) */}
        {activeTab === 'direct-customers' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Direct buyers</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {NUM(directTotalCount)}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Repeat rate</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {pct(directRepeatRate)}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">VIP buyers</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {NUM(directVipCount)}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Avg. spend</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
                    {KES(directAvgSpend)}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                  <DollarSign className="w-4 h-4" />
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[13px] font-medium text-slate-500 shrink-0 inline-flex items-center gap-1 pr-1">
                  <Tag className="w-3 h-3" />
                  Segments:
                </span>
                <button
                  onClick={() => setDirectSegmentFilter(null)}
                  className={`px-2.5 py-1.5 rounded text-[13px] font-medium transition shrink-0 ${directSegmentFilter === null
                      ? 'bg-blue-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                >
                  All ({directCustomers.length})
                </button>
                {DIRECT_SEGMENTS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setDirectSegmentFilter(s)}
                    className={`px-2.5 py-1.5 rounded text-[13px] font-medium transition shrink-0 ${directSegmentFilter === s
                        ? 'bg-blue-950 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {s} ({directCustomers.filter((c) => c.segment === s).length})
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, phone, email, @username…"
                  value={directSearch}
                  onChange={(e) => setDirectSearch(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded pl-9 pr-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
              </div>
              {directSegmentFilter && (
                <button
                  onClick={() => {
                    setDirectSegmentFilter(null);
                    setDirectSearch('');
                  }}
                  className="text-[13px] text-red-600 hover:underline font-medium px-2 py-2"
                >
                  Clear
                </button>
              )}
            </div>

            {directError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded flex items-center gap-2 text-[13px]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="flex-1">{directError}</span>
                <button onClick={() => void fetchDirectCrm()} className="font-medium underline">
                  Retry
                </button>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] min-w-[780px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-2 px-2 font-medium">Customer</th>
                      <th className="py-2 px-2 font-medium">Contact</th>
                      <th className="py-2 px-2 font-medium">Segment</th>
                      <th className="py-2 px-2 font-medium text-center">Orders</th>
                      <th className="py-2 px-2 font-medium text-right">Spend</th>
                      <th className="py-2 px-2 font-medium">Joined</th>
                      <th className="py-2 px-2 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {directLoading ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-[13px]">
                          <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                          Loading direct buyers…
                        </td>
                      </tr>
                    ) : filteredDirectCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-[13px]">
                          No direct buyers match your filters.
                        </td>
                      </tr>
                    ) : (
                      filteredDirectCustomers.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedDirectCustomer(c)}
                          className="hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2">
                              <span className="w-8 h-8 rounded-full bg-blue-50 text-blue-950 border border-blue-100 flex items-center justify-center shrink-0 text-[13px] font-semibold">
                                {(c.name || '?').slice(0, 1).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate max-w-[180px]">
                                  {c.name}
                                </p>
                                {c.username && (
                                  <p className="text-[13px] text-slate-400 truncate">
                                    @{c.username}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <p className="font-mono text-slate-700">{c.phone || '—'}</p>
                            {c.email && (
                              <p className="text-[13px] text-slate-400 truncate max-w-[180px]">
                                {c.email}
                              </p>
                            )}
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-medium border ${directSegmentBadge(
                                c.segment || 'Regular',
                              )}`}
                            >
                              {c.segment || 'Regular'}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center text-slate-700 tabular-nums">
                            {c.totalOrders || 0}
                          </td>
                          <td className="py-2 px-2 text-right font-medium text-slate-900 tabular-nums">
                            {KES(c.lifetimeSpend)}
                          </td>
                          <td className="py-2 px-2 font-mono text-slate-400 whitespace-nowrap">
                            {formatDate(c.createdAt)}
                          </td>
                          <td className="py-2 px-2 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => setSelectedDirectCustomer(c)}
                              aria-label="View profile"
                              className="p-1.5 rounded bg-slate-100 hover:bg-blue-950 hover:text-white text-slate-700 transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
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

        {/* TAB 3: LEADS PIPELINE */}
        {activeTab === 'leads' && (
          <div className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="text-[13px] font-semibold text-slate-900">Lead pipeline</p>
                <p className="text-[13px] text-slate-500">
                  Track TikTok DM, LIVE, and WhatsApp prospects through conversion
                </p>
              </div>
              <button
                onClick={() => setLeadModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                New lead
              </button>
            </div>
            {directLoading ? (
              <div className="py-12 text-center text-slate-400 text-[13px]">
                <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                Loading leads…
              </div>
            ) : (
              <div className="p-2 overflow-x-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2 min-w-[960px]">
                  {LEAD_STATUSES.map((status) => {
                    const list = leads.filter((l) => l.status === status);
                    return (
                      <div
                        key={status}
                        className="bg-slate-50 border border-slate-200 rounded flex flex-col"
                      >
                        <div className="px-2 py-1.5 border-b border-slate-200 flex items-center justify-between">
                          <span className="text-[13px] font-medium text-slate-700 truncate">
                            {status}
                          </span>
                          <span className="text-[13px] text-slate-500 tabular-nums">
                            {list.length}
                          </span>
                        </div>
                        <div className="p-1.5 space-y-1.5 flex-1 min-h-[140px]">
                          {list.length === 0 ? (
                            <p className="text-[13px] text-slate-400 text-center py-4">Empty</p>
                          ) : (
                            list.map((l) => (
                              <div
                                key={l.id}
                                className="bg-white border border-slate-200 rounded p-2 space-y-1"
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-950 border border-blue-100 flex items-center justify-center shrink-0 text-[11px] font-semibold">
                                    {(l.name || '?').slice(0, 1).toUpperCase()}
                                  </span>
                                  <p className="text-[13px] font-medium text-slate-900 truncate">
                                    {l.name}
                                  </p>
                                </div>
                                <p className="text-[13px] text-slate-500 truncate">
                                  {l.interest || '—'}
                                </p>
                                <p className="text-[13px] text-slate-400 truncate">
                                  {channelLabel(l.source)}
                                  {Number(l.estimatedValue) > 0
                                    ? ` · ${KES(l.estimatedValue)}`
                                    : ''}
                                </p>
                                <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100">
                                  {status !== 'Converted' && status !== 'Lost' ? (
                                    <button
                                      onClick={() =>
                                        void handleAdvanceLead(
                                          l,
                                          LEAD_STATUSES[
                                          Math.min(
                                            LEAD_STATUSES.indexOf(status) + 1,
                                            LEAD_STATUSES.length - 1,
                                          )
                                          ],
                                        )
                                      }
                                      className="text-[13px] font-medium text-blue-950 hover:underline"
                                    >
                                      Advance
                                    </button>
                                  ) : (
                                    <span />
                                  )}
                                  {status !== 'Converted' && (
                                    <button
                                      onClick={() => void handleConvertLead(l)}
                                      className="text-[13px] font-medium text-emerald-700 hover:underline"
                                    >
                                      Convert
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: INBOX */}
        {activeTab === 'inbox' && (
          <div className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="text-[13px] font-semibold text-slate-900">Inbox</p>
                <p className="text-[13px] text-slate-500">
                  Conversations from WhatsApp, TikTok DMs, comments, and Instagram
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['whatsapp', 'tiktok_dm', 'tiktok_comment', 'instagram_dm'].map((ch) => (
                  <button
                    key={ch}
                    onClick={() =>
                      setInboxChannelFilter((prev) => (prev === ch ? null : ch))
                    }
                    className={`px-2.5 py-1 rounded text-[13px] font-medium transition ${inboxChannelFilter === ch
                        ? 'bg-blue-950 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {channelLabel(ch)}
                  </button>
                ))}
              </div>
            </div>

            {directLoading ? (
              <div className="py-12 text-center text-slate-400 text-[13px]">
                <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                Loading conversations…
              </div>
            ) : inbox.length === 0 ? (
              <div className="py-12 text-center">
                <span className="w-10 h-10 rounded bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                  <InboxIcon className="w-5 h-5" />
                </span>
                <p className="mt-2 text-[13px] font-semibold text-slate-900">
                  No conversations yet
                </p>
                <p className="mt-1 text-[13px] text-slate-500">
                  Conversations from customers will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px]">
                <div className="lg:col-span-4 border-r border-slate-200 flex flex-col">
                  <div className="p-2 border-b border-slate-100">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={inboxSearch}
                        onChange={(e) => setInboxSearch(e.target.value)}
                        placeholder="Search conversations…"
                        className="w-full bg-white border border-slate-200 rounded pl-9 pr-3 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-[480px] flex-1">
                    {filteredInbox.length === 0 ? (
                      <p className="py-8 text-center text-[13px] text-slate-400">
                        No matching conversations.
                      </p>
                    ) : (
                      filteredInbox.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setActiveConversationId(c.id)}
                          className={`w-full text-left px-2.5 py-2 border-b border-slate-100 flex items-start gap-2 transition ${activeConversationId === c.id
                              ? 'bg-blue-50/60'
                              : 'hover:bg-slate-50'
                            }`}
                        >
                          <span className="w-8 h-8 rounded-full bg-blue-50 text-blue-950 border border-blue-100 flex items-center justify-center shrink-0 text-[13px] font-semibold mt-0.5">
                            {(c.contactName || c.contactHandle || '?')
                              .slice(0, 1)
                              .toUpperCase()}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[13px] font-medium text-slate-900 truncate">
                                {c.contactName || c.contactHandle || 'Unknown'}
                              </p>
                              <span className="text-[13px] text-slate-400 shrink-0">
                                {formatAgo(c.lastMessageAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[12px] font-medium border ${channelBadge(
                                  c.channel,
                                )}`}
                              >
                                {channelLabel(c.channel)}
                              </span>
                              {c.unreadCount > 0 && (
                                <span className="inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded bg-blue-950 text-white text-[12px] font-semibold">
                                  {c.unreadCount}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] text-slate-500 truncate mt-1">
                              {c.messages?.[c.messages.length - 1]?.body ||
                                c.subject ||
                                'No messages yet'}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="lg:col-span-8 flex flex-col">
                  {activeConversation ? (
                    <>
                      <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-8 rounded-full bg-blue-50 text-blue-950 border border-blue-100 flex items-center justify-center shrink-0 text-[13px] font-semibold">
                            {(activeConversation.contactName || '?')
                              .slice(0, 1)
                              .toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-slate-900 truncate">
                              {activeConversation.contactName ||
                                activeConversation.contactHandle ||
                                'Unknown'}
                            </p>
                            <p className="text-[13px] text-slate-500 truncate">
                              {activeConversation.contactHandle || channelLabel(activeConversation.channel)}
                            </p>
                          </div>
                        </div>
                        {activeConversation.contactHandle && (
                          <a
                            href={`tel:${activeConversation.contactHandle}`}
                            className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1.5 rounded text-[13px]"
                          >
                            <Phone className="w-3.5 h-3.5" /> Call
                          </a>
                        )}
                      </div>
                      <div className="flex-1 p-3 space-y-2 overflow-y-auto max-h-[380px]">
                        {(activeConversation.messages || []).length === 0 ? (
                          <p className="text-[13px] text-slate-400 text-center py-8">
                            No messages yet.
                          </p>
                        ) : (
                          (activeConversation.messages || []).map((msg) => (
                            <div
                              key={msg.id}
                              className={`max-w-[75%] text-[13px] px-3 py-2 rounded ${msg.direction === 'out'
                                  ? 'ml-auto bg-blue-950 text-white rounded-tr-none'
                                  : 'bg-slate-100 text-slate-800 rounded-tl-none'
                                }`}
                            >
                              {msg.body}
                            </div>
                          ))
                        )}
                      </div>
                      <div className="border-t border-slate-200 p-2 flex items-center gap-2">
                        <input
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendReply();
                            }
                          }}
                          placeholder="Type a reply…"
                          className="flex-1 bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                        />
                        <button
                          onClick={() => void handleSendReply()}
                          disabled={!replyText.trim() || sendingReply}
                          className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
                        >
                          {sendingReply ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          Send
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-8">
                      <p className="text-[13px] text-slate-400">
                        Select a conversation to view messages
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: FOLLOW-UPS */}
        {activeTab === 'followups' && (
          <div className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-slate-900">
                  Follow-ups · {followups.length}
                </p>
                <p className="text-[13px] text-slate-500">
                  Scheduled calls, messages, and reminders
                </p>
              </div>
              <button
                onClick={() => setFollowupModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Schedule
              </button>
            </div>

            <div className="p-2 space-y-1.5">
              {directLoading ? (
                <div className="py-12 text-center text-slate-400 text-[13px]">
                  <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                  Loading follow-ups…
                </div>
              ) : followups.length === 0 ? (
                <div className="py-10 text-center">
                  <span className="w-10 h-10 rounded bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                    <Calendar className="w-5 h-5" />
                  </span>
                  <p className="mt-2 text-[13px] font-semibold text-slate-900">
                    No follow-ups
                  </p>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Schedule reminders to keep leads warm.
                  </p>
                </div>
              ) : (
                followups.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded"
                  >
                    <span
                      className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${f.status === 'Overdue'
                          ? 'bg-red-50 text-red-600'
                          : f.status === 'Today'
                            ? 'bg-amber-50 text-amber-700'
                            : f.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-blue-50 text-blue-950'
                        }`}
                    >
                      <Clock className="w-4 h-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 truncate">
                        {f.name}
                      </p>
                      <p className="text-[13px] text-slate-500 truncate">
                        {f.type} · {formatDate(f.date)} ·{' '}
                        {f.assignedTo ?? 'Unassigned'}
                      </p>
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-medium text-[13px] border ${f.status === 'Overdue'
                          ? 'bg-red-50 text-red-600 border-red-100'
                          : f.status === 'Today'
                            ? 'bg-amber-50 text-amber-700 border-amber-100'
                            : f.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                    >
                      {f.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 6: SEGMENTS */}
        {activeTab === 'segments' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-200">
                <p className="text-[13px] font-semibold text-slate-900">
                  Storefront customer segments
                </p>
                <p className="text-[13px] text-slate-500">
                  Computed from registered customer order history
                </p>
              </div>
              <div className="p-3 space-y-2.5">
                {STOREFRONT_SEGMENTS.map((seg) => {
                  const count =
                    (sfSegmentCounts as Record<string, number>)[String(seg)] ?? 0;
                  const share = sfTotalCustomers
                    ? Math.round((count / sfTotalCustomers) * 100)
                    : 0;
                  return (
                    <div key={String(seg)} className="space-y-1">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-slate-800">{String(seg)}</span>
                        <span className="font-mono text-slate-600">
                          {count} ({share}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                        <div
                          className="h-full rounded bg-blue-950"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-200">
                <p className="text-[13px] font-semibold text-slate-900">
                  TikTok &amp; direct buyer segments
                </p>
                <p className="text-[13px] text-slate-500">
                  Computed from live direct-order buyer rules
                </p>
              </div>
              <div className="p-3 space-y-2.5">
                {directSegments.length === 0 ? (
                  <div className="py-8 text-center">
                    <span className="w-10 h-10 rounded bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                      <Tag className="w-5 h-5" />
                    </span>
                    <p className="mt-2 text-[13px] font-semibold text-slate-900">
                      No direct segments yet
                    </p>
                    <p className="mt-1 text-[13px] text-slate-500">
                      Segments will appear once direct segments are configured.
                    </p>
                  </div>
                ) : (
                  directSegments.map((s) => {
                    const all = directCustomers.length || 1;
                    const share = Math.min(100, Math.round((s.memberCount / all) * 100));
                    return (
                      <div key={s.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[13px]">
                          <span className="font-medium text-slate-800 truncate">
                            {s.name}
                          </span>
                          <span className="font-mono text-slate-600 shrink-0">
                            {s.memberCount} ({share}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${share}%`,
                              backgroundColor: s.color || '#172554',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: SUPPORT TICKETS */}
        {activeTab === 'tickets' && (
          <div className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-slate-900">
                  Support tickets · {directTickets.length}
                </p>
                <p className="text-[13px] text-slate-500">
                  Direct order and social buyer support queue
                </p>
              </div>
              <button
                onClick={() => setTicketModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                New ticket
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="py-2 px-2 font-medium">Ticket</th>
                    <th className="py-2 px-2 font-medium">Customer</th>
                    <th className="py-2 px-2 font-medium">Priority</th>
                    <th className="py-2 px-2 font-medium">Status</th>
                    <th className="py-2 px-2 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {directLoading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400 text-[13px]">
                        <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                        Loading tickets…
                      </td>
                    </tr>
                  ) : directTickets.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400 text-[13px]">
                        No support tickets yet.
                      </td>
                    </tr>
                  ) : (
                    directTickets.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="py-2 px-2">
                          <p className="font-medium text-slate-900">{t.subject}</p>
                          <p className="text-[13px] text-slate-400 font-mono">
                            {t.reference}
                          </p>
                        </td>
                        <td className="py-2 px-2 text-slate-700 truncate max-w-[180px]">
                          {t.customerName || '—'}
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-medium border ${priorityBadge(
                              t.priority,
                            )}`}
                          >
                            {t.priority}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-medium border ${ticketStatusBadge(
                              t.status,
                            )}`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-400 whitespace-nowrap">
                          {formatDate(t.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 8: ACTIVITY */}
        {activeTab === 'activity' && (
          <div className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200">
              <p className="text-[13px] font-semibold text-slate-900">Activity</p>
              <p className="text-[13px] text-slate-500">
                Recent activity across direct customers, orders, and inbox
              </p>
            </div>
            <div className="p-2 space-y-1">
              {directLoading ? (
                <div className="py-12 text-center text-slate-400 text-[13px]">
                  <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                  Loading activity…
                </div>
              ) : globalActivity.length === 0 ? (
                <div className="py-10 text-center">
                  <span className="w-10 h-10 rounded bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                    <Clock className="w-5 h-5" />
                  </span>
                  <p className="mt-2 text-[13px] font-semibold text-slate-900">
                    No activity yet
                  </p>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Activity from across the business will appear here.
                  </p>
                </div>
              ) : (
                globalActivity.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start gap-2 p-2 border-b border-slate-100 last:border-0"
                  >
                    <span className="w-7 h-7 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                      {a.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 truncate">
                        {a.title}
                      </p>
                      <p className="text-[13px] text-slate-500 truncate">{a.detail}</p>
                    </div>
                    <span className="text-[13px] font-mono text-slate-400 shrink-0 whitespace-nowrap">
                      {formatAgo(a.time)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* DIRECT BUYER DETAIL MODAL */}
      {selectedDirectCustomer && (
        <Modal
          onClose={() => setSelectedDirectCustomer(null)}
          title={selectedDirectCustomer.name}
          subtitle={selectedDirectCustomer.phone || selectedDirectCustomer.email || ''}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-slate-50 border border-slate-200 rounded p-2">
                <p className="text-[13px] text-slate-500">Orders</p>
                <p className="text-[14px] font-semibold text-slate-900 mt-0.5">
                  {NUM(selectedDirectCustomer.totalOrders || 0)}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-2">
                <p className="text-[13px] text-slate-500">Lifetime spend</p>
                <p className="text-[14px] font-semibold text-slate-900 mt-0.5 truncate">
                  {KES(selectedDirectCustomer.lifetimeSpend)}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-2">
                <p className="text-[13px] text-slate-500">Segment</p>
                <p className="text-[14px] font-semibold text-slate-900 mt-0.5">
                  {selectedDirectCustomer.segment || 'Regular'}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-2">
                <p className="text-[13px] text-slate-500">Joined</p>
                <p className="text-[14px] font-semibold font-mono text-slate-900 mt-0.5">
                  {formatDate(selectedDirectCustomer.createdAt)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-2.5 py-2 border-b border-slate-200">
                <p className="text-[13px] font-semibold text-slate-900">
                  Activity timeline
                </p>
              </div>
              <div className="p-2 space-y-1 max-h-[260px] overflow-y-auto">
                {directCustomerTimeline.length === 0 ? (
                  <p className="text-[13px] text-slate-400 text-center py-4">
                    No activity yet.
                  </p>
                ) : (
                  directCustomerTimeline.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-2 p-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="w-7 h-7 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                        {a.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {a.title}
                        </p>
                        <p className="text-[13px] text-slate-500 truncate">{a.detail}</p>
                      </div>
                      <span className="text-[13px] font-mono text-slate-400 shrink-0 whitespace-nowrap">
                        {formatAgo(a.time)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-2.5 py-2 border-b border-slate-200 flex items-center justify-between">
                <p className="text-[13px] font-semibold text-slate-900">Orders</p>
                <Link
                  href="/tiktok/TikTokBusiness/OrdersProductsFulfillment"
                  className="text-[13px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5"
                >
                  Open orders <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="p-2 space-y-1">
                {selectedDirectOrders.length === 0 ? (
                  <p className="text-[13px] text-slate-400 text-center py-3">
                    No orders yet.
                  </p>
                ) : (
                  selectedDirectOrders.map((o) => (
                    <div
                      key={o.reference}
                      className="flex items-center justify-between gap-2 p-1.5 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-mono font-medium text-blue-950 truncate">
                          {o.reference}
                        </p>
                        <p className="text-[13px] font-mono text-slate-400 truncate">
                          {formatDate(o.createdAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[13px] font-medium text-slate-900 tabular-nums">
                          {KES(o.total)}
                        </p>
                        <p className="text-[13px] text-slate-500">{o.status}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedDirectCustomer(null)}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px]"
              >
                Close
              </button>
              <button
                onClick={() => openInboxForDirectCustomer(selectedDirectCustomer)}
                className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px]"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Message in Inbox
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* CREATE LEAD MODAL */}
      {leadModalOpen && (
        <LeadForm
          onClose={() => setLeadModalOpen(false)}
          onSubmit={handleCreateLead}
          onError={(msg) => setToastMessage(msg)}
        />
      )}

      {/* CREATE TICKET MODAL */}
      {ticketModalOpen && (
        <TicketForm
          onClose={() => setTicketModalOpen(false)}
          onSubmit={handleCreateTicket}
          onError={(msg) => setToastMessage(msg)}
        />
      )}

      {/* CREATE FOLLOW-UP MODAL */}
      {followupModalOpen && (
        <FollowupForm
          onClose={() => setFollowupModalOpen(false)}
          onSubmit={handleCreateFollowup}
          onError={(msg) => setToastMessage(msg)}
        />
      )}
    </>
  );
}

function CustomerDetailPage({
  customerId,
  onBack,
}: {
  customerId: string;
  onBack: () => void;
}) {
  const [customer, setCustomer] = useState<AdminCustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  type DetailTab =
    | 'Overview'
    | 'Orders'
    | 'Wishlist & Cart'
    | 'Reviews'
    | 'Support Tickets'
    | 'Communication'
    | 'Addresses'
    | 'Notes';

  const [activeTab, setActiveTab] = useState<DetailTab>('Overview');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [whatsAppOpen, setWhatsAppOpen] = useState(false);
  const [whatsAppText, setWhatsAppText] = useState('');
  const [whatsAppSending, setWhatsAppSending] = useState(false);

  const [emailOpen, setEmailOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState(
    'Important update regarding your account',
  );
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);

  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);

  const [newAddressTitle, setNewAddressTitle] = useState('');
  const [newAddressText, setNewAddressText] = useState('');
  const [newAddressCity, setNewAddressCity] = useState('Nairobi');
  const [addressBusy, setAddressBusy] = useState(false);

  const [newNoteText, setNewNoteText] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const anyModalOpen = whatsAppOpen || emailOpen || blockConfirmOpen;

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWhatsAppOpen(false);
        setEmailOpen(false);
        setBlockConfirmOpen(false);
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [anyModalOpen]);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.customers.detail(Number(customerId));
      setCustomer(res);
      setWhatsAppText(
        `Hello ${res.name}, thank you for being a valued customer.`,
      );
      setEmailBody(
        `Dear ${res.name},\n\nWe appreciate your continued trust in our services.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customer.');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  const toggleBlock = async () => {
    if (!customer) return;
    setBlockBusy(true);
    try {
      const nextBlocked = customer.status === 'Active';
      await adminApi.customers.setBlocked(Number(customerId), nextBlocked);
      setBlockConfirmOpen(false);
      setToastMessage(`Customer ${nextBlocked ? 'blocked' : 'unblocked'}`);
      await fetchDetail();
    } catch {
      setToastMessage('Failed to update status');
    } finally {
      setBlockBusy(false);
    }
  };

  const toggleMarketingConsent = async () => {
    if (!customer) return;
    const next: AdminMarketingConsent =
      customer.marketingConsent === 'Subscribed'
        ? 'Unsubscribed'
        : customer.marketingConsent === 'Unsubscribed'
          ? 'Pending'
          : 'Subscribed';
    try {
      await adminApi.customers.setConsent(Number(customerId), next);
      setToastMessage(`Marketing consent: ${next}`);
      await fetchDetail();
    } catch {
      setToastMessage('Failed to update consent');
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddressTitle.trim() || !newAddressText.trim()) return;
    setAddressBusy(true);
    try {
      await adminApi.customers.addresses.create(Number(customerId), {
        title: newAddressTitle,
        address: newAddressText,
        city: newAddressCity,
      });
      setNewAddressTitle('');
      setNewAddressText('');
      setToastMessage('Address added');
      await fetchDetail();
    } catch {
      setToastMessage('Failed to add address');
    } finally {
      setAddressBusy(false);
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await adminApi.customers.addresses.remove(Number(customerId), Number(id));
      setToastMessage('Address removed');
      await fetchDetail();
    } catch {
      setToastMessage('Failed to remove address');
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    setNoteBusy(true);
    try {
      await adminApi.customers.notes.create(Number(customerId), newNoteText.trim());
      setNewNoteText('');
      setToastMessage('Note added');
      await fetchDetail();
    } catch {
      setToastMessage('Failed to add note');
    } finally {
      setNoteBusy(false);
    }
  };

  const sendWhatsApp = async () => {
    if (!whatsAppText.trim()) return;
    setWhatsAppSending(true);
    try {
      await adminApi.customers.whatsapp(Number(customerId), whatsAppText);
      setWhatsAppOpen(false);
      setToastMessage('WhatsApp message sent');
      await fetchDetail();
    } catch {
      setToastMessage('Failed to send WhatsApp');
    } finally {
      setWhatsAppSending(false);
    }
  };

  const sendEmail = async () => {
    if (!emailSubject.trim() || !emailBody.trim()) return;
    setEmailSending(true);
    try {
      await adminApi.customers.email(Number(customerId), emailSubject, emailBody);
      setEmailOpen(false);
      setToastMessage('Email dispatched');
      await fetchDetail();
    } catch {
      setToastMessage('Failed to send email');
    } finally {
      setEmailSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[13px] text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        Loading customer…
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="min-h-screen flex items-center justify-center p-2">
        <div className="bg-white border border-slate-200 rounded p-6 max-w-md w-full text-center space-y-2">
          <div className="w-12 h-12 bg-red-50 text-red-600 rounded flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-[15px] font-semibold text-slate-900">
            Customer not found
          </h1>
          <p className="text-[13px] text-slate-600">
            {error || 'We could not load this customer.'}
          </p>
          <button
            onClick={onBack}
            className="bg-blue-950 hover:bg-blue-900 text-white font-medium py-2 px-4 rounded text-[13px] transition"
          >
            Back to list
          </button>
        </div>
      </div>
    );
  }

  const avgOrderValue =
    customer.ordersCount > 0
      ? Math.round(customer.totalSpent / customer.ordersCount)
      : 0;

  const tabs: { key: DetailTab; label: string; count?: number }[] = [
    { key: 'Overview', label: 'Overview' },
    { key: 'Orders', label: 'Orders', count: customer.orders.length },
    {
      key: 'Wishlist & Cart',
      label: 'Wishlist & Cart',
      count: customer.wishlist.length + customer.cart.length,
    },
    { key: 'Reviews', label: 'Reviews', count: customer.reviews.length },
    {
      key: 'Support Tickets',
      label: 'Support',
      count: customer.supportTickets.length,
    },
    {
      key: 'Communication',
      label: 'Communication',
      count: customer.communicationLog.length,
    },
    { key: 'Addresses', label: 'Addresses', count: customer.addresses.length },
    { key: 'Notes', label: 'Notes', count: customer.notes.length },
  ];

  return (
    <>
      {toastMessage && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-2 py-2 rounded flex items-center gap-2 text-[13px]">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-3 py-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              className="h-8 w-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="w-10 h-10 rounded-full bg-blue-50 text-blue-950 border border-blue-100 flex items-center justify-center shrink-0 text-[15px] font-semibold">
              {customer.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-[15px] font-semibold text-slate-900 truncate">
                  {customer.name}
                </h1>
                <span
                  className={`inline-block px-1.5 py-0.5 rounded font-medium text-[13px] border ${storefrontSegmentBadge(
                    String(customer.segment),
                  )}`}
                >
                  {String(customer.segment)}
                </span>
                <span
                  className={`inline-block px-2 py-0.5 rounded font-medium text-[13px] border ${customer.status === 'Active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                      : 'bg-red-50 text-red-600 border-red-100'
                    }`}
                >
                  {customer.status}
                </span>
              </div>
              <p className="text-[13px] text-slate-500 font-mono truncate">
                {customer.email} · {customer.phone || '—'} · {customer.location || '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setWhatsAppOpen(true)}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-3 py-2 rounded text-[13px] transition"
            >
              <WhatsAppIcon className="w-4 h-4" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>
            <button
              onClick={() => setEmailOpen(true)}
              className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] transition"
            >
              <Mail className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Email</span>
            </button>
            <button
              onClick={() => setBlockConfirmOpen(true)}
              className={`inline-flex items-center gap-1.5 font-medium px-3 py-2 rounded text-[13px] transition border ${customer.status === 'Active'
                  ? 'bg-white border-red-200 text-red-600 hover:bg-red-50'
                  : 'bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {customer.status === 'Active' ? 'Block' : 'Unblock'}
              </span>
            </button>
          </div>
        </div>

        <div className="max-w-[1700px] mx-auto px-3 pb-2 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded text-[13px] font-medium transition shrink-0 ${activeTab === tab.key
                  ? 'bg-blue-950 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
                }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={`text-[13px] px-1.5 rounded ${activeTab === tab.key
                      ? 'bg-blue-900 text-white'
                      : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-2 py-2">
        {activeTab === 'Overview' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Total orders</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {customer.ordersCount}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Lifetime spend</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
                    KES {customer.totalSpent.toLocaleString()}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <DollarSign className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Avg. order value</p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
                    KES {avgOrderValue.toLocaleString()}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Last order</p>
                  <p className="text-[15px] font-bold font-mono text-slate-900 mt-0.5 truncate">
                    {customer.lastOrderDate || '—'}
                  </p>
                </div>
                <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                <p className="text-[13px] font-semibold text-slate-900">Customer profile</p>
                <div className="space-y-2 text-[13px] pt-2 border-t border-slate-100">
                  <div className="flex items-start gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-500">Email</p>
                      <p className="text-slate-900 truncate">{customer.email}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-500">Phone</p>
                      <p className="text-slate-900 font-mono">{customer.phone || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-500">Location</p>
                      <p className="text-slate-900">{customer.location || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 pt-2 border-t border-slate-100">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-500">Customer since</p>
                      <p className="text-slate-900 font-mono">{customer.dateJoined}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                <p className="text-[13px] font-semibold text-slate-900">Preferences</p>
                <div className="space-y-2 text-[13px] pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Segment</span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-medium border ${storefrontSegmentBadge(
                        String(customer.segment),
                      )}`}
                    >
                      {String(customer.segment)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Top category</span>
                    <span className="font-medium text-slate-900">
                      {customer.mostPurchasedCategory || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Preferred payment</span>
                    <span className="font-medium text-emerald-700">
                      {customer.preferredPayment || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Bell className="w-3 h-3" />
                      Marketing
                    </span>
                    <button
                      onClick={toggleMarketingConsent}
                      className={`inline-block px-2 py-0.5 rounded font-medium border transition ${customer.marketingConsent === 'Subscribed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100'
                          : customer.marketingConsent === 'Unsubscribed'
                            ? 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100'
                            : 'bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-100'
                        }`}
                    >
                      {customer.marketingConsent}
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                <p className="text-[13px] font-semibold text-slate-900">Recent activity</p>
                <div className="space-y-2 text-[13px] pt-1 border-t border-slate-100">
                  {customer.communicationLog.slice(0, 3).map((log) => (
                    <div key={log.id} className="flex items-start gap-2">
                      <span
                        className={`w-6 h-6 rounded flex items-center justify-center shrink-0 border ${channelBadge(
                          log.channel,
                        )}`}
                      >
                        {log.channel === 'WhatsApp' && <WhatsAppIcon className="w-3 h-3" />}
                        {log.channel === 'Email' && <Mail className="w-3 h-3" />}
                        {log.channel === 'SMS' && <Send className="w-3 h-3" />}
                        {log.channel === 'Call' && <Phone className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-slate-900 truncate">{log.subject}</p>
                        <p className="text-slate-400 font-mono">{log.date}</p>
                      </div>
                    </div>
                  ))}
                  {customer.communicationLog.length === 0 && (
                    <p className="text-[13px] text-slate-400 italic">No activity yet.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded">
              <div className="px-2 py-2 border-b border-slate-200 flex items-center justify-between">
                <p className="text-[13px] font-semibold text-slate-900">Recent orders</p>
                <button
                  onClick={() => setActiveTab('Orders')}
                  className="text-[13px] text-blue-950 hover:underline font-medium"
                >
                  View all
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <th className="py-2 px-2 font-medium">Order #</th>
                      <th className="py-2 px-2 font-medium">Date</th>
                      <th className="py-2 px-2 font-medium text-center">Items</th>
                      <th className="py-2 px-2 font-medium text-right">Total</th>
                      <th className="py-2 px-2 font-medium">Payment</th>
                      <th className="py-2 px-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customer.orders.slice(0, 3).map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-2 px-2 font-mono font-medium text-blue-950">
                          {ord.orderNumber}
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-400">
                          {ord.date}
                        </td>
                        <td className="py-2 px-2 text-center text-slate-700">
                          {ord.itemsCount}
                        </td>
                        <td className="py-2 px-2 text-right font-medium text-slate-900">
                          {ord.total.toLocaleString()}
                        </td>
                        <td className="py-2 px-2">
                          <span className="inline-block px-2 py-0.5 rounded font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                            {ord.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span className="inline-block px-2 py-0.5 rounded font-medium bg-blue-50 text-blue-950 border border-blue-100">
                            {ord.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {customer.orders.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          No orders yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Orders' && (
          <div className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-2 py-2 border-b border-slate-200">
              <p className="text-[13px] font-semibold text-slate-900">
                Order history · {customer.orders.length}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <th className="py-2 px-2 font-medium">Order #</th>
                    <th className="py-2 px-2 font-medium">Date</th>
                    <th className="py-2 px-2 font-medium text-center">Items</th>
                    <th className="py-2 px-2 font-medium text-right">Total</th>
                    <th className="py-2 px-2 font-medium">Payment</th>
                    <th className="py-2 px-2 font-medium">Fulfillment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customer.orders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No orders yet.
                      </td>
                    </tr>
                  ) : (
                    customer.orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-2 px-2 font-mono font-medium text-blue-950">
                          {ord.orderNumber}
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-400">{ord.date}</td>
                        <td className="py-2 px-2 text-center text-slate-700">
                          {ord.itemsCount}
                        </td>
                        <td className="py-2 px-2 text-right font-medium text-slate-900">
                          {ord.total.toLocaleString()}
                        </td>
                        <td className="py-2 px-2">
                          <span className="inline-block px-2 py-0.5 rounded font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                            {ord.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span className="inline-block px-2 py-0.5 rounded font-medium bg-blue-50 text-blue-950 border border-blue-100">
                            {ord.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'Wishlist & Cart' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <div className="bg-white border border-slate-200 rounded">
              <div className="px-2 py-2 border-b border-slate-200 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-red-500" />
                <p className="text-[13px] font-semibold text-slate-900">
                  Wishlist · {customer.wishlist.length}
                </p>
              </div>
              <div className="p-2 space-y-2">
                {customer.wishlist.length === 0 ? (
                  <p className="text-[13px] text-slate-400 italic text-center py-6">
                    No wishlist items.
                  </p>
                ) : (
                  customer.wishlist.map((item) => (
                    <div
                      key={item.id}
                      className="bg-slate-50 border border-slate-200 rounded p-2 flex items-center gap-2"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded bg-slate-100 border border-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {item.productName}
                        </p>
                        <p className="text-[13px] font-mono text-slate-400">
                          {item.sku} · Added {item.addedDate}
                        </p>
                      </div>
                      <span className="font-mono font-medium text-slate-900 shrink-0">
                        KES {item.price.toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded">
              <div className="px-2 py-2 border-b border-slate-200 flex items-center gap-1.5">
                <ShoppingCart className="w-3.5 h-3.5 text-blue-950" />
                <p className="text-[13px] font-semibold text-slate-900">
                  Cart · {customer.cart.length}
                </p>
              </div>
              <div className="p-2 space-y-2">
                {customer.cart.length === 0 ? (
                  <p className="text-[13px] text-slate-400 italic text-center py-6">
                    Cart is empty.
                  </p>
                ) : (
                  customer.cart.map((item) => (
                    <div
                      key={item.id}
                      className="bg-slate-50 border border-slate-200 rounded p-2 flex items-center gap-2"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded bg-slate-100 border border-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {item.productName}
                        </p>
                        <p className="text-[13px] font-mono text-slate-400">
                          {item.sku} · Qty {item.qty} · Added {item.addedDate}
                        </p>
                      </div>
                      <span className="font-mono font-medium text-slate-900 shrink-0">
                        KES {(item.price * item.qty).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Reviews' && (
          <div className="bg-white border border-slate-200 rounded">
            <div className="px-2 py-2 border-b border-slate-200">
              <p className="text-[13px] font-semibold text-slate-900">
                Product reviews · {customer.reviews.length}
              </p>
            </div>
            <div className="p-2 space-y-2">
              {customer.reviews.length === 0 ? (
                <p className="text-[13px] text-slate-400 italic text-center py-6">
                  No reviews submitted yet.
                </p>
              ) : (
                customer.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {rev.productName}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3 h-3 ${star <= rev.rating
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-slate-300'
                                }`}
                            />
                          ))}
                          <span className="text-[13px] text-slate-500 ml-1">
                            {rev.rating}.0
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-medium text-[13px] border ${rev.status === 'Published'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                              : rev.status === 'Pending'
                                ? 'bg-amber-50 text-amber-700 border-amber-100'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                        >
                          {rev.status}
                        </span>
                        <span className="text-[13px] font-mono text-slate-400">
                          {rev.date}
                        </span>
                      </div>
                    </div>
                    <p className="text-[13px] text-slate-600">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'Support Tickets' && (
          <div className="bg-white border border-slate-200 rounded">
            <div className="px-2 py-2 border-b border-slate-200">
              <p className="text-[13px] font-semibold text-slate-900">
                Support tickets · {customer.supportTickets.length}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <th className="py-2 px-2 font-medium">Subject</th>
                    <th className="py-2 px-2 font-medium">Priority</th>
                    <th className="py-2 px-2 font-medium">Status</th>
                    <th className="py-2 px-2 font-medium">Opened</th>
                    <th className="py-2 px-2 font-medium">Last update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customer.supportTickets.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400 text-[13px]">
                        No support tickets.
                      </td>
                    </tr>
                  ) : (
                    customer.supportTickets.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="py-2 px-2 font-medium text-slate-900">
                          {t.subject}
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-medium border ${priorityBadge(
                              t.priority,
                            )}`}
                          >
                            {t.priority}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-medium border ${ticketStatusBadge(
                              t.status,
                            )}`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-400">{t.date}</td>
                        <td className="py-2 px-2 font-mono text-slate-400">
                          {t.lastUpdate}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'Communication' && (
          <div className="bg-white border border-slate-200 rounded">
            <div className="px-2 py-2 border-b border-slate-200">
              <p className="text-[13px] font-semibold text-slate-900">
                Communication history · {customer.communicationLog.length}
              </p>
            </div>
            <div className="p-2 space-y-2">
              {customer.communicationLog.length === 0 ? (
                <p className="text-[13px] text-slate-400 italic text-center py-6">
                  No communication recorded.
                </p>
              ) : (
                customer.communicationLog.map((log) => (
                  <div
                    key={log.id}
                    className="bg-slate-50 border border-slate-200 rounded p-2 flex items-start gap-2"
                  >
                    <span
                      className={`w-8 h-8 rounded flex items-center justify-center shrink-0 border ${channelBadge(
                        log.channel,
                      )}`}
                    >
                      {log.channel === 'WhatsApp' && <WhatsAppIcon className="w-4 h-4" />}
                      {log.channel === 'Email' && <Mail className="w-4 h-4" />}
                      {log.channel === 'SMS' && <Send className="w-4 h-4" />}
                      {log.channel === 'Call' && <Phone className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[13px] font-medium text-slate-900">
                          {log.subject}
                        </span>
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded font-medium text-[13px] border ${log.direction === 'Inbound'
                              ? 'bg-blue-50 text-blue-950 border-blue-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                            }`}
                        >
                          {log.direction}
                        </span>
                      </div>
                      <p className="text-[13px] text-slate-500 mt-0.5">
                        {log.channel} · by {log.agent || 'System'}
                      </p>
                    </div>
                    <span className="text-[13px] font-mono text-slate-400 shrink-0">
                      {log.date}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'Addresses' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {customer.addresses.length === 0 ? (
                <p className="text-[13px] text-slate-400 italic py-6 col-span-full text-center">
                  No addresses on file.
                </p>
              ) : (
                customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white border border-slate-200 rounded p-2 space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-blue-950 shrink-0" />
                          <span className="text-[13px] font-medium text-slate-900 truncate">
                            {addr.title}
                          </span>
                        </div>
                        {addr.isDefault && (
                          <span className="bg-blue-50 text-blue-950 border border-blue-100 text-[13px] font-medium px-1.5 py-0.5 rounded shrink-0">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-slate-600 mt-1">{addr.address}</p>
                      <p className="text-[13px] text-slate-400 mt-0.5">{addr.city}</p>
                    </div>
                    <div className="flex justify-end gap-1 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => setToastMessage('Edit address not supported yet')}
                        className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteAddress(addr.id)}
                        className="p-1.5 rounded bg-red-50 hover:bg-red-100 text-red-600 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 max-w-xl space-y-2">
              <p className="text-[13px] font-semibold text-slate-900">Add new address</p>
              <form onSubmit={addAddress} className="space-y-2 text-[13px]">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Label *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Workspace"
                    value={newAddressTitle}
                    onChange={(e) => setNewAddressTitle(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Street address *
                  </label>
                  <input
                    type="text"
                    placeholder="Street, building, apartment"
                    value={newAddressText}
                    onChange={(e) => setNewAddressText(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={newAddressCity}
                    onChange={(e) => setNewAddressCity(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={
                      addressBusy || !newAddressTitle.trim() || !newAddressText.trim()
                    }
                    className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    {addressBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save address
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'Notes' && (
          <div className="max-w-2xl space-y-2">
            <div className="bg-white border border-slate-200 rounded p-2 space-y-2 text-[13px]">
              <p className="font-semibold text-slate-900">Internal notes</p>

              {customer.notes.length === 0 ? (
                <p className="text-[13px] text-slate-400 italic">No notes yet.</p>
              ) : (
                <div className="space-y-2">
                  {customer.notes.map((note) => (
                    <div
                      key={note.id}
                      className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-slate-800">
                          {note.author}
                        </span>
                        <span className="text-[13px] font-mono text-slate-400">
                          {note.date}
                        </span>
                      </div>
                      <p className="text-[13px] text-slate-600">{note.text}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={addNote} className="space-y-2 pt-2 border-t border-slate-100">
                <textarea
                  rows={3}
                  placeholder="Type a confidential note…"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={noteBusy || !newNoteText.trim()}
                    className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded-sm text-[13px] disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    {noteBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Add note
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>

      {whatsAppOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2"
          onClick={() => setWhatsAppOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded max-w-lg w-full p-3 shadow-xl space-y-2 text-[13px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-semibold text-slate-900 inline-flex items-center gap-2">
                <WhatsAppIcon className="w-4 h-4 text-emerald-600" />
                Send WhatsApp message
              </p>
              <button
                onClick={() => setWhatsAppOpen(false)}
                className="h-8 w-8 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-[13px] font-medium text-slate-500 mb-1">Live preview</p>
              <div className="bg-emerald-50 border border-emerald-200 rounded p-2 text-slate-800">
                <p className="whitespace-pre-line">{whatsAppText}</p>
                <p className="text-[13px] text-slate-400 text-right mt-1">
                  Just now ✓✓
                </p>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Message</label>
              <textarea
                rows={4}
                value={whatsAppText}
                onChange={(e) => setWhatsAppText(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setWhatsAppOpen(false)}
                disabled={whatsAppSending}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={sendWhatsApp}
                disabled={whatsAppSending || !whatsAppText.trim()}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
              >
                {whatsAppSending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <WhatsAppIcon className="w-4 h-4" />
                )}
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {emailOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2"
          onClick={() => setEmailOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded max-w-lg w-full p-3 shadow-xl space-y-2 text-[13px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-semibold text-slate-900">Send email</p>
              <button
                onClick={() => setEmailOpen(false)}
                className="h-8 w-8 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Body</label>
              <textarea
                rows={5}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setEmailOpen(false)}
                disabled={emailSending}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={sendEmail}
                disabled={emailSending || !emailSubject.trim() || !emailBody.trim()}
                className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
              >
                {emailSending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Mail className="w-3.5 h-3.5" />
                )}
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {blockConfirmOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2"
          onClick={() => setBlockConfirmOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded max-w-md w-full p-3 shadow-xl text-center space-y-2 text-[13px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`w-10 h-10 rounded flex items-center justify-center mx-auto ${customer.status === 'Active'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-emerald-50 text-emerald-700'
                }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">
                {customer.status === 'Active' ? 'Block customer?' : 'Unblock customer?'}
              </h3>
              <p className="text-[13px] text-slate-500 mt-1">
                {customer.status === 'Active'
                  ? 'They will not be able to log in or place new orders.'
                  : 'Their full purchasing privileges will be restored.'}
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <button
                onClick={() => setBlockConfirmOpen(false)}
                disabled={blockBusy}
                className="flex-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={toggleBlock}
                disabled={blockBusy}
                className={`flex-1 font-medium py-2 rounded text-[13px] text-white disabled:opacity-50 inline-flex items-center justify-center gap-1.5 ${customer.status === 'Active'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
              >
                {blockBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Modal({
  onClose,
  title,
  subtitle,
  children,
}: {
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2"
      onClick={onClose}
      role="presentation"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="bg-white border border-slate-200 rounded max-w-2xl w-full shadow-xl max-h-[92vh] flex flex-col"
      >
        <div className="px-3 py-2.5 border-b border-slate-200 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900 truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[13px] text-slate-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 text-[13px]">{children}</div>
      </div>
    </div>
  );
}

function LeadForm({
  onClose,
  onSubmit,
  onError,
}: {
  onClose: () => void;
  onSubmit: (payload: AdminLeadWrite) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [phone, setPhone] = useState('');
  const [interest, setInterest] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [source, setSource] = useState('tiktok_dm');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        handle: handle.trim(),
        phone: phone.trim(),
        interest: interest.trim(),
        estimatedValue: estimatedValue.trim() ? estimatedValue.trim() : '0',
        source: source as AdminLeadWrite['source'],
        notes: notes.trim(),
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create lead');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} title="New lead" subtitle="Record a new potential customer">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Name *</label>
            <input
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              TikTok handle
            </label>
            <input
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@username"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Phone</label>
            <input
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Source</label>
            <select
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="tiktok_dm">TikTok DM</option>
              <option value="tiktok_comment">TikTok Comment</option>
              <option value="live">TikTok LIVE</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="phone">Phone</option>
              <option value="bio_link">Bio Link</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Product of interest
            </label>
            <input
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Estimated value (KES)
            </label>
            <input
              type="number"
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={estimatedValue}
              onChange={(e) => setEstimatedValue(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">Notes</label>
          <textarea
            rows={3}
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || busy}
            className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            Save lead
          </button>
        </div>
      </form>
    </Modal>
  );
}

function TicketForm({
  onClose,
  onSubmit,
  onError,
}: {
  onClose: () => void;
  onSubmit: (payload: AdminSupportTicketWrite) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [customer, setCustomer] = useState('');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Normal' | 'High' | 'Urgent'>('Normal');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.trim() || !subject.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit({
        customer: customer.trim(),
        subject: subject.trim(),
        priority,
        description: description.trim(),
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} title="New support ticket" subtitle="Log a customer issue">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="block font-medium text-slate-700 mb-1">Customer *</label>
          <input
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">Subject *</label>
          <input
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">Priority</label>
          <select
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={priority}
            onChange={(e) =>
              setPriority(e.target.value as 'Low' | 'Normal' | 'High' | 'Urgent')
            }
          >
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">Description</label>
          <textarea
            rows={4}
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!customer.trim() || !subject.trim() || busy}
            className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            Create ticket
          </button>
        </div>
      </form>
    </Modal>
  );
}

function FollowupForm({
  onClose,
  onSubmit,
  onError,
}: {
  onClose: () => void;
  onSubmit: (payload: AdminFollowUpWrite) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [type, setType] = useState<'Call' | 'Message' | 'Email' | 'Visit'>('Call');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !date || busy) return;
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        phone: phone.trim(),
        type,
        date,
        notes: notes.trim(),
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to schedule follow-up');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} title="Schedule follow-up" subtitle="Set a reminder">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="block font-medium text-slate-700 mb-1">Name *</label>
          <input
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Phone</label>
            <input
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Type</label>
            <select
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              value={type}
              onChange={(e) =>
                setType(e.target.value as 'Call' | 'Message' | 'Email' | 'Visit')
              }
            >
              <option value="Call">Call</option>
              <option value="Message">Message</option>
              <option value="Email">Email</option>
              <option value="Visit">Visit</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">Date *</label>
          <input
            type="datetime-local"
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700 mb-1">Notes</label>
          <textarea
            rows={3}
            className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || !date || busy}
            className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            Schedule
          </button>
        </div>
      </form>
    </Modal>
  );
}

function FilterDropdown({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: string | null;
  options: string[];
  labels?: Record<string, string>;
  onChange: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', onDoc);
      document.addEventListener('keydown', onKey);
    }
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isActive = value !== null;
  const display = value ? labels?.[value] ?? value : label;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 border rounded px-3 py-2 text-[13px] font-medium transition whitespace-nowrap ${isActive
            ? 'bg-blue-50 border-blue-950 text-blue-950'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
      >
        {display}
        <ChevronDown className={`w-3.5 h-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full mt-1 left-0 w-56 rounded border border-slate-200 bg-white shadow-lg z-50 p-1">
          <button
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            className={`w-full text-left px-2 py-2 rounded text-[13px] ${!isActive
                ? 'bg-blue-50 text-blue-950 font-medium'
                : 'text-slate-700 hover:bg-slate-50'
              }`}
          >
            All {label.toLowerCase()}
          </button>
          <div className="border-t border-slate-100 my-1" />
          {options.map((opt) => {
            const selected = value === opt;
            return (
              <button
                key={opt}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-2 py-2 rounded text-[13px] flex items-center justify-between ${selected
                    ? 'bg-blue-50 text-blue-950 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                  }`}
              >
                <span className="truncate">{labels?.[opt] ?? opt}</span>
                {selected && <Check className="w-3.5 h-3.5" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}