'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle, AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, BarChart3,
  Calendar, CalendarDays, CheckCircle2, ChevronRight, Clock, CreditCard, DollarSign,
  Download, Eye, FileWarning, Inbox, LayoutDashboard, Loader2, Megaphone, MessageSquare,
  MousePointerClick, Package, PenSquare, Percent, RefreshCw, Repeat, RotateCcw, Share2,
  ShoppingBag, ShoppingCart, Sparkles, Store, TrendingDown, TrendingUp, Truck,
  UserPlus, UserRound, Users, X,
} from 'lucide-react';
import {
  FiActivity, FiAlertCircle, FiAlertTriangle, FiArrowRight, FiBarChart2, FiCheckCircle,
  FiClock, FiCreditCard, FiDollarSign, FiExternalLink, FiEye, FiHelpCircle, FiInbox,
  FiMessageCircle, FiMessageSquare, FiMinus, FiMonitor, FiMousePointer, FiPackage,
  FiPhone, FiPlus, FiRotateCcw, FiSend, FiCalendar,FiSettings, FiShield, FiShoppingBag,
  FiShoppingCart, FiTrendingDown, FiTrendingUp, FiUser, FiUserCheck, FiUserPlus,
  FiUsers, FiVolume2, FiXCircle, FiZap,
} from 'react-icons/fi';
import { FaFacebook, FaInstagram, FaTiktok, FaWhatsapp, FaYoutube } from 'react-icons/fa';
import { BsBarChartFill, BsCheckAll } from 'react-icons/bs';
import type { IconType } from 'react-icons';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

import { adminApi } from '@/lib/admin-api';
import { useSettings } from '@/components/admin/_settings-context';
import { ApiError } from '@/lib/api';
import type {
  AdminAnalyticsSummaryResponse, AdminCustomerFull, AdminCustomerStatsFull,
  AdminDirectContent, AdminDirectCreator, AdminDirectLive, AdminDirectOrder,
  AdminFinanceSummaryResponse, AdminInboxConversation, AdminProduct,
  OverviewKpi, OverviewLowStockRow, OverviewModuleSummary, OverviewQuery,
  OverviewRange, OverviewResponse, OverviewTopProduct,
} from '@/lib/admin-types';

type UiDateRange = 'Today' | '7d' | '30d' | '90d' | 'Custom';
type OverviewTab = 'store' | 'pos' | 'social' | 'tiktok' | 'whatsapp';
type PlatformKey = 'youtube' | 'facebook' | 'instagram' | 'tiktok';
type PlatformFilter = PlatformKey | 'all';
type WaPeriod = '7d' | '30d' | '90d';
type MetricValue = { value: number | null; previous: number | null; available: boolean };

const BLUE = '#172554';
const CHANNEL_COLORS = ['#172554', '#10b981', '#ec4899', '#0284c7', '#f59e0b', '#6366f1', '#94a3b8'];
const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '2px', color: '#0f172a', fontSize: '12px',
};

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:8000'
).replace(/\/+$/, '');

function resolveImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  const s = String(url).trim();
  if (!s) return '';
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:')) return s;
  return `${BACKEND_URL}${s.startsWith('/') ? s : `/${s}`}`;
}

const UI_TO_API_RANGE: Record<UiDateRange, OverviewRange> = {
  Today: 'today', '7d': '7d', '30d': '30d', '90d': '90d', Custom: 'custom',
};

const KPI_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  DollarSign, Calendar, ShoppingCart, Clock, CheckCircle2, Users, Package, AlertTriangle, RotateCcw, CreditCard,
};

const STATUS_STYLES: Record<string, string> = {
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  Processing: 'bg-blue-50 text-blue-950 border-blue-100',
  Shipped: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  Pending: 'bg-amber-50 text-amber-700 border-amber-100',
  Confirmed: 'bg-sky-50 text-sky-900 border-sky-200',
  Cancelled: 'bg-red-50 text-red-600 border-red-100',
  Returned: 'bg-orange-50 text-orange-700 border-orange-200',
  Failed: 'bg-red-50 text-red-600 border-red-100',
};

const POS_STATUS_STYLES: Record<'completed' | 'pending' | 'failed' | 'refunded', string> = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  pending: 'bg-amber-50 text-amber-700 border-amber-100',
  failed: 'bg-red-50 text-red-600 border-red-100',
  refunded: 'bg-slate-50 text-slate-600 border-slate-200',
};

const POS_STATUS_LABELS = { completed: 'Completed', pending: 'Pending', failed: 'Failed', refunded: 'Refunded' };

const ORDER_STATUSES = [
  'New', 'Awaiting Payment', 'Paid', 'Awaiting Shipment', 'Shipped', 'Delivered', 'Cancelled', 'Returned',
];

const PLATFORM_META: Record<PlatformKey, { label: string; icon: IconType; brand: string; color: string }> = {
  youtube: { label: 'YouTube', icon: FaYoutube, brand: 'text-rose-600 bg-rose-50', color: '#e11d48' },
  facebook: { label: 'Facebook', icon: FaFacebook, brand: 'text-blue-700 bg-blue-50', color: '#1d4ed8' },
  instagram: { label: 'Instagram', icon: FaInstagram, brand: 'text-pink-600 bg-pink-50', color: '#db2777' },
  tiktok: { label: 'TikTok', icon: FaTiktok, brand: 'text-slate-900 bg-slate-100', color: '#172554' },
};

const WA_STATE_META: Record<string, { label: string; dot: string; text: string; bg: string; border: string }> = {
  connected: { label: 'Connected', dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  connecting: { label: 'Connecting', dot: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  disconnected: { label: 'Disconnected', dot: 'bg-slate-400', text: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200' },
  expired: { label: 'Expired', dot: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
  action_required: { label: 'Action needed', dot: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
  error: { label: 'Error', dot: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
};

const WA_SEVERITY_META: Record<'critical' | 'warning' | 'info', { bg: string; border: string; text: string; icon: IconType }> = {
  critical: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', icon: FiXCircle },
  warning: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', icon: FiAlertCircle },
  info: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-950', icon: FiAlertCircle },
};

/* -------------------------------------------------------------------------- */
/*  Data Interfaces                                                           */
/* -------------------------------------------------------------------------- */

type SalesPoint = { date: string; revenue: number; transactions: number; cash: number; mpesa: number };
type PosTransaction = {
  id: string; receiptNumber: string; createdAt: string; customerName: string | null;
  itemsCount: number; total: number; paymentMethod: string;
  paymentStatus: 'completed' | 'pending' | 'failed' | 'refunded'; cashierName: string;
};
type BestSellingProduct = { id: string; name: string; sku: string; image: string | null; quantitySold: number; revenue: number };
type CashierActivity = {
  id: string; name: string; shiftActive: boolean; shiftStartedAt: string | null;
  totalSales: number; transactionCount: number; cashDrawerStatus: 'open' | 'closed' | null;
};
type PosOverviewData = {
  kpis: {
    todayRevenue: MetricValue; completedTransactions: MetricValue; productsSold: MetricValue;
    averageTransactionValue: MetricValue; cashPayments: MetricValue; mpesaPayments: MetricValue;
    pendingPayments: MetricValue; refunds: MetricValue;
  };
  series: SalesPoint[];
  recentTransactions: PosTransaction[];
  bestSellers: BestSellingProduct[];
  cashiers: CashierActivity[];
  shift: { active: boolean; cashierName: string | null; startedAt: string | null; terminal: string | null } | null;
};

type SocialConnectionStatus =
  | 'connected' | 'not_connected' | 'connecting' | 'authorization_expired'
  | 'permission_required' | 'sync_failed' | 'temporarily_unavailable';
type SocialSeriesPoint = { date: string; value: number };
type SocialPlatformSeries = { platform: PlatformKey; points: SocialSeriesPoint[] };
type SocialOverviewPayload = {
  accounts: Array<{
    platform: PlatformKey; status: SocialConnectionStatus; account_name?: string | null;
    username?: string | null; followers?: number | null; last_synced_at?: string | null; error?: string | null;
  }>;
  kpis: {
    total_followers: number | null; follower_growth: number | null; reach: number | null;
    impressions: number | null; views: number | null; engagement: number | null;
    published_posts: number | null; scheduled_posts: number | null; unanswered: number | null;
  };
  kpi_deltas?: Record<string, number | null>;
  ecommerce?: {
    visitors: number | null; product_views: number | null; add_to_cart: number | null;
    checkouts: number | null; orders: number | null; revenue: number | null;
    conversion_rate: number | null; aov: number | null; currency?: string | null;
    total_store_revenue?: number | null; unattributed_orders?: number | null; unattributed_revenue?: number | null;
  };
  series?: {
    followers?: SocialPlatformSeries[]; reach?: SocialPlatformSeries[]; views?: SocialPlatformSeries[];
    impressions?: SocialPlatformSeries[]; engagement?: SocialPlatformSeries[]; revenue?: SocialPlatformSeries[];
    funnel?: { visitors: number; product_views: number; add_to_cart: number; checkouts: number; orders: number } | null;
  };
  comparison?: Array<{
    platform: PlatformKey; account_name?: string | null; followers?: number | null; growth?: number | null;
    reach?: number | null; views?: number | null; engagement?: number | null; link_clicks?: number | null;
    website_visitors?: number | null; attributed_orders?: number | null; attributed_revenue?: number | null;
  }>;
  top_content?: Array<{
    id: string; platform: PlatformKey; content_type?: string | null; title: string;
    thumbnail_url?: string | null; published_at?: string | null; permalink?: string | null;
    views?: number | null; reach?: number | null; engagement?: number | null;
    link_clicks?: number | null; attributed_orders?: number | null; attributed_revenue?: number | null;
  }>;
  activity?: Array<{
    id: string; kind: 'published' | 'scheduled' | 'message' | 'campaign' | 'failed' | 'account';
    title: string; platform?: PlatformKey | null; at?: string | null; href?: string | null; status?: string | null;
  }>;
  alerts?: Array<{
    id: string; severity: 'info' | 'warning' | 'error'; title: string;
    description?: string | null; href?: string | null; action_label?: string | null;
  }>;
  last_synced_at?: string | null;
  currency?: string | null;
};

interface NormalizedProduct {
  id: number | string; name: string; sku: string; image: string; price: string;
  stockQuantity: number; lowStockThreshold: number; category: string; brand: string;
  salesCount: number; revenue: string; isActive: boolean;
}
interface NormalizedOrder extends AdminDirectOrder { createdAt: string; }

type WaConnectionSummary = {
  state: string; displayName: string | null; phoneNumber: string | null; phoneVerified: boolean | null;
  apiStatus: 'ok' | 'degraded' | 'down' | null; webhookStatus: 'ok' | 'degraded' | 'down' | null;
  lastSyncedAt: string | null; requiredAction: string | null;
};
type WhatsAppOverviewData = {
  connection: WaConnectionSummary;
  period: WaPeriod;
  messaging: {
    sent: MetricValue; delivered: MetricValue; read: MetricValue; failed: MetricValue;
    incoming: MetricValue; outgoing: MetricValue; activeConversations: MetricValue; unansweredConversations: MetricValue;
  } | null;
  customerCommerce: {
    newContacts: MetricValue; returningCustomers: MetricValue; enquiries: MetricValue;
    referredVisits: MetricValue; attributedOrders: MetricValue; attributedRevenue: MetricValue;
  } | null;
  chart: Array<{ date: string; sent: number; delivered: number; read: number; failed: number; incoming: number }>;
  conversations: Array<{
    id: string; customerName: string | null; phoneNumber: string; lastMessagePreview: string;
    lastMessageAt: string; assignedTo: string | null; unread: boolean; orderId: string | null;
  }>;
  products: {
    recentlyShared: Array<{ productId: string; name: string; sharedAt: string }>;
    productEnquiries: number; syncIssues: number; whatsappOrders: number;
    recentNotifications: Array<{ orderId: string; reference: string; status: string; at: string }>;
  } | null;
  automation: {
    activeAutomations: number; successfulRuns: number; failedRuns: number;
    scheduledCampaigns: number; campaignsNeedingAttention: number;
    templateAlerts: Array<{ templateId: string; name: string; status: 'approved' | 'rejected' | 'pending'; at: string }>;
  } | null;
  alerts: Array<{
    id: string; severity: 'critical' | 'warning' | 'info'; title: string;
    description: string; resolveHref: string; resolveLabel: string;
  }>;
};

/* -------------------------------------------------------------------------- */
/*  Formatting Helpers                                                        */
/* -------------------------------------------------------------------------- */

function formatNumber(v: number | string | null | undefined): string {
  if (v === null || v === undefined) return '—';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? new Intl.NumberFormat('en-KE').format(n) : '—';
}

function formatCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('en-KE');
}

function formatCurrency(v: number | string | null | undefined, currency = 'KES'): string {
  if (v === null || v === undefined) return '—';
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return '—';
  try {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency', currency: currency || 'KES', maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `KES ${n.toLocaleString('en-KE')}`;
  }
}

function formatPercent(v: number | string | null | undefined, digits = 1): string {
  if (v === null || v === undefined) return '—';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? `${n.toFixed(digits)}%` : '—';
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  try {
    return new Date(ts).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatRelative(iso: string | null | undefined, emptyLabel = '—'): string {
  if (!iso) return emptyLabel;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return emptyLabel;
  const min = Math.floor(Math.max(0, Date.now() - then) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

function todayLabel(): string {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
}

function socialStatusMeta(status: SocialConnectionStatus) {
  switch (status) {
    case 'connected':
      return { label: 'Connected', chip: 'bg-emerald-50 border-emerald-200 text-emerald-700', dot: 'bg-emerald-500', warn: false };
    case 'connecting':
      return { label: 'Connecting…', chip: 'bg-blue-50 border-blue-200 text-blue-950', dot: 'bg-blue-500 animate-pulse', warn: false };
    case 'not_connected':
      return { label: 'Not connected', chip: 'bg-slate-50 border-slate-200 text-slate-500', dot: 'bg-slate-300', warn: false };
    case 'authorization_expired':
      return { label: 'Auth expired', chip: 'bg-amber-50 border-amber-200 text-amber-700', dot: 'bg-amber-500', warn: true };
    case 'permission_required':
      return { label: 'Permission needed', chip: 'bg-amber-50 border-amber-200 text-amber-700', dot: 'bg-amber-500', warn: true };
    case 'sync_failed':
      return { label: 'Sync failed', chip: 'bg-red-50 border-red-200 text-red-600', dot: 'bg-red-500', warn: true };
    default:
      return { label: 'Unavailable', chip: 'bg-slate-50 border-slate-200 text-slate-600', dot: 'bg-slate-400', warn: true };
  }
}

function sourceLabel(s: string | null | undefined): string {
  const map: Record<string, string> = {
    whatsapp: 'WhatsApp', phone: 'Phone', admin: 'Admin', live: 'TikTok LIVE',
    video_dm: 'Video DM', bio_link: 'Bio Link', tiktok_dm: 'TikTok DM',
    tiktok_comment: 'TikTok Comment', instagram_dm: 'Instagram DM', email: 'Email',
  };
  return (s && map[s]) || String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
}

function initials(name: string | null | undefined): string {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
}

function detailOf(err: ApiError): string | null {
  if (typeof err.data === 'object' && err.data && 'detail' in err.data) {
    const d = (err.data as { detail: unknown }).detail;
    if (typeof d === 'string') return d;
  }
  return null;
}

function parseTabParam(raw: string | null): OverviewTab {
  if (raw === 'pos' || raw === 'social' || raw === 'tiktok' || raw === 'whatsapp') return raw;
  return 'store';
}

/* -------------------------------------------------------------------------- */
/*  Main Export                                                               */
/* -------------------------------------------------------------------------- */

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-[13px] text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin mr-2" />
          Loading dashboard…
        </div>
      }
    >
      <AdminDashboardInner />
    </Suspense>
  );
}

function AdminDashboardInner() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const { settings: runtimeSettings } = useSettings();
  const [activeTab, setActiveTab] = useState<OverviewTab>(() => parseTabParam(tabParam));

  useEffect(() => {
    if (tabParam) setActiveTab(parseTabParam(tabParam));
  }, [tabParam]);

  const switchTab = useCallback((tab: OverviewTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const [dateRange, setDateRange] = useState<UiDateRange>('7d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [appliedCustom, setAppliedCustom] = useState<{ start: string; end: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  /* Store */
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<OverviewTopProduct | null>(null);
  const [restockProduct, setRestockProduct] = useState<OverviewLowStockRow | null>(null);
  const [restockQty, setRestockQty] = useState(10);
  const [restockError, setRestockError] = useState<string | null>(null);
  const [isRestocking, setIsRestocking] = useState(false);

  /* POS */
  const [posData, setPosData] = useState<PosOverviewData | null>(null);
  const [posLoading, setPosLoading] = useState(false);
  const [posError, setPosError] = useState<string | null>(null);

  /* Social */
  const [socialPlatform, setSocialPlatform] = useState<PlatformFilter>('all');
  const [socialData, setSocialData] = useState<SocialOverviewPayload | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [socialLastUpdated, setSocialLastUpdated] = useState<number>(Date.now());
  const [contentSort, setContentSort] = useState<'views' | 'engagement' | 'revenue'>('views');
  const [contentPlatform, setContentPlatform] = useState<PlatformFilter>('all');

  /* TikTok Business */
  const [ttSourceFilter, setTtSourceFilter] = useState('all');
  const [ttChartMetric, setTtChartMetric] = useState<'revenue' | 'orders' | 'aov' | 'profit'>('revenue');
  const [ttChartInterval, setTtChartInterval] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [ttLoading, setTtLoading] = useState(false);
  const [ttError, setTtError] = useState<string | null>(null);
  const [ttOrders, setTtOrders] = useState<NormalizedOrder[]>([]);
  const [ttProducts, setTtProducts] = useState<NormalizedProduct[]>([]);
  const [ttCustomers, setTtCustomers] = useState<AdminCustomerFull[]>([]);
  const [ttCustomerStats, setTtCustomerStats] = useState<AdminCustomerStatsFull | null>(null);
  const [ttCreators, setTtCreators] = useState<AdminDirectCreator[]>([]);
  const [ttInbox, setTtInbox] = useState<AdminInboxConversation[]>([]);
  const [ttContent, setTtContent] = useState<AdminDirectContent[]>([]);
  const [ttLives, setTtLives] = useState<AdminDirectLive[]>([]);
  const [ttAnalyticsSummary, setTtAnalyticsSummary] = useState<AdminAnalyticsSummaryResponse | null>(null);
  const [ttFinanceSummary, setTtFinanceSummary] = useState<AdminFinanceSummaryResponse | null>(null);

  /* WhatsApp */
  const [waData, setWaData] = useState<WhatsAppOverviewData | null>(null);
  const [waLoading, setWaLoading] = useState(false);
  const [waError, setWaError] = useState<string | null>(null);

  const waPeriod: WaPeriod = useMemo(() => {
    if (dateRange === 'Today' || dateRange === '7d') return '7d';
    if (dateRange === '90d') return '90d';
    return '30d';
  }, [dateRange]);

  const periodLabel =
    dateRange === 'Today' ? 'Today'
      : dateRange === '7d' ? 'Last 7 days'
        : dateRange === '30d' ? 'Last 30 days'
          : dateRange === '90d' ? 'Last 90 days'
            : appliedCustom ? `${appliedCustom.start} → ${appliedCustom.end}` : 'Custom range';

  /* ---- Loaders ---- */
  const loadStoreData = useCallback(async (signal?: AbortSignal) => {
    const query: OverviewQuery = { range: UI_TO_API_RANGE[dateRange] };
    if (dateRange === 'Custom') {
      if (!appliedCustom?.start || !appliedCustom?.end) return;
      query.start = appliedCustom.start;
      query.end = appliedCustom.end;
    }
    const res = await adminApi.overview.get(query, signal);
    if (signal?.aborted) return;
    if (res.error) { setError(res.error); setData(null); }
    else { setData(res); setError(null); }
  }, [dateRange, appliedCustom]);

  const loadPosData = useCallback(async (signal?: AbortSignal) => {
    const period = UI_TO_API_RANGE[dateRange];
    if (period === 'custom' && (!appliedCustom?.start || !appliedCustom?.end)) return;
    setPosLoading(true);
    setPosError(null);
    try {
      const query: Record<string, unknown> = { period };
      if (period === 'custom' && appliedCustom) { query.from = appliedCustom.start; query.to = appliedCustom.end; }
      const res = (await adminApi.pos.overview.get(query, signal)) as PosOverviewData & { error?: string };
      if (signal?.aborted) return;
      if (res?.error) { setPosError(res.error ?? 'Could not load POS overview.'); setPosData(null); }
      else setPosData(res);
    } catch (err) {
      if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
      setPosError('Could not load POS overview.');
      setPosData(null);
    } finally {
      if (!signal?.aborted) setPosLoading(false);
    }
  }, [dateRange, appliedCustom]);

  const loadSocialData = useCallback(async (signal?: AbortSignal) => {
    const range = UI_TO_API_RANGE[dateRange];
    if (range === 'custom' && (!appliedCustom?.start || !appliedCustom?.end)) return;
    setSocialLoading(true);
    setSocialError(null);
    try {
      const params: { range: string; platform: string; from?: string; to?: string } = { range, platform: socialPlatform };
      if (range === 'custom' && appliedCustom) { params.from = appliedCustom.start; params.to = appliedCustom.end; }
      const payload = (await adminApi.social.overview.get(params, signal)) as SocialOverviewPayload;
      if (signal?.aborted) return;
      setSocialData(payload);
      setSocialLastUpdated(Date.now());
    } catch (err) {
      if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
      setSocialError(err instanceof ApiError ? detailOf(err) ?? 'Could not load social overview data.' : err instanceof Error ? err.message : 'Could not load social overview data.');
    } finally {
      if (!signal?.aborted) setSocialLoading(false);
    }
  }, [dateRange, appliedCustom, socialPlatform]);

  const loadTikTokData = useCallback(async (signal?: AbortSignal) => {
    setTtLoading(true);
    setTtError(null);
    const results = await Promise.allSettled([
      adminApi.directOrders.orders.list({}, signal),
      adminApi.products.list(signal),
      adminApi.directOrders.customers.list({ limit: 200 }, signal),
      adminApi.directOrders.customers.stats(signal),
      adminApi.directOrders.creators.list({}, signal),
      adminApi.directOrders.inbox.list({}, signal),
      adminApi.directOrders.content.list({}, signal),
      adminApi.directOrders.lives.list({}, signal),
      adminApi.directOrders.analytics.summary(signal),
      adminApi.directOrders.finance.summary(signal),
    ]);
    if (signal?.aborted) return;

    if (results[0].status === 'fulfilled') {
      const list = (results[0].value || []) as Array<AdminDirectOrder & { createdAt?: string; created_at?: string }>;
      setTtOrders(list.map((o) => ({ ...o, createdAt: o.createdAt || o.created_at || '' })));
    }
    if (results[1].status === 'fulfilled') {
      const list = (results[1].value || []) as AdminProduct[];
      setTtProducts(list.map((p) => ({
        id: p.id, name: p.name, sku: p.slug || '', image: p.images?.[0]?.url || '', price: p.price,
        stockQuantity: p.stock_quantity ?? 0, lowStockThreshold: p.low_stock_threshold ?? 5,
        category: p.category?.name || '', brand: p.brand?.name || '',
        salesCount: p.sales_count ?? 0, revenue: p.sales_volume ?? '0', isActive: p.is_active,
      })));
    }
    if (results[2].status === 'fulfilled') {
      const v = results[2].value;
      setTtCustomers(Array.isArray(v) ? v : v?.results ?? []);
    }
    if (results[3].status === 'fulfilled') setTtCustomerStats(results[3].value);
    if (results[4].status === 'fulfilled') setTtCreators(results[4].value || []);
    if (results[5].status === 'fulfilled') setTtInbox(results[5].value || []);
    if (results[6].status === 'fulfilled') setTtContent(results[6].value || []);
    if (results[7].status === 'fulfilled') setTtLives(results[7].value || []);
    if (results[8].status === 'fulfilled') setTtAnalyticsSummary(results[8].value);
    if (results[9].status === 'fulfilled') setTtFinanceSummary(results[9].value);

    if (results.every((r) => r.status === 'rejected')) {
      const first = results[0] as PromiseRejectedResult;
      if ((first.reason as { name?: string })?.name !== 'AbortError') {
        setTtError(first.reason instanceof Error ? first.reason.message : 'Failed to load TikTok Business overview');
      }
    }
    setTtLoading(false);
  }, []);

  const loadWhatsAppData = useCallback(async (signal?: AbortSignal) => {
    setWaLoading(true);
    setWaError(null);
    try {
      const json = (await adminApi.whatsapp.overview.get(waPeriod, signal)) as WhatsAppOverviewData;
      if (signal?.aborted) return;
      setWaData(json);
    } catch (err) {
      if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
      setWaError('Could not load WhatsApp overview data.');
    } finally {
      if (!signal?.aborted) setWaLoading(false);
    }
  }, [waPeriod]);

  useEffect(() => {
    if (activeTab !== 'store') return;
    const ac = new AbortController();
    setIsLoading(true);
    setError(null);
    loadStoreData(ac.signal)
      .catch((err) => { if (!ac.signal.aborted) setError(err instanceof Error ? err.message : 'Failed to load dashboard'); })
      .finally(() => { if (!ac.signal.aborted) setIsLoading(false); });
    return () => ac.abort();
  }, [activeTab, loadStoreData]);

  useEffect(() => {
    if (activeTab !== 'pos') return;
    const ac = new AbortController();
    void loadPosData(ac.signal);
    return () => ac.abort();
  }, [activeTab, loadPosData]);

  useEffect(() => {
    if (activeTab !== 'social') return;
    const ac = new AbortController();
    void loadSocialData(ac.signal);
    return () => ac.abort();
  }, [activeTab, loadSocialData]);

  useEffect(() => {
    if (activeTab !== 'tiktok') return;
    const ac = new AbortController();
    void loadTikTokData(ac.signal);
    return () => ac.abort();
  }, [activeTab, loadTikTokData]);

  useEffect(() => {
    if (activeTab !== 'whatsapp') return;
    const ac = new AbortController();
    void loadWhatsAppData(ac.signal);
    return () => ac.abort();
  }, [activeTab, loadWhatsAppData]);

  const anyLoading =
    activeTab === 'store' ? isLoading
      : activeTab === 'pos' ? posLoading
        : activeTab === 'social' ? socialLoading
          : activeTab === 'tiktok' ? ttLoading
            : waLoading;

  const handleRefresh = async () => {
    try {
      if (activeTab === 'store') {
        const rangeKey = dateRange === 'Custom' && appliedCustom ? `custom:${appliedCustom.start}..${appliedCustom.end}` : UI_TO_API_RANGE[dateRange];
        await adminApi.overview.refreshCache({ range: rangeKey });
        setIsLoading(true);
        await loadStoreData();
        setIsLoading(false);
        showToast('Store overview refreshed');
      } else if (activeTab === 'pos') { await loadPosData(); showToast('POS overview refreshed'); }
      else if (activeTab === 'social') { await loadSocialData(); showToast('Social overview refreshed'); }
      else if (activeTab === 'tiktok') { await loadTikTokData(); showToast('TikTok Business overview refreshed'); }
      else { await loadWhatsAppData(); showToast('WhatsApp overview refreshed'); }
    } catch {
      setIsLoading(false);
      showToast('Refresh failed');
    }
  };

  /* ---- Store derived ---- */
  const kpis = data?.kpis ?? [];
  const revenueChart = data?.revenue_chart ?? [];
  const orderStatus = data?.order_status ?? [];
  const topProducts = data?.top_products ?? [];
  const recentOrders = data?.recent_orders ?? [];
  const recentCustomers = data?.recent_customers ?? [];
  const lowStock = data?.low_stock ?? [];
  const topCategories = data?.top_categories ?? [];
  const recentTransactions = data?.recent_transactions ?? [];
  const paymentMethods = data?.payment_methods ?? [];
  const moduleSummaries: OverviewModuleSummary[] = data?.module_summaries ?? [];
  const totalOrdersForPie = useMemo(() => orderStatus.reduce((s, x) => s + (x.value || 0), 0), [orderStatus]);

  /* ---- POS derived ---- */
  const posKpis = posData?.kpis;
  const posSeries = posData?.series ?? [];
  const posRecentTransactions = posData?.recentTransactions ?? [];
  const posBestSellers = posData?.bestSellers ?? [];
  const posCashiers = posData?.cashiers ?? [];
  const posShift = posData?.shift ?? null;
  const totalCash = useMemo(() => posSeries.reduce((s, p) => s + (p.cash || 0), 0), [posSeries]);
  const totalMpesa = useMemo(() => posSeries.reduce((s, p) => s + (p.mpesa || 0), 0), [posSeries]);
  const totalPosPayments = totalCash + totalMpesa;
  const cashShare = totalPosPayments > 0 ? (totalCash / totalPosPayments) * 100 : null;
  const mpesaShare = totalPosPayments > 0 ? (totalMpesa / totalPosPayments) * 100 : null;

  /* ---- Social derived ---- */
  const socialAccounts = socialData?.accounts ?? [];
  const socialKpis = socialData?.kpis;
  const socialDeltas = socialData?.kpi_deltas ?? {};
  const socialEcom = socialData?.ecommerce;
  const socialCurrency = socialData?.currency || socialEcom?.currency || 'KES';
  const filteredSocialAccounts = useMemo(
    () => (socialPlatform === 'all' ? socialAccounts : socialAccounts.filter((a) => a.platform === socialPlatform)),
    [socialAccounts, socialPlatform],
  );
  const socialComparisonRows = useMemo(() => {
    const rows = socialData?.comparison ?? [];
    return socialPlatform === 'all' ? rows : rows.filter((r) => r.platform === socialPlatform);
  }, [socialData?.comparison, socialPlatform]);
  const socialTotalLinkClicks = useMemo(() => {
    let sum = 0, hasValue = false;
    for (const r of socialComparisonRows) {
      if (r.link_clicks !== null && r.link_clicks !== undefined) { sum += r.link_clicks; hasValue = true; }
    }
    return hasValue ? sum : null;
  }, [socialComparisonRows]);
  const socialTopContent = useMemo(() => {
    let list = socialData?.top_content ?? [];
    if (contentPlatform !== 'all') list = list.filter((c) => c.platform === contentPlatform);
    return [...list].sort(
      (a, b) => Number((b as Record<string, unknown>)[contentSort] ?? 0) - Number((a as Record<string, unknown>)[contentSort] ?? 0),
    );
  }, [socialData?.top_content, contentPlatform, contentSort]);
  const socialAlerts = socialData?.alerts ?? [];

  /* ---- TikTok Business derived ---- */
  const ttBounds = useMemo(() => {
    if (dateRange === 'Today') {
      const d = new Date(); d.setHours(0, 0, 0, 0);
      const start = d.getTime();
      return { start, end: Date.now(), prevStart: start - 86400000, prevEnd: start };
    }
    if (dateRange === 'Custom' && appliedCustom?.start && appliedCustom?.end) {
      const start = Date.parse(appliedCustom.start);
      const end = Date.parse(appliedCustom.end) + 86399999;
      const span = Math.max(86400000, end - start);
      return { start, end, prevStart: start - span, prevEnd: start };
    }
    const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
    const end = Date.now();
    const start = end - days * 86400000;
    return { start, end, prevStart: start - days * 86400000, prevEnd: start };
  }, [dateRange, appliedCustom]);

  const ttRangeOrders = useMemo(() => ttOrders.filter((o) => {
    const ts = Date.parse(o.createdAt);
    if (Number.isNaN(ts) || ts < ttBounds.start || ts > ttBounds.end) return false;
    return ttSourceFilter === 'all' || o.source === ttSourceFilter;
  }), [ttOrders, ttBounds, ttSourceFilter]);

  const ttPrevOrders = useMemo(() => ttOrders.filter((o) => {
    const ts = Date.parse(o.createdAt);
    if (Number.isNaN(ts)) return false;
    if (ttSourceFilter !== 'all' && o.source !== ttSourceFilter) return false;
    return ts >= ttBounds.prevStart && ts < ttBounds.prevEnd;
  }), [ttOrders, ttBounds, ttSourceFilter]);

  const ttKpis = useMemo(() => {
    const revenue = ttRangeOrders.reduce((a, o) => a + Number(o.total || 0), 0);
    const prevRevenue = ttPrevOrders.reduce((a, o) => a + Number(o.total || 0), 0);
    const ordersCount = ttRangeOrders.length;
    const prevOrdersCount = ttPrevOrders.length;
    const aov = ordersCount ? revenue / ordersCount : 0;
    const prevAov = prevOrdersCount ? prevRevenue / prevOrdersCount : 0;
    const customerCount = ttCustomerStats?.total ?? ttCustomers.length;
    const newCustomers = ttCustomers.filter((c) => {
      const ts = Date.parse(c.createdAt || '');
      return !Number.isNaN(ts) && ts >= ttBounds.start && ts <= ttBounds.end;
    }).length;
    const leads = ttCustomerStats?.new ?? ttInbox.length;
    const convertedLeads = ttInbox.filter((c) => c.status === 'converted').length;
    const returningCustomers = ttCustomerStats?.repeat ?? ttCustomers.filter((c) => (c.totalOrders || 0) >= 2).length;
    const conversionRate = ordersCount && leads ? Math.min((ordersCount / leads) * 100, 100) : 0;
    const grossProfit = Number(ttFinanceSummary?.grossProfit ?? 0) || Math.max(Number(ttFinanceSummary?.netRevenue ?? 0), revenue * 0.35);
    const delta = (cur: number, prev: number) => {
      if (!prev) return { delta: cur ? '+100%' : '0%', positive: cur > 0 };
      const change = ((cur - prev) / prev) * 100;
      return { delta: `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`, positive: change >= 0 };
    };
    return {
      revenue, ordersCount, customerCount, newCustomers, leads, convertedLeads, grossProfit,
      conversionRate, aov, returningCustomers,
      revenueDelta: delta(revenue, prevRevenue), ordersDelta: delta(ordersCount, prevOrdersCount), aovDelta: delta(aov, prevAov),
    };
  }, [ttRangeOrders, ttPrevOrders, ttCustomers, ttCustomerStats, ttInbox, ttFinanceSummary, ttBounds]);

  const ttChartData = useMemo(() => {
    const buckets = new Map<string, { label: string; sortTs: number; revenue: number; orders: number; profit: number; aov: number }>();
    ttRangeOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const key = ttChartInterval === 'monthly'
        ? `${d.getFullYear()}-${d.getMonth()}`
        : ttChartInterval === 'weekly'
          ? `${d.getFullYear()}-${d.getMonth()}-${Math.floor(d.getDate() / 7)}`
          : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = ttChartInterval === 'monthly'
        ? d.toLocaleDateString('en-KE', { month: 'short', year: 'numeric' })
        : d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
      if (!buckets.has(key)) buckets.set(key, { label, sortTs: d.getTime(), revenue: 0, orders: 0, profit: 0, aov: 0 });
      const b = buckets.get(key)!;
      b.revenue += Number(o.total || 0);
      b.orders += 1;
      b.profit += Number(o.total || 0) * 0.35;
    });
    return Array.from(buckets.values()).map((b) => ({ ...b, aov: b.orders ? b.revenue / b.orders : 0 })).sort((a, b) => a.sortTs - b.sortTs);
  }, [ttRangeOrders, ttChartInterval]);

  const ttChannelBreakdown = useMemo(() => {
    const totals = new Map<string, { orders: number; revenue: number }>();
    ttRangeOrders.forEach((o) => {
      const key = o.source || 'other';
      if (!totals.has(key)) totals.set(key, { orders: 0, revenue: 0 });
      const t = totals.get(key)!;
      t.orders += 1; t.revenue += Number(o.total || 0);
    });
    const totalRevenue = Array.from(totals.values()).reduce((a, t) => a + t.revenue, 0) || 1;
    return Array.from(totals.entries())
      .map(([source, t], i) => ({
        name: sourceLabel(source), orders: t.orders, revenue: t.revenue,
        share: Math.round((t.revenue / totalRevenue) * 100), color: CHANNEL_COLORS[i % CHANNEL_COLORS.length],
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [ttRangeOrders]);

  const ttStatusBreakdown = useMemo(() => {
    const counts: Record<string, number> = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    ttRangeOrders.forEach((o) => { if (counts[o.status] !== undefined) counts[o.status] += 1; });
    return ORDER_STATUSES.map((s) => ({ status: s, count: counts[s] }));
  }, [ttRangeOrders]);

  const ttRecentOrders = useMemo(() => [...ttRangeOrders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 8), [ttRangeOrders]);

  const ttTopProducts = useMemo(() => {
    const map = new Map<string, { id: number | string | undefined; name: string; sku: string; image: string; units: number; revenue: number }>();
    ttRangeOrders.forEach((o) => (o.items || []).forEach((it) => {
      const key = String(it.productId || it.sku || it.productName);
      if (!map.has(key)) map.set(key, { id: it.productId, name: it.productName || '—', sku: it.sku || '', image: it.image || '', units: 0, revenue: 0 });
      const p = map.get(key)!;
      p.units += Number(it.quantity || 1);
      p.revenue += Number(it.price || 0) * Number(it.quantity || 1);
    }));
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [ttRangeOrders]);

  const ttLowStock = useMemo(() => [...ttProducts].filter((p) => p.stockQuantity <= (p.lowStockThreshold ?? 5)).sort((a, b) => a.stockQuantity - b.stockQuantity).slice(0, 5), [ttProducts]);

  const ttStockStats = useMemo(() => {
    const totalUnits = ttProducts.reduce((a, pr) => a + pr.stockQuantity, 0);
    const stockValue = ttProducts.reduce((a, pr) => a + pr.stockQuantity * Number(pr.price || 0), 0);
    const lowStockCount = ttProducts.filter((pr) => pr.stockQuantity > 0 && pr.stockQuantity <= (pr.lowStockThreshold ?? 5)).length;
    const outOfStockCount = ttProducts.filter((pr) => pr.stockQuantity === 0).length;
    return { totalUnits, stockValue, lowStockCount, outOfStockCount, totalProducts: ttProducts.length };
  }, [ttProducts]);

  const ttActivityFeed = useMemo(() => {
    const items: Array<{ id: string; icon: React.ReactNode; title: string; detail: string; time: string }> = [];
    ttRangeOrders.slice(0, 15).forEach((o) => items.push({ id: `order-${o.reference}`, icon: <ShoppingBag className="w-3.5 h-3.5" />, title: `Order ${o.reference} created`, detail: `${o.customerName} · ${formatCurrency(o.total)}`, time: o.createdAt }));
    ttCustomers.slice(0, 10).forEach((c) => items.push({ id: `customer-${c.id}`, icon: <UserRound className="w-3.5 h-3.5" />, title: `New customer ${c.name}`, detail: c.phone || c.email || '', time: c.createdAt || new Date().toISOString() }));
    ttInbox.slice(0, 10).forEach((c) => items.push({ id: `inbox-${c.id}`, icon: <Users className="w-3.5 h-3.5" />, title: `New lead from ${c.contactName || c.contactHandle || 'Unknown'}`, detail: c.contactHandle || '', time: c.lastMessageAt || new Date().toISOString() }));
    ttCreators.slice(0, 6).forEach((c) => {
      if (Number(c.commissionOwed || 0) > 0) items.push({ id: `creator-${c.id}`, icon: <Banknote className="w-3.5 h-3.5" />, title: `Commission due to ${c.name}`, detail: formatCurrency(c.commissionOwed), time: new Date().toISOString() });
    });
    return items.filter((i) => i.time).sort((a, b) => Date.parse(b.time) - Date.parse(a.time)).slice(0, 10);
  }, [ttRangeOrders, ttCustomers, ttInbox, ttCreators]);

  const ttAlerts = useMemo(() => {
    const list: Array<{ id: string; icon: React.ReactNode; title: string; href: string }> = [];
    const unverified = ttRangeOrders.filter((o) => o.status === 'Awaiting Payment').length;
    if (unverified > 0) list.push({ id: 'unverified', icon: <AlertCircle className="w-3.5 h-3.5 text-amber-600" />, title: `${unverified} payment${unverified > 1 ? 's' : ''} awaiting verification`, href: '/admin/payments' });
    const toShip = ttRangeOrders.filter((o) => o.status === 'Paid' || o.status === 'Awaiting Shipment').length;
    if (toShip > 0) list.push({ id: 'toship', icon: <Truck className="w-3.5 h-3.5 text-blue-950" />, title: `${toShip} order${toShip > 1 ? 's' : ''} awaiting shipment`, href: '/admin/orders' });
    const oos = ttProducts.filter((p) => p.stockQuantity === 0).length;
    if (oos > 0) list.push({ id: 'oos', icon: <Package className="w-3.5 h-3.5 text-red-600" />, title: `${oos} product${oos > 1 ? 's' : ''} out of stock`, href: '/admin/inventory' });
    if (ttLowStock.length > 0) list.push({ id: 'lowstock', icon: <Package className="w-3.5 h-3.5 text-amber-600" />, title: `${ttLowStock.length} product${ttLowStock.length > 1 ? 's' : ''} running low`, href: '/admin/inventory' });
    const unpaid = ttCreators.filter((c) => Number(c.commissionOwed || 0) > 0).length;
    if (unpaid > 0) list.push({ id: 'commission', icon: <Banknote className="w-3.5 h-3.5 text-slate-600" />, title: `${unpaid} creator commission${unpaid > 1 ? 's' : ''} unpaid`, href: '/admin/tiktok' });
    return list;
  }, [ttRangeOrders, ttProducts, ttLowStock, ttCreators]);

  const ttTopCreators = useMemo(() => [...ttCreators].filter((c) => Number(c.ordersCount || 0) > 0 || Number(c.revenue || 0) > 0).sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0)).slice(0, 5), [ttCreators]);

  const ttFunnelStages = useMemo(() => {
    const views = ttContent.reduce((a, c) => a + Number(c.views || 0), 0);
    const leads = ttInbox.length;
    const conversions = ttRangeOrders.length;
    const top = views || Math.max(leads * 20, conversions * 100, 1);
    return [
      { stage: 'Content views', count: views || null },
      { stage: 'Leads captured', count: leads || null },
      { stage: 'Orders placed', count: conversions || null },
      { stage: 'Completed', count: ttRangeOrders.filter((o) => o.status === 'Delivered').length || null },
    ].map((s, i) => ({
      ...s,
      dropoff: i === 0 ? '—' : top ? `-${(((top - (s.count || 0)) / top) * 100).toFixed(1)}%` : '—',
    }));
  }, [ttContent, ttInbox, ttRangeOrders]);

  /* ---- WhatsApp derived ---- */
  const waConnection = waData?.connection ?? null;
  const waMessaging = waData?.messaging ?? null;
  const waCustomerCommerce = waData?.customerCommerce ?? null;
  const waChart = waData?.chart ?? [];
  const waConversations = waData?.conversations ?? [];
  const waProducts = waData?.products ?? null;
  const waAutomation = waData?.automation ?? null;
  const waAlerts = waData?.alerts ?? [];

  /* ---- Export CSV ---- */
  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const downloadCsv = (rows: string[], filename: string) => {
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
    };

    if (activeTab === 'pos') {
      if (!posData) return showToast('No POS data to export');
      const rows = ['Section,Name,Metric,Extra'];
      const pk = posData.kpis;
      rows.push([esc('POS KPI'), esc('POS Sales'), esc(formatCurrency(pk.todayRevenue.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('Transactions'), esc(formatNumber(pk.completedTransactions.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('Products Sold'), esc(formatNumber(pk.productsSold.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('Cash Payments'), esc(formatCurrency(pk.cashPayments.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('M-Pesa Payments'), esc(formatCurrency(pk.mpesaPayments.value)), ''].join(','));
      for (const tx of posData.recentTransactions ?? []) rows.push([esc('POS Transaction'), esc(tx.receiptNumber), esc(formatCurrency(tx.total)), esc(`${tx.paymentMethod} · ${tx.cashierName}`)].join(','));
      for (const p of posData.bestSellers ?? []) rows.push([esc('POS Best Seller'), esc(p.name), esc(formatCurrency(p.revenue)), esc(`${p.quantitySold} sold`)].join(','));
      downloadCsv(rows, `pos-overview-${UI_TO_API_RANGE[dateRange]}.csv`);
      return showToast('Exported POS overview CSV');
    }
    if (activeTab === 'social') {
      if (!socialData) return showToast('No social data to export');
      const rows = ['Section,Name,Metric,Extra'];
      const sk = socialData.kpis;
      rows.push([esc('Social KPI'), esc('Followers'), esc(sk.total_followers ?? '—'), ''].join(','));
      rows.push([esc('Social KPI'), esc('Reach'), esc(sk.reach ?? '—'), ''].join(','));
      rows.push([esc('Social KPI'), esc('Engagement'), esc(sk.engagement ?? '—'), ''].join(','));
      for (const r of socialComparisonRows) rows.push([esc('Platform'), esc(PLATFORM_META[r.platform].label), esc(formatCurrency(r.attributed_revenue, socialCurrency)), esc(`${r.followers ?? 0} followers`)].join(','));
      downloadCsv(rows, `social-overview-${UI_TO_API_RANGE[dateRange]}-${socialPlatform}.csv`);
      return showToast('Exported Social overview CSV');
    }
    if (activeTab === 'tiktok') {
      const rows = ['Section,Name,Metric,Extra'];
      rows.push([esc('TikTok KPI'), esc('Revenue'), esc(ttKpis.revenue), ''].join(','));
      rows.push([esc('TikTok KPI'), esc('Orders'), esc(ttKpis.ordersCount), ''].join(','));
      rows.push([esc('TikTok KPI'), esc('Customers'), esc(ttKpis.customerCount), esc(`${ttKpis.newCustomers} new`)].join(','));
      rows.push([esc('TikTok KPI'), esc('Leads'), esc(ttKpis.leads), esc(`${ttKpis.convertedLeads} converted`)].join(','));
      for (const o of ttRecentOrders) rows.push([esc('Order'), esc(o.reference), esc(o.total), esc(`${o.customerName} · ${o.status}`)].join(','));
      downloadCsv(rows, `tiktok-overview-${UI_TO_API_RANGE[dateRange]}.csv`);
      return showToast('Exported TikTok Business CSV');
    }
    if (activeTab === 'whatsapp') {
      if (!waData) return showToast('No WhatsApp data to export');
      const rows = ['Section,Name,Metric,Extra'];
      rows.push([esc('Connection'), esc(waConnection?.displayName ?? 'WhatsApp'), esc(waConnection?.state ?? '—'), esc(waConnection?.phoneNumber ?? '')].join(','));
      if (waMessaging) {
        rows.push([esc('Messaging'), esc('Sent'), esc(waMessaging.sent.value ?? '—'), ''].join(','));
        rows.push([esc('Messaging'), esc('Delivered'), esc(waMessaging.delivered.value ?? '—'), ''].join(','));
        rows.push([esc('Messaging'), esc('Read'), esc(waMessaging.read.value ?? '—'), ''].join(','));
      }
      if (waCustomerCommerce) rows.push([esc('Commerce'), esc('Attributed Revenue'), esc(formatCurrency(waCustomerCommerce.attributedRevenue.value)), ''].join(','));
      downloadCsv(rows, `whatsapp-overview-${waPeriod}.csv`);
      return showToast('Exported WhatsApp overview CSV');
    }
    if (!data) return showToast('No dashboard data to export');
    const rows = ['Section,Name,Metric,Extra'];
    for (const k of data.kpis ?? []) rows.push([esc('KPI'), esc(k.title), esc(`${k.prefix ?? ''}${k.value}${k.suffix ?? ''}`), esc(`${k.change}%`)].join(','));
    for (const m of data.module_summaries ?? []) rows.push([esc('Module'), esc(m.title), esc(m.metric), esc(m.subtext)].join(','));
    for (const p of data.top_products ?? []) rows.push([esc('Top Product'), esc(p.name), esc(`KES ${p.revenue}`), esc(`${p.sold} sold`)].join(','));
    for (const o of data.recent_orders ?? []) rows.push([esc('Recent Order'), esc(o.orderNumber), esc(`KES ${o.amount}`), esc(`${o.customer} · ${o.status}`)].join(','));
    downloadCsv(rows, `overview-${UI_TO_API_RANGE[dateRange]}.csv`);
    showToast('Exported overview CSV');
  };

  /* ---- Restock ---- */
  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProduct) return;
    if (!restockQty || restockQty < 1) return setRestockError('Enter a quantity of at least 1.');
    setIsRestocking(true);
    setRestockError(null);
    try {
      await adminApi.inventory.adjust({ productId: restockProduct.id, type: 'Add', quantity: restockQty, reason: 'Restock from dashboard' });
      showToast(`Added ${restockQty} unit${restockQty === 1 ? '' : 's'} to ${restockProduct.name}`);
      setRestockProduct(null);
      setRestockQty(10);
      try { await adminApi.overview.refreshCache({ range: UI_TO_API_RANGE[dateRange] }); } catch { }
      await loadStoreData();
    } catch (err) {
      setRestockError(err instanceof Error ? err.message : 'Restock failed.');
      showToast('Restock failed');
    } finally {
      setIsRestocking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-3">
      {toast && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-2 py-2 rounded-sm shadow-lg flex items-center gap-2 text-[13px]">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* STICKY HEADER */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-2 py-1.5 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[15px] font-semibold text-slate-900">Overview</h1>
            <div className="inline-flex flex-wrap items-center rounded border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
              {([
                { id: 'store', label: 'Store Overview', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
                { id: 'pos', label: 'POS Overview', icon: <Store className="w-3.5 h-3.5" /> },
                { id: 'social', label: 'Social Media', icon: <Share2 className="w-3.5 h-3.5" /> },
                { id: 'tiktok', label: 'TikTok Business', icon: <FaTiktok className="w-3 h-3" /> },
                { id: 'whatsapp', label: 'WhatsApp', icon: <FaWhatsapp className="w-3.5 h-3.5" /> },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] font-medium transition ${activeTab === t.id ? 'bg-white text-blue-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-between xl:justify-end">
            <button onClick={handleRefresh} disabled={anyLoading} className="bg-white border border-slate-200 rounded p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50" title="Refresh">
              <RefreshCw className={`w-3.5 h-3.5 ${anyLoading ? 'animate-spin' : ''}`} />
            </button>

            <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
              {(['Today', '7d', '30d', '90d', 'Custom'] as UiDateRange[]).map((range) => (
                <button
                  key={range}
                  onClick={() => setDateRange(range)}
                  className={`px-2.5 py-1 rounded text-[13px] font-medium transition ${dateRange === range ? 'bg-white text-blue-950 shadow' : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {range}
                </button>
              ))}
            </div>

            {dateRange === 'Custom' && (
              <div className="flex items-center gap-1">
                <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700" />
                <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700" />
                <button
                  onClick={() => {
                    if (!customStart || !customEnd) return showToast('Select both start and end dates');
                    setAppliedCustom({ start: customStart, end: customEnd });
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-medium px-2 py-1 rounded transition"
                >
                  Apply
                </button>
              </div>
            )}

            <button onClick={handleExportCsv} className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[13px] font-medium px-2.5 py-1.5 rounded transition">
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>

            <Link href="/admin/pos/sales" className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium px-3 py-1.5 rounded transition">
              <FiPlus className="h-3.5 w-3.5" />
              <span>New Sale</span>
            </Link>
          </div>
        </div>
      </header>
      {runtimeSettings && runtimeSettings.store_status !== 'open' && (
        <div className="max-w-[1700px] mx-auto px-2 pt-2">
          <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="text-amber-900 font-medium">
              Storefront is currently <span className="uppercase">{runtimeSettings.store_status}</span>
              {runtimeSettings.store_paused_message ? ` — ${runtimeSettings.store_paused_message}` : ''}
            </span>
            <Link
              href="/admin/settings?tab=store"
              className="text-amber-950 font-semibold underline shrink-0"
            >
              Manage store status
            </Link>
          </div>
        </div>
      )}

      {/* TAB 1: STORE OVERVIEW */}
      {activeTab === 'store' && (
        <main className="max-w-[1700px] mx-auto px-0.5 py-1.5 space-y-1.5">
          {error && !isLoading && (
            <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1"><p className="font-medium text-red-700">Couldn&apos;t load the dashboard</p><p className="text-red-600 mt-0.5">{error}</p></div>
              <button onClick={handleRefresh} className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-2 py-1 rounded text-[13px]">Retry</button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
            {kpis.map((kpi) => <StoreKpiCard key={kpi.id} kpi={kpi} isLoading={isLoading} />)}
            {!isLoading && kpis.length === 0 && <p className="col-span-full text-[13px] text-slate-400 italic text-center py-2">No KPI data available.</p>}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
              <h2 className="text-[13px] font-semibold text-slate-900 mb-1.5">Revenue</h2>
              {isLoading ? <div className="h-56 bg-slate-100 rounded animate-pulse" /> : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChart} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} tickFormatter={(val) => `${val / 1000}k`} />
                      <Tooltip cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }} formatter={(value: unknown) => [formatCurrency(Number(value)), 'Revenue']} contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="revenue" fill={BLUE} radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <h2 className="text-[13px] font-semibold text-slate-900 mb-1.5">Order Status</h2>
              {isLoading ? <div className="h-56 bg-slate-100 rounded animate-pulse" /> : orderStatus.length === 0 ? (
                <p className="text-[13px] text-slate-400 italic py-6 text-center">No orders in this range.</p>
              ) : (
                <>
                  <div className="h-40 w-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={orderStatus} cx="50%" cy="50%" innerRadius={42} outerRadius={64} paddingAngle={3} dataKey="value">
                          {orderStatus.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                        </Pie>
                        <Tooltip formatter={(value: unknown) => [`${value} orders`, 'Count']} contentStyle={TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[15px] font-bold text-slate-900">{totalOrdersForPie.toLocaleString()}</span>
                      <span className="text-[12px] text-slate-500">Orders</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-slate-100">
                    {orderStatus.map((item) => (
                      <div key={item.name} className="flex items-center gap-1.5 text-[12px]">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="text-slate-600 truncate">{item.name}</span>
                        <span className="font-semibold text-slate-900 ml-auto">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[13px] font-semibold text-slate-900">Recent Orders</h2>
                <Link href="/admin/orders" className="text-[13px] font-medium text-blue-950 hover:underline">View all</Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentOrders.length === 0 ? <p className="text-[13px] text-slate-400 italic py-4 text-center">No recent orders.</p> : recentOrders.map((ord) => (
                  <div key={ord.id} className="py-1.5 flex items-center justify-between text-[13px]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{ord.orderNumber}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 truncate">{ord.customer}</span>
                      </div>
                      <p className="text-[12px] text-slate-400 mt-0.5">{ord.time}</p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="font-semibold text-slate-900">{formatCurrency(ord.amount)}</p>
                      <span className={`inline-block px-2 py-0.5 rounded text-[12px] font-medium border ${STATUS_STYLES[ord.status] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>{ord.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-red-600" /><h2 className="text-[13px] font-semibold text-slate-900">Low Stock</h2></div>
                <span className="text-[12px] font-medium bg-red-50 text-red-600 px-2 py-0.5 rounded border border-red-100">{lowStock.length}</span>
              </div>
              <div className="divide-y divide-slate-100">
                {lowStock.length === 0 ? <p className="text-[13px] text-slate-400 italic py-4 text-center">All stocked up.</p> : lowStock.map((item) => (
                  <div key={item.id} className="py-1.5 flex items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <ThumbImage src={resolveImageUrl(item.image)} alt={item.name} className="w-7 h-7 rounded border border-slate-200 shrink-0" iconClassName="w-3.5 h-3.5" />
                      <div className="min-w-0"><p className="font-medium text-slate-900 line-clamp-1">{item.name}</p><p className="text-[12px] text-red-600 font-medium">{item.stock} left</p></div>
                    </div>
                    <button onClick={() => { setRestockError(null); setRestockQty(10); setRestockProduct(item); }} className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-2 py-1 rounded text-[12px] transition shrink-0">Restock</button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[13px] font-semibold text-slate-900">Top Products</h2>
                <Link href="/admin/products" className="text-[13px] font-medium text-blue-950 hover:underline">View all</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead><tr className="border-b border-slate-100 text-slate-500"><th className="py-1.5 px-2 font-medium">Product</th><th className="py-1.5 px-2 font-medium text-right">Sold</th><th className="py-1.5 px-2 font-medium text-right">Revenue</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {topProducts.length === 0 ? <tr><td colSpan={3} className="py-4 text-center text-slate-400 text-[13px]">No product sales yet.</td></tr> : topProducts.map((p) => (
                      <tr key={p.id} onClick={() => setSelectedProduct(p)} className="hover:bg-slate-50 cursor-pointer transition-colors">
                        <td className="py-1.5 px-2 flex items-center gap-2">
                          <ThumbImage src={resolveImageUrl(p.image)} alt={p.name} className="w-7 h-7 rounded border border-slate-200 shrink-0" iconClassName="w-3.5 h-3.5" />
                          <span className="font-medium text-slate-900 line-clamp-1">{p.name}</span>
                        </td>
                        <td className="py-1.5 px-2 text-right text-slate-700">{p.sold}</td>
                        <td className="py-1.5 px-2 text-right font-semibold text-slate-900">{formatCurrency(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-blue-950" /><h2 className="text-[13px] font-semibold text-slate-900">New Customers</h2></div>
                <Link href="/admin/customers" className="text-[13px] font-medium text-blue-950 hover:underline">View all</Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentCustomers.length === 0 ? <p className="text-[13px] text-slate-400 italic py-4 text-center">No customers yet.</p> : recentCustomers.map((c) => (
                  <div key={c.id} className="py-1.5 flex items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-7 w-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">{c.avatar}</div>
                      <div className="min-w-0"><p className="font-medium text-slate-900 truncate">{c.name}</p><p className="text-[12px] text-slate-400 truncate">{c.email}</p></div>
                    </div>
                    <div className="text-right shrink-0"><p className="font-semibold text-slate-900">{formatCurrency(c.spent)}</p><p className="text-[12px] text-slate-400">{c.orders} orders</p></div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {(topCategories.length > 0 || paymentMethods.length > 0 || recentTransactions.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-center justify-between mb-1.5"><h2 className="text-[13px] font-semibold text-slate-900">Top Categories</h2><Link href="/admin/categories" className="text-[13px] font-medium text-blue-950 hover:underline">View all</Link></div>
                <div className="space-y-1.5">
                  {topCategories.length === 0 ? <p className="text-[13px] text-slate-400 italic py-4 text-center">No category sales yet.</p> : topCategories.map((cat) => (
                    <div key={cat.name} className="flex items-center justify-between gap-2 py-1 text-[13px] border-b border-slate-50 last:border-0">
                      <div className="flex items-center gap-2 min-w-0"><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} /><span className="font-medium text-slate-800 truncate">{cat.name}</span><span className="text-[12px] text-slate-400 shrink-0">{cat.products} items</span></div>
                      <span className="font-semibold text-slate-900 shrink-0">{formatCurrency(cat.revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-center justify-between mb-1.5"><h2 className="text-[13px] font-semibold text-slate-900">Payment Methods</h2><Link href="/admin/payments" className="text-[13px] font-medium text-blue-950 hover:underline">View all</Link></div>
                <div className="space-y-2">
                  {paymentMethods.length === 0 ? <p className="text-[13px] text-slate-400 italic py-4 text-center">No settled payments in range.</p> : paymentMethods.map((pm) => (
                    <div key={pm.name} className="space-y-1 text-[13px]">
                      <div className="flex items-center justify-between gap-2"><span className="font-medium text-slate-800 truncate">{pm.name}</span><span className="font-semibold text-slate-900 shrink-0">{formatCurrency(pm.amount)} ({pm.percentage}%)</span></div>
                      <div className="w-full bg-slate-100 h-1.5 rounded overflow-hidden"><div className="h-full rounded" style={{ width: `${pm.percentage}%`, backgroundColor: pm.color }} /></div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-center justify-between mb-1.5"><h2 className="text-[13px] font-semibold text-slate-900">Recent Transactions</h2><Link href="/admin/transactions" className="text-[13px] font-medium text-blue-950 hover:underline">View all</Link></div>
                <div className="divide-y divide-slate-100">
                  {recentTransactions.length === 0 ? <p className="text-[13px] text-slate-400 italic py-4 text-center">No transactions yet.</p> : recentTransactions.map((tx) => (
                    <div key={tx.id} className="py-1.5 flex items-center justify-between text-[13px]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5"><span className="font-mono font-medium text-slate-900">{tx.ref}</span><span className="text-slate-400">·</span><span className="text-slate-600 truncate">{tx.method}</span></div>
                        <p className="text-[12px] text-slate-400 truncate">{tx.customer} · {tx.time}</p>
                      </div>
                      <div className="text-right shrink-0 ml-2"><p className="font-semibold text-slate-900">{formatCurrency(tx.amount)}</p><span className="text-[12px] text-slate-500">{tx.status}</span></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {moduleSummaries.length > 0 && (
            <div className="bg-white border border-slate-200 rounded p-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-slate-900">Admin Apps Summary</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => switchTab('pos')} className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1"><Store className="w-3.5 h-3.5" />POS Overview</button>
                  <button type="button" onClick={() => switchTab('social')} className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1"><Share2 className="w-3.5 h-3.5" />Social Media</button>
                  <button type="button" onClick={() => switchTab('tiktok')} className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1"><FaTiktok className="w-3 h-3" />TikTok Business</button>
                  <button type="button" onClick={() => switchTab('whatsapp')} className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1"><FaWhatsapp className="w-3.5 h-3.5" />WhatsApp</button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                {moduleSummaries.map((mod) => {
                  const MIcon = KPI_ICON_MAP[mod.icon] ?? Package;
                  return (
                    <Link key={mod.id} href={mod.href} className="bg-slate-50/60 hover:bg-slate-50 border border-slate-200 rounded p-2 flex flex-col justify-between transition group">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0"><MIcon className="h-3.5 w-3.5 text-blue-950 shrink-0" /><span className="text-[12px] font-medium text-slate-600 truncate">{mod.title}</span></div>
                        {mod.attention > 0 ? <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">{mod.attention}</span> : <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-950 shrink-0" />}
                      </div>
                      <div className="mt-1"><p className="text-[14px] font-bold text-slate-900 truncate">{mod.metric}</p><p className="text-[12px] text-slate-500 truncate">{mod.subtext}</p></div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      )}

      {/* TAB 2: POS OVERVIEW */}
      {activeTab === 'pos' && (
        <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
          <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700"><FiMonitor className="w-3.5 h-3.5 text-blue-950" />{posShift?.terminal ?? 'POS Terminal'}</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700"><span className={`w-2 h-2 rounded-full ${posShift?.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />{posShift?.active ? 'Active shift' : 'No active shift'}</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700"><FiUser className="w-3.5 h-3.5 text-blue-950" />{posShift?.cashierName ?? 'Walk-in'}</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700"><FiClock className="w-3.5 h-3.5 text-blue-950" />{posShift?.startedAt ? `Since ${formatRelative(posShift.startedAt)}` : '—'}</span>
            <span className="flex-1" />
            <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500"><FiCalendar className="w-3.5 h-3.5 text-slate-400" />{todayLabel()}</span>
          </div>

          {posError && (
            <div className="bg-red-50 border border-red-200 rounded p-2 text-[13px] text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /><span className="flex-1">{posError}</span>
              <button type="button" onClick={() => void loadPosData()} className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-3 py-1 rounded text-[12px]">Retry</button>
            </div>
          )}

          {posLoading && !posData ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[92px] bg-white border border-slate-200 rounded animate-pulse" />)}</div>
          ) : posKpis ? (
            <>
              <SectionHeader icon={FiDollarSign} title="Key metrics" description="Physical shop performance at a glance." />
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                <MetricKpiCard label="POS Sales" icon={FiDollarSign} metric={posKpis.todayRevenue} format="currency" hint="Completed sales" />
                <MetricKpiCard label="Transactions" icon={FiShoppingCart} metric={posKpis.completedTransactions} hint="Completed" />
                <MetricKpiCard label="Products Sold" icon={FiPackage} metric={posKpis.productsSold} hint="Units" />
                <MetricKpiCard label="Avg Transaction" icon={FiTrendingUp} metric={posKpis.averageTransactionValue} format="currency" />
                <MetricKpiCard label="Cash Payments" icon={FiCreditCard} metric={posKpis.cashPayments} format="currency" hint={cashShare != null ? `${cashShare.toFixed(0)}% of total` : undefined} />
                <MetricKpiCard label="M-Pesa Payments" icon={FiPhone} metric={posKpis.mpesaPayments} format="currency" hint={mpesaShare != null ? `${mpesaShare.toFixed(0)}% of total` : undefined} />
                <MetricKpiCard label="Pending" icon={FiClock} metric={posKpis.pendingPayments} format="currency" hint="Awaiting confirmation" />
                <MetricKpiCard label="Refunds & Returns" icon={FiRotateCcw} metric={posKpis.refunds} format="currency" />
              </div>

              <SectionHeader icon={FiBarChart2} title="Sales performance" description={`Revenue, transaction volume and payment mix · ${periodLabel}`} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="flex items-center justify-between mb-2"><h3 className="text-[13px] font-semibold text-slate-800">Revenue &amp; transactions</h3><span className="text-[12px] text-slate-500">{periodLabel}</span></div>
                  <PosSalesChart series={posSeries} loading={posLoading} />
                </div>
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="flex items-center justify-between mb-2"><h3 className="text-[13px] font-semibold text-slate-800">Cash vs M-Pesa</h3><span className="text-[12px] text-slate-500">Total {formatCurrency(totalPosPayments)}</span></div>
                  <PosPaymentChart series={posSeries} loading={posLoading} />
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0"><p className="text-[11px] text-slate-500 truncate">Cash</p><p className="text-[13px] font-semibold text-slate-900 truncate">{formatCurrency(totalCash)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0"><p className="text-[11px] text-slate-500 truncate">M-Pesa</p><p className="text-[13px] font-semibold text-slate-900 truncate">{formatCurrency(totalMpesa)}</p></div>
                  </div>
                </div>
              </div>

              <SectionHeader
                icon={FiActivity}
                title="Recent POS transactions"
                description="Latest POS activity from the physical shop."
                action={<Link href="/admin/transactions?tab=pos" className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium">View all<FiArrowRight className="w-3.5 h-3.5" /></Link>}
              />
              <div className="bg-white border border-slate-200 rounded overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px] min-w-[900px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="py-2 px-2 font-medium">Receipt</th><th className="py-2 px-2 font-medium">Date &amp; time</th>
                        <th className="py-2 px-2 font-medium">Customer</th><th className="py-2 px-2 font-medium text-right">Items</th>
                        <th className="py-2 px-2 font-medium text-right">Total</th><th className="py-2 px-2 font-medium">Payment</th>
                        <th className="py-2 px-2 font-medium">Cashier</th><th className="py-2 px-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {posRecentTransactions.length === 0 ? (
                        <tr><td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">No POS transactions yet for this period.</td></tr>
                      ) : posRecentTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50">
                          <td className="py-2 px-2 font-mono font-medium text-blue-950">{tx.receiptNumber}</td>
                          <td className="py-2 px-2 text-slate-600">{formatDateTime(tx.createdAt)}</td>
                          <td className="py-2 px-2 text-slate-800">{tx.customerName || 'Walk-in Customer'}</td>
                          <td className="py-2 px-2 text-right font-mono text-slate-700">{tx.itemsCount}</td>
                          <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{formatCurrency(tx.total)}</td>
                          <td className="py-2 px-2">
                            <div className="flex flex-col gap-1">
                              <span className="text-[12px] text-slate-600">{tx.paymentMethod}</span>
                              <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border w-fit ${POS_STATUS_STYLES[tx.paymentStatus]}`}>
                                {tx.paymentStatus === 'completed' && <FiCheckCircle className="w-3 h-3" />}
                                {tx.paymentStatus === 'pending' && <FiClock className="w-3 h-3" />}
                                {tx.paymentStatus === 'failed' && <FiXCircle className="w-3 h-3" />}
                                {POS_STATUS_LABELS[tx.paymentStatus]}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-slate-600">{tx.cashierName}</td>
                          <td className="py-2 px-2 text-right">
                            <Link href={`/admin/transactions?tab=pos&receipt=${encodeURIComponent(tx.receiptNumber)}`} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700">
                              <FiEye className="w-3 h-3" />View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <div className="bg-white border border-slate-200 rounded">
                  <div className="px-2 py-2 border-b border-slate-100"><SectionHeader icon={FiShoppingBag} title="Best-selling products" description="Top performing items on the shop floor." /></div>
                  <div className="p-2">
                    {posBestSellers.length === 0 ? <p className="text-[13px] text-slate-500 text-center py-6">No product sales in this period.</p> : (
                      <ul className="space-y-2">
                        {posBestSellers.map((p) => (
                          <li key={p.id} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                            <ThumbImage src={resolveImageUrl(p.image)} alt={p.name} className="w-9 h-9 rounded border border-slate-200 bg-white shrink-0" iconClassName="w-4 h-4" />
                            <div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-slate-900 truncate">{p.name}</p><p className="text-[11px] text-slate-500 font-mono truncate">{p.sku}</p></div>
                            <div className="text-right shrink-0"><p className="text-[12px] font-semibold text-slate-900">{formatNumber(p.quantitySold)} sold</p><p className="text-[11px] text-slate-500">{formatCurrency(p.revenue)}</p></div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded">
                  <div className="px-2 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
                    <SectionHeader icon={FiUsers} title="Cashier activity" description="Shift status and cashier performance." />
                    <Link href="/admin/settings?tab=pos" className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium shrink-0">Manage<FiArrowRight className="w-3.5 h-3.5" /></Link>
                  </div>
                  <div className="p-2">
                    {posCashiers.length === 0 ? <p className="text-[13px] text-slate-500 text-center py-6">No cashier activity available.</p> : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{posCashiers.map((c) => <CashierCard key={c.id} cashier={c} />)}</div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded p-2 text-center text-[13px] text-slate-500">No POS data available for this period.</div>
          )}
        </main>
      )}

      {/* TAB 3: SOCIAL MEDIA OVERVIEW */}
      {activeTab === 'social' && (
        <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
          <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700"><Share2 className="w-3.5 h-3.5 text-blue-950" />Social Media Overview</span>
              <span className="text-slate-300">|</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />Last sync: <strong className="font-medium text-slate-800">{formatRelative(socialData?.last_synced_at, 'Never')}</strong>
                <span className="text-slate-400">· UI updated {formatRelative(new Date(socialLastUpdated).toISOString())}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500">Platform:</span>
              <select value={socialPlatform} onChange={(e) => setSocialPlatform(e.target.value as PlatformFilter)} className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-950/20" aria-label="Platform filter">
                <option value="all">All platforms</option><option value="youtube">YouTube</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option><option value="tiktok">TikTok</option>
              </select>
            </div>
          </div>

          {socialError && (
            <div className="bg-red-50 border border-red-200 rounded p-2 text-[13px] text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /><span className="flex-1">{socialError}</span>
              <button type="button" onClick={() => void loadSocialData()} className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-2.5 py-1 rounded text-[12px]">Retry</button>
            </div>
          )}

          <AdminSectionCard title="Account status" subtitle="Connection is confirmed by the integration, not by stored usernames." loading={socialLoading && !socialData} empty={!socialLoading && filteredSocialAccounts.length === 0 ? 'No platforms to display for this filter.' : undefined}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {filteredSocialAccounts.map((a) => {
                const meta = PLATFORM_META[a.platform]; const Icon = meta.icon; const sm = socialStatusMeta(a.status);
                return (
                  <Link key={a.platform} href={`/admin/social/accounts?platform=${a.platform}`} className="border border-slate-200 rounded p-2 hover:bg-slate-50 hover:border-slate-300 transition">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded ${meta.brand}`}><Icon className="w-3.5 h-3.5" /></span>
                      <div className="min-w-0 flex-1"><div className="text-[13px] font-semibold text-slate-900 truncate">{meta.label}</div><div className="text-[12px] text-slate-500 truncate">{a.account_name || a.username || '—'}</div></div>
                      <span className={`inline-block w-1.5 h-1.5 rounded-full ${sm.dot}`} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[12px]">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded border font-medium ${sm.chip}`}>{sm.label}</span>
                      <span className="text-slate-600 font-medium">{a.followers != null ? `${formatCompact(a.followers)} followers` : '—'}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400 truncate">Synced {formatRelative(a.last_synced_at, 'Never')}{sm.warn && a.error ? ` · ${a.error}` : ''}</div>
                  </Link>
                );
              })}
            </div>
          </AdminSectionCard>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
            {socialLoading && !socialKpis ? Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-[78px] bg-white border border-slate-200 rounded animate-pulse" />) : socialKpis ? (
              <>
                <SocialKpiCard label="Followers" value={formatCompact(socialKpis.total_followers)} delta={socialDeltas.total_followers} icon={Users} />
                <SocialKpiCard label="Follower growth" value={formatCompact(socialKpis.follower_growth)} delta={socialDeltas.follower_growth} icon={TrendingUp} />
                <SocialKpiCard label="Reach" value={formatCompact(socialKpis.reach)} delta={socialDeltas.reach} icon={Eye} hint="Unique accounts" />
                <SocialKpiCard label="Impressions" value={formatCompact(socialKpis.impressions)} delta={socialDeltas.impressions} icon={Eye} hint="Displays" />
                <SocialKpiCard label="Video views" value={formatCompact(socialKpis.views)} delta={socialDeltas.views} icon={BarChart3} />
                <SocialKpiCard label="Engagement" value={formatCompact(socialKpis.engagement)} delta={socialDeltas.engagement} icon={MessageSquare} />
                <SocialKpiCard label="Published posts" value={formatCompact(socialKpis.published_posts)} delta={socialDeltas.published_posts} icon={CheckCircle2} />
                <SocialKpiCard label="Scheduled" value={formatCompact(socialKpis.scheduled_posts)} delta={socialDeltas.scheduled_posts} icon={CalendarDays} />
                <SocialKpiCard label="Unanswered" value={formatCompact(socialKpis.unanswered)} delta={socialDeltas.unanswered} icon={Inbox} hint="Needs reply" />
                <SocialKpiCard label="Link clicks" value={formatCompact(socialTotalLinkClicks)} delta={null} icon={MousePointerClick} hint="Per platform table" />
              </>
            ) : null}
          </div>

          <AdminSectionCard title="Social-attributed commerce" subtitle="Orders and revenue attributed to social referrals." loading={socialLoading && !socialData} empty={!socialEcom ? 'E-commerce attribution is not available for this range.' : undefined}>
            {socialEcom && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <SocialKpiCard label="Website visitors" value={formatCompact(socialEcom.visitors)} icon={Users} />
                  <SocialKpiCard label="Product page views" value={formatCompact(socialEcom.product_views)} icon={Eye} />
                  <SocialKpiCard label="Add to cart" value={formatCompact(socialEcom.add_to_cart)} icon={ShoppingCart} />
                  <SocialKpiCard label="Checkout starts" value={formatCompact(socialEcom.checkouts)} icon={ShoppingBag} />
                  <SocialKpiCard label="Completed orders" value={formatCompact(socialEcom.orders)} icon={CheckCircle2} />
                  <SocialKpiCard label="Attributed revenue" value={formatCurrency(socialEcom.revenue, socialCurrency)} icon={DollarSign} />
                  <SocialKpiCard label="Conversion rate" value={formatPercent(socialEcom.conversion_rate, 2)} icon={TrendingUp} />
                  <SocialKpiCard label="Avg order value" value={formatCurrency(socialEcom.aov, socialCurrency)} icon={DollarSign} />
                </div>
                <div className="text-[12px] text-slate-600 bg-slate-50 border border-slate-200 rounded p-2 space-y-1">
                  <p><span className="font-semibold text-slate-800">Attribution note:</span> Social-referred traffic is identified via UTMs, campaign IDs and referral data. Attributed purchases are de-duplicated across platforms.</p>
                  {socialEcom.total_store_revenue != null && (
                    <p>Total store revenue: <span className="font-semibold text-slate-900">{formatCurrency(socialEcom.total_store_revenue, socialCurrency)}</span>{socialEcom.unattributed_revenue != null && <> · Unattributed: <span className="font-semibold text-slate-900">{formatCurrency(socialEcom.unattributed_revenue, socialCurrency)}</span></>}.</p>
                  )}
                </div>
              </div>
            )}
          </AdminSectionCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <AdminSectionCard title="Audience growth" subtitle="Follower / subscriber change over the selected range." loading={socialLoading && !socialData} empty={!socialData?.series?.followers?.length ? 'No growth history for this range.' : undefined}>
              <div className="space-y-2">
                {(socialData?.series?.followers ?? []).map((s) => {
                  const meta = PLATFORM_META[s.platform]; const Icon = meta.icon;
                  return (
                    <div key={s.platform} className="bg-slate-50 border border-slate-200 rounded p-2">
                      <div className="flex items-center justify-between text-[12px] text-slate-700 mb-1">
                        <span className="inline-flex items-center gap-1.5 font-medium"><Icon className="w-3.5 h-3.5" />{meta.label}</span>
                        <span className="font-semibold text-slate-900">{formatCompact(s.points[s.points.length - 1]?.value ?? null)}</span>
                      </div>
                      <SocialMiniChart points={s.points} color={BLUE} height={54} />
                    </div>
                  );
                })}
              </div>
            </AdminSectionCard>

            <AdminSectionCard title="Reach & views" subtitle="Distinct from impressions. Per-platform series shown separately." loading={socialLoading && !socialData} empty={!socialData?.series?.reach?.length && !socialData?.series?.views?.length ? 'No reach or view data for this range.' : undefined}>
              <div className="space-y-2">
                {(socialData?.series?.reach ?? []).map((s) => (
                  <div key={`r-${s.platform}`} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded p-1.5">
                    <span className="text-[12px] font-medium text-slate-700 w-24 shrink-0 truncate">Reach · {PLATFORM_META[s.platform].label}</span>
                    <div className="flex-1"><SocialMiniChart points={s.points} color="#1d4ed8" height={36} /></div>
                  </div>
                ))}
                {(socialData?.series?.views ?? []).map((s) => (
                  <div key={`v-${s.platform}`} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded p-1.5">
                    <span className="text-[12px] font-medium text-slate-700 w-24 shrink-0 truncate">Views · {PLATFORM_META[s.platform].label}</span>
                    <div className="flex-1"><SocialMiniChart points={s.points} color="#10b981" height={36} /></div>
                  </div>
                ))}
              </div>
            </AdminSectionCard>

            <AdminSectionCard title="Engagement performance" subtitle="Likes, comments, shares, saves, and engagement volume." loading={socialLoading && !socialData} empty={!socialData?.series?.engagement?.length ? 'No engagement data for this range.' : undefined}>
              <div className="space-y-2">
                {(socialData?.series?.engagement ?? []).map((s) => (
                  <div key={s.platform} className="bg-slate-50 border border-slate-200 rounded p-2">
                    <div className="flex items-center justify-between text-[12px] text-slate-700 mb-1"><span className="font-medium">{PLATFORM_META[s.platform].label}</span><span className="font-semibold text-slate-900">{formatCompact(s.points.reduce((a, p) => a + p.value, 0))}</span></div>
                    <SocialMiniChart points={s.points} color="#be123c" height={54} />
                  </div>
                ))}
              </div>
            </AdminSectionCard>

            <AdminSectionCard title="Social commerce funnel" subtitle="Visitors → Product views → Add to cart → Checkout → Orders." loading={socialLoading && !socialData} empty={!socialData?.series?.funnel ? 'No funnel data available.' : undefined}>
              {socialData?.series?.funnel && (
                <ul className="space-y-2">
                  {[
                    { label: 'Visitors', value: socialData.series.funnel.visitors },
                    { label: 'Product views', value: socialData.series.funnel.product_views },
                    { label: 'Add to cart', value: socialData.series.funnel.add_to_cart },
                    { label: 'Checkout', value: socialData.series.funnel.checkouts },
                    { label: 'Orders', value: socialData.series.funnel.orders },
                  ].map((step, i, arr) => {
                    const prev = i === 0 ? null : arr[i - 1].value;
                    const rate = prev && prev > 0 ? (step.value / prev) * 100 : null;
                    return (
                      <li key={step.label}>
                        <div className="flex items-center justify-between text-[12px] text-slate-600 mb-1">
                          <span className="font-medium text-slate-800">{step.label}</span>
                          <span><span className="font-semibold text-slate-900">{formatCompact(step.value)}</span>{rate !== null && <span className="text-slate-400 ml-1">({formatPercent(rate)})</span>}</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded overflow-hidden"><div className="h-full bg-blue-950 rounded" style={{ width: `${Math.min(100, (step.value / Math.max(1, socialData.series!.funnel!.visitors)) * 100)}%` }} /></div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </AdminSectionCard>
          </div>

          <AdminSectionCard title="Revenue performance" subtitle="Social-attributed revenue over time and by platform." loading={socialLoading && !socialData} empty={!socialData?.series?.revenue?.length ? 'No attributed revenue for this range.' : undefined}>
            <div className="space-y-2">
              {(socialData?.series?.revenue ?? []).map((s) => (
                <div key={s.platform} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded p-2">
                  <span className="text-[12px] font-medium text-slate-700 w-24 shrink-0">{PLATFORM_META[s.platform].label}</span>
                  <div className="flex-1"><SocialMiniChart points={s.points} color="#059669" height={36} /></div>
                  <span className="text-[13px] font-semibold text-slate-900 w-24 text-right shrink-0">{formatCurrency(s.points.reduce((a, p) => a + p.value, 0), socialCurrency)}</span>
                </div>
              ))}
            </div>
          </AdminSectionCard>

          <AdminSectionCard title="Platform comparison" subtitle="Unavailable platform metrics are hidden rather than estimated." loading={socialLoading && !socialData} empty={!socialComparisonRows.length ? 'No comparison data for this range.' : undefined}>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="py-2 px-2 font-medium">Platform</th><th className="py-2 px-2 font-medium">Account</th><th className="py-2 px-2 font-medium text-right">Followers</th>
                    <th className="py-2 px-2 font-medium text-right">Growth</th><th className="py-2 px-2 font-medium text-right">Reach</th><th className="py-2 px-2 font-medium text-right">Views</th>
                    <th className="py-2 px-2 font-medium text-right">Engagement</th><th className="py-2 px-2 font-medium text-right">Link clicks</th>
                    <th className="py-2 px-2 font-medium text-right">Visitors</th><th className="py-2 px-2 font-medium text-right">Orders</th><th className="py-2 px-2 font-medium text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {socialComparisonRows.map((r) => {
                    const meta = PLATFORM_META[r.platform]; const Icon = meta.icon;
                    return (
                      <tr key={r.platform} className="hover:bg-slate-50">
                        <td className="py-2 px-2"><span className="inline-flex items-center gap-1.5"><Icon className="w-3.5 h-3.5 text-slate-600" /><span className="text-slate-900 font-medium">{meta.label}</span></span></td>
                        <td className="py-2 px-2 text-slate-600 truncate max-w-[160px]">{r.account_name ?? '—'}</td>
                        <td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.followers)}</td><td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.growth)}</td>
                        <td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.reach)}</td><td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.views)}</td>
                        <td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.engagement)}</td><td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.link_clicks)}</td>
                        <td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.website_visitors)}</td><td className="py-2 px-2 text-right text-slate-700">{formatCompact(r.attributed_orders)}</td>
                        <td className="py-2 px-2 text-right font-semibold text-slate-900">{formatCurrency(r.attributed_revenue, socialCurrency)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AdminSectionCard>

          <AdminSectionCard
            title="Top-performing content"
            subtitle="Sorted by selected metric."
            loading={socialLoading && !socialData}
            empty={!socialTopContent.length ? 'No content for this filter.' : undefined}
            action={
              <div className="flex items-center gap-1.5">
                <select value={contentPlatform} onChange={(e) => setContentPlatform(e.target.value as PlatformFilter)} className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700">
                  <option value="all">All platforms</option><option value="youtube">YouTube</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option><option value="tiktok">TikTok</option>
                </select>
                <select value={contentSort} onChange={(e) => setContentSort(e.target.value as typeof contentSort)} className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700">
                  <option value="views">Sort: Views</option><option value="engagement">Sort: Engagement</option><option value="revenue">Sort: Revenue</option>
                </select>
              </div>
            }
          >
            <ul className="divide-y divide-slate-100">
              {socialTopContent.map((c) => {
                const meta = PLATFORM_META[c.platform]; const Icon = meta.icon;
                return (
                  <li key={c.id} className="py-2 first:pt-0 last:pb-0 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" className="w-full h-full object-cover" /> : <Icon className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-slate-900 truncate">{c.title}</span>
                        <span className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 shrink-0">{meta.label}</span>
                      </div>
                      <div className="text-[12px] text-slate-500 truncate">
                        {c.published_at ? new Date(c.published_at).toLocaleDateString() : '—'} · {formatCompact(c.views)} views · {formatCompact(c.engagement)} engagement · {formatCompact(c.link_clicks)} clicks · {formatCompact(c.attributed_orders)} orders · {formatCurrency(c.attributed_revenue, socialCurrency)}
                      </div>
                    </div>
                    {c.permalink && <a href={c.permalink} target="_blank" rel="noreferrer noopener" className="shrink-0 text-[12px] font-medium text-blue-950 hover:underline">Open</a>}
                  </li>
                );
              })}
            </ul>
          </AdminSectionCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <AdminSectionCard title="Recent activity" subtitle="Published, scheduled, messages and campaign events." loading={socialLoading && !socialData} empty={!socialData?.activity?.length ? 'No recent activity for this range.' : undefined}>
              <ul className="divide-y divide-slate-100">
                {(socialData?.activity ?? []).map((a) => {
                  const inner = (
                    <div className="py-2 first:pt-0 last:pb-0 flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-slate-100 text-slate-600 shrink-0">
                        {a.kind === 'published' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {a.kind === 'scheduled' && <CalendarDays className="w-3.5 h-3.5" />}
                        {a.kind === 'message' && <MessageSquare className="w-3.5 h-3.5" />}
                        {a.kind === 'campaign' && <Megaphone className="w-3.5 h-3.5" />}
                        {a.kind === 'failed' && <FileWarning className="w-3.5 h-3.5 text-red-600" />}
                        {a.kind === 'account' && <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium text-slate-900 truncate">{a.title}</div>
                        <div className="text-[11px] text-slate-500">{a.platform ? `${PLATFORM_META[a.platform].label} · ` : ''}{formatRelative(a.at, 'Never')}</div>
                      </div>
                    </div>
                  );
                  return a.href ? <li key={a.id}><Link href={a.href} className="block hover:bg-slate-50 rounded px-1">{inner}</Link></li> : <li key={a.id}>{inner}</li>;
                })}
              </ul>
            </AdminSectionCard>

            <AdminSectionCard title="Tasks & alerts" subtitle="Actionable issues requiring attention." loading={socialLoading && !socialData} empty={!socialAlerts.length ? 'No alerts. Everything is healthy.' : undefined}>
              <ul className="space-y-2">
                {socialAlerts.map((al) => (
                  <li key={al.id} className={`border rounded p-2 text-[13px] ${al.severity === 'error' ? 'bg-red-50 border-red-200 text-red-700' : al.severity === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-blue-50 border-blue-200 text-blue-950'}`}>
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1"><div className="font-semibold">{al.title}</div>{al.description && <div className="text-[12px] opacity-90 mt-0.5">{al.description}</div>}</div>
                      {al.href && <Link href={al.href} className="inline-flex items-center gap-1 text-[12px] font-medium hover:underline shrink-0">{al.action_label || 'Resolve'}<ChevronRight className="w-3 h-3" /></Link>}
                    </div>
                  </li>
                ))}
              </ul>
            </AdminSectionCard>
          </div>

          <AdminSectionCard title="Quick actions" subtitle="Jump into a Social Media module">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <QuickAction href="/admin/social/content-studio?action=create" icon={<PenSquare className="w-3.5 h-3.5" />} title="Create content" />
              <QuickAction href="/admin/social/publishing-calendar?action=schedule" icon={<CalendarDays className="w-3.5 h-3.5" />} title="Schedule post" />
              <QuickAction href="/admin/social/accounts?action=connect" icon={<UserPlus className="w-3.5 h-3.5" />} title="Connect account" />
              <QuickAction href="/admin/social/inbox-community" icon={<Inbox className="w-3.5 h-3.5" />} title="Open inbox" />
              <QuickAction href="/admin/social/campaigns?action=create" icon={<Megaphone className="w-3.5 h-3.5" />} title="Create campaign" />
              <QuickAction href="/admin/social/analytics" icon={<BarChart3 className="w-3.5 h-3.5" />} title="Full analytics" />
            </div>
          </AdminSectionCard>
        </main>
      )}

      {/* TAB 4: TIKTOK BUSINESS OVERVIEW */}
      {activeTab === 'tiktok' && (
        <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
          <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800"><FaTiktok className="w-3 h-3 text-blue-950" />TikTok Business Overview</span>
              <span className="text-slate-300">|</span>
              <span>Orders, leads, creators, content &amp; direct commerce · {periodLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500">Source:</span>
              <select value={ttSourceFilter} onChange={(e) => setTtSourceFilter(e.target.value)} className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-950/20">
                <option value="all">All sources</option><option value="tiktok_dm">TikTok DM</option><option value="tiktok_comment">TikTok Comment</option>
                <option value="live">TikTok LIVE</option><option value="whatsapp">WhatsApp</option><option value="phone">Phone</option><option value="bio_link">Bio Link</option>
              </select>
            </div>
          </div>

          {ttError && (
            <div className="bg-red-50 border border-red-200 rounded p-2 flex items-start gap-2 text-[13px]">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0"><p className="font-semibold text-red-700">Couldn&apos;t load TikTok Business overview</p><p className="text-red-600 mt-0.5">{ttError}</p></div>
              <button onClick={() => void loadTikTokData()} className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-2.5 py-1 rounded text-[12px] shrink-0">Retry</button>
            </div>
          )}

          {ttLoading && ttOrders.length === 0 ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-20 bg-white border border-slate-200 rounded animate-pulse" />)}</div>
              <div className="h-64 bg-white border border-slate-200 rounded animate-pulse" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <TikTokKpiCard label="Total Revenue" value={formatCurrency(ttKpis.revenue)} delta={ttKpis.revenueDelta.delta} positive={ttKpis.revenueDelta.positive} icon={<Banknote className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="Total Orders" value={formatNumber(ttKpis.ordersCount)} delta={ttKpis.ordersDelta.delta} positive={ttKpis.ordersDelta.positive} icon={<ShoppingBag className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="Total Customers" value={formatNumber(ttKpis.customerCount)} sub={`${ttKpis.newCustomers} new`} icon={<Users className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="New Leads" value={formatNumber(ttKpis.leads)} sub={`${ttKpis.convertedLeads} converted`} icon={<UserRound className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="Gross Profit (est.)" value={formatCurrency(ttKpis.grossProfit)} sub="Net revenue or 35% margin" icon={<TrendingUp className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="Conversion Rate" value={formatPercent(ttKpis.conversionRate)} sub="Orders ÷ leads" icon={<Percent className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="Avg. Order Value" value={formatCurrency(ttKpis.aov)} delta={ttKpis.aovDelta.delta} positive={ttKpis.aovDelta.positive} icon={<Banknote className="w-3.5 h-3.5" />} />
                <TikTokKpiCard label="Returning Customers" value={formatNumber(ttKpis.returningCustomers)} sub={ttAnalyticsSummary?.activeCreators ? `${ttAnalyticsSummary.activeCreators} active creators` : undefined} icon={<Repeat className="w-3.5 h-3.5" />} />
              </div>

              <AdminSectionCard
                title="Sales performance"
                subtitle="Revenue, orders, average order value and profit over time"
                action={
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded border border-slate-200">
                      {(['revenue', 'orders', 'aov', 'profit'] as const).map((m) => (
                        <button key={m} onClick={() => setTtChartMetric(m)} className={`px-2 py-0.5 rounded text-[12px] font-medium capitalize whitespace-nowrap ${ttChartMetric === m ? 'bg-white text-blue-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{m}</button>
                      ))}
                    </div>
                    <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded border border-slate-200">
                      {(['daily', 'weekly', 'monthly'] as const).map((i) => (
                        <button key={i} onClick={() => setTtChartInterval(i)} className={`px-2 py-0.5 rounded text-[12px] font-medium capitalize whitespace-nowrap ${ttChartInterval === i ? 'bg-white text-blue-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{i}</button>
                      ))}
                    </div>
                  </div>
                }
              >
                <div className="h-60 w-full">
                  {ttChartData.length === 0 ? <div className="h-full flex items-center justify-center text-[13px] text-slate-400">No orders in this range.</div> : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ttChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} tickLine={false} />
                        <YAxis stroke={BLUE} fontSize={12} tickLine={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }} />
                        <Bar dataKey={ttChartMetric} fill={BLUE} radius={[2, 2, 0, 0]} barSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </AdminSectionCard>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <AdminSectionCard title="Sales channels" subtitle="Where direct orders originate">
                  {ttChannelBreakdown.length === 0 ? <EmptyBlock icon={<ShoppingBag className="w-5 h-5" />} title="No channels yet" description="Order sources will appear here." /> : (
                    <div className="space-y-2">
                      {ttChannelBreakdown.map((ch) => (
                        <div key={ch.name} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[13px]"><span className="font-medium text-slate-800 truncate">{ch.name}</span><span className="font-mono text-slate-900 font-semibold shrink-0">{formatCurrency(ch.revenue)}</span></div>
                          <div className="w-full bg-slate-100 h-1.5 rounded overflow-hidden"><div className="h-full rounded" style={{ width: `${ch.share}%`, backgroundColor: ch.color }} /></div>
                          <div className="flex items-center justify-between text-[12px] text-slate-500"><span>{ch.orders} orders</span><span>{ch.share}%</span></div>
                        </div>
                      ))}
                    </div>
                  )}
                </AdminSectionCard>

                <AdminSectionCard title="Order status" subtitle="Order counts by status">
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ttStatusBreakdown} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                        <YAxis dataKey="status" type="category" width={115} stroke={BLUE} fontSize={12} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar dataKey="count" fill={BLUE} radius={[0, 2, 2, 0]} barSize={16} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </AdminSectionCard>
              </div>

              <AdminSectionCard title="Conversion funnel" subtitle="Journey from content to completed order">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ttFunnelStages.map((s, idx) => (
                    <div key={s.stage} className="bg-slate-50 border border-slate-200 rounded p-2">
                      <div className="text-[12px] text-slate-400">Step {idx + 1}</div>
                      <div className="font-medium text-slate-900 text-[13px] truncate mt-0.5">{s.stage}</div>
                      <div className="text-[15px] font-bold text-blue-950 mt-1 tabular-nums">{s.count === null ? '—' : formatNumber(s.count)}</div>
                      <div className="text-[12px] text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded inline-block mt-1">{s.dropoff}</div>
                    </div>
                  ))}
                </div>
              </AdminSectionCard>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <AdminSectionCard title="Recent orders" subtitle="Latest direct orders in range" action={<Link href="/admin/orders" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5">View all <ChevronRight className="w-3 h-3" /></Link>}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[520px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[12px]">
                          <th className="py-1.5 px-2 font-medium">Order</th><th className="py-1.5 px-2 font-medium">Customer</th>
                          <th className="py-1.5 px-2 font-medium text-right">Total</th><th className="py-1.5 px-2 font-medium">Status</th><th className="py-1.5 px-2 font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ttRecentOrders.length === 0 ? <tr><td colSpan={5} className="py-6 text-center text-slate-400 text-[13px]">No orders in range.</td></tr> : ttRecentOrders.map((o) => (
                          <tr key={o.reference} className="hover:bg-slate-50">
                            <td className="py-1.5 px-2 font-mono font-medium text-slate-900">{o.reference}</td>
                            <td className="py-1.5 px-2 text-slate-700 truncate max-w-[160px]">{o.customerName}</td>
                            <td className="py-1.5 px-2 text-right font-mono font-semibold text-slate-900">{formatCurrency(o.total)}</td>
                            <td className="py-1.5 px-2">
                              <span className={`inline-block px-1.5 py-0.5 rounded border text-[12px] font-medium whitespace-nowrap ${o.status === 'Delivered' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : o.status === 'Cancelled' || o.status === 'Returned' ? 'bg-red-50 text-red-600 border-red-100' : o.status === 'Paid' || o.status === 'Shipped' ? 'bg-blue-50 text-blue-950 border-blue-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>{o.status}</span>
                            </td>
                            <td className="py-1.5 px-2 text-slate-500 whitespace-nowrap">{formatDate(o.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AdminSectionCard>

                <AdminSectionCard title="Top products" subtitle="Highest revenue in range" action={<Link href="/admin/tiktok/OrdersProductsFulfillment" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5">Catalogue <ChevronRight className="w-3 h-3" /></Link>}>
                  {ttTopProducts.length === 0 ? <EmptyBlock icon={<Package className="w-5 h-5" />} title="No product sales" description="Product performance will appear here." /> : (
                    <div className="divide-y divide-slate-100">
                      {ttTopProducts.map((p) => (
                        <div key={p.sku || p.name} className="flex items-center gap-2 py-1.5">
                          <ThumbImage src={resolveImageUrl(p.image)} alt={p.name} className="w-8 h-8 rounded border border-slate-200 shrink-0" />
                          <div className="flex-1 min-w-0"><p className="text-[13px] font-medium text-slate-900 truncate">{p.name}</p><p className="text-[12px] text-slate-400 font-mono truncate">{p.sku || '—'}</p></div>
                          <div className="text-right shrink-0"><p className="text-[13px] font-semibold text-slate-900 tabular-nums">{formatCurrency(p.revenue)}</p><p className="text-[12px] text-slate-400 tabular-nums">{p.units} units</p></div>
                        </div>
                      ))}
                    </div>
                  )}
                </AdminSectionCard>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <AdminSectionCard title="Customer & lead activity" subtitle="New customers, leads, conversions" action={<Link href="/admin/customers" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5">Open <ChevronRight className="w-3 h-3" /></Link>}>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">New customers</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttKpis.newCustomers)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Returning customers</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttKpis.returningCustomers)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">New leads</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttKpis.leads)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Converted leads</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttKpis.convertedLeads)}</p></div>
                  </div>
                </AdminSectionCard>

                <AdminSectionCard title="Stock position & low stock" subtitle="Current inventory snapshot and alerts" action={<Link href="/admin/inventory" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5">Inventory <ChevronRight className="w-3 h-3" /></Link>}>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Total units</p><p className="text-[14px] font-bold text-slate-900 tabular-nums">{formatNumber(ttStockStats.totalUnits)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Stock value</p><p className="text-[14px] font-bold text-slate-900 tabular-nums">{formatCurrency(ttStockStats.stockValue)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Low stock</p><p className="text-[14px] font-bold text-amber-700 tabular-nums">{formatNumber(ttStockStats.lowStockCount)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Out of stock</p><p className="text-[14px] font-bold text-red-600 tabular-nums">{formatNumber(ttStockStats.outOfStockCount)}</p></div>
                  </div>
                  {ttLowStock.length === 0 ? <EmptyBlock icon={<Package className="w-5 h-5" />} title="Stock is healthy" description="No low-stock products right now." /> : (
                    <div className="divide-y divide-slate-100">
                      {ttLowStock.map((p) => (
                        <div key={String(p.id)} className="flex items-center gap-2 py-1.5">
                          <ThumbImage src={resolveImageUrl(p.image)} alt={p.name} className="w-7 h-7 rounded border border-slate-200 shrink-0" />
                          <p className="flex-1 text-[13px] font-medium text-slate-900 truncate">{p.name}</p>
                          <span className={`text-[12px] font-mono font-semibold px-1.5 py-0.5 rounded border ${p.stockQuantity === 0 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                            {p.stockQuantity === 0 ? 'Out' : `${p.stockQuantity} left`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </AdminSectionCard>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <AdminSectionCard title="Top creators" subtitle="Creator performance in range" action={<Link href="/admin/tiktok" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5">Manage <ChevronRight className="w-3 h-3" /></Link>}>
                  {ttTopCreators.length === 0 ? <EmptyBlock icon={<UserRound className="w-5 h-5" />} title="No creator activity yet" description="Creator performance will appear here." /> : (
                    <div className="divide-y divide-slate-100">
                      {ttTopCreators.map((c) => (
                        <div key={c.id} className="flex items-center gap-2 py-1.5">
                          <span className="w-7 h-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">{initials(c.name)}</span>
                          <div className="flex-1 min-w-0"><p className="text-[13px] font-medium text-slate-900 truncate">{c.name}</p><p className="text-[12px] text-slate-400 font-mono truncate">{c.handle}</p></div>
                          <div className="text-right shrink-0"><p className="text-[13px] font-semibold text-slate-900 tabular-nums">{formatCurrency(c.revenue)}</p><p className="text-[12px] text-slate-400 tabular-nums">{c.ordersCount} orders</p></div>
                        </div>
                      ))}
                    </div>
                  )}
                </AdminSectionCard>

                <AdminSectionCard title="Marketing" subtitle="Content, views, LIVE sessions" action={<Link href="/admin/tiktok/MarketingContentCampaigns" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-0.5">Open <ChevronRight className="w-3 h-3" /></Link>}>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Published content</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttContent.filter((c) => c.status === 'Posted').length)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Scheduled</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttContent.filter((c) => c.status === 'Scheduled').length)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Total views</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttContent.reduce((a, c) => a + Number(c.views || 0), 0))}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">LIVE sessions</p><p className="text-[15px] font-bold text-slate-900 tabular-nums">{formatNumber(ttLives.length)}</p></div>
                  </div>
                </AdminSectionCard>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                <div className="lg:col-span-2">
                  <AdminSectionCard title="Business activity" subtitle="What's been happening">
                    {ttActivityFeed.length === 0 ? <EmptyBlock icon={<Clock className="w-5 h-5" />} title="No activity yet" description="Activity will appear as things happen." /> : (
                      <div className="divide-y divide-slate-100">
                        {ttActivityFeed.map((item) => (
                          <div key={item.id} className="flex items-start gap-2 py-1.5">
                            <span className="w-7 h-7 rounded bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">{item.icon}</span>
                            <div className="flex-1 min-w-0"><p className="text-[13px] font-medium text-slate-900 truncate">{item.title}</p><p className="text-[12px] text-slate-500 truncate">{item.detail}</p></div>
                            <span className="text-[12px] text-slate-400 shrink-0 whitespace-nowrap">{formatRelative(item.time)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </AdminSectionCard>
                </div>

                <AdminSectionCard title="Attention needed" subtitle="Resolve issues across modules">
                  {ttAlerts.length === 0 ? <EmptyBlock icon={<Sparkles className="w-5 h-5" />} title="All clear" description="Nothing needs your attention right now." /> : (
                    <div className="space-y-1.5">
                      {ttAlerts.map((a) => (
                        <Link key={a.id} href={a.href} className="flex items-center gap-2 p-2 border border-slate-200 rounded hover:border-slate-300 hover:bg-slate-50 transition-colors">
                          <span className="shrink-0">{a.icon}</span>
                          <span className="flex-1 text-[13px] font-medium text-slate-900 truncate">{a.title}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}
                </AdminSectionCard>
              </div>

              <AdminSectionCard title="Quick actions" subtitle="Jump into a TikTok Business module">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <QuickAction href="/admin/customers" icon={<UserRound className="w-3.5 h-3.5" />} title="Record lead" />
                  <QuickAction href="/admin/orders?action=create" icon={<ShoppingBag className="w-3.5 h-3.5" />} title="Create order" />
                  <QuickAction href="/admin/tiktok/OrdersProductsFulfillment" icon={<Package className="w-3.5 h-3.5" />} title="Add product" />
                  <QuickAction href="/admin/orders" icon={<Truck className="w-3.5 h-3.5" />} title="Pending orders" />
                  <QuickAction href="/admin/social/inbox-community" icon={<Users className="w-3.5 h-3.5" />} title="Inbox" />
                  <QuickAction href="/admin/tiktok" icon={<Banknote className="w-3.5 h-3.5" />} title="Commissions" />
                </div>
              </AdminSectionCard>
            </>
          )}
        </main>
      )}

      {/* TAB 5: WHATSAPP OVERVIEW */}
      {activeTab === 'whatsapp' && (
        <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
          {waError && (
            <div className="bg-red-50 border border-red-200 rounded p-2 text-[13px] text-red-700 flex items-center gap-2">
              <FiAlertCircle className="w-4 h-4 shrink-0" /><span className="flex-1">{waError}</span>
              <button type="button" onClick={() => void loadWhatsAppData()} className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-2.5 py-1 rounded text-[12px]">Retry</button>
            </div>
          )}

          <WhatsAppConnectionPanel connection={waConnection} loading={waLoading && !waData} />

          <div className="space-y-1.5">
            <SectionHeader icon={FiSend} title="Messaging" description={`WhatsApp delivery, reads and inbox queues · ${waPeriod}`} action={<Link href="/admin/whatsapp/inbox" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1">Open Inbox<FiArrowRight className="w-3.5 h-3.5" /></Link>} />
            {waLoading && !waData ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[80px] bg-white border border-slate-200 rounded animate-pulse" />)}</div>
            ) : waMessaging ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                <MetricKpiCard label="Sent" icon={FiSend} metric={waMessaging.sent} />
                <MetricKpiCard label="Delivered" icon={BsCheckAll} metric={waMessaging.delivered} />
                <MetricKpiCard label="Read" icon={FiEye} metric={waMessaging.read} />
                <MetricKpiCard label="Failed" icon={FiXCircle} metric={waMessaging.failed} />
                <MetricKpiCard label="Incoming" icon={FiInbox} metric={waMessaging.incoming} />
                <MetricKpiCard label="Outgoing" icon={FiMessageCircle} metric={waMessaging.outgoing} />
                <MetricKpiCard label="Active convos" icon={FiUsers} metric={waMessaging.activeConversations} />
                <MetricKpiCard label="Unanswered" icon={FiMessageSquare} metric={waMessaging.unansweredConversations} />
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-500">Messaging metrics not available yet.</div>
            )}
          </div>

          <div className="space-y-1.5">
            <SectionHeader icon={FiShoppingCart} title="Customer & commerce" description="Contacts, enquiries and WhatsApp-attributed sales." action={<Link href="/admin/whatsapp/commerce" className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1">Open Commerce<FiArrowRight className="w-3.5 h-3.5" /></Link>} />
            {waLoading && !waData ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[80px] bg-white border border-slate-200 rounded animate-pulse" />)}</div>
            ) : waCustomerCommerce ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                <MetricKpiCard label="New contacts" icon={FiUserPlus} metric={waCustomerCommerce.newContacts} />
                <MetricKpiCard label="Returning" icon={FiUserCheck} metric={waCustomerCommerce.returningCustomers} />
                <MetricKpiCard label="Enquiries" icon={FiHelpCircle} metric={waCustomerCommerce.enquiries} />
                <MetricKpiCard label="Referred visits" icon={FiMousePointer} metric={waCustomerCommerce.referredVisits} />
                <MetricKpiCard label="Attributed orders" icon={FiShoppingCart} metric={waCustomerCommerce.attributedOrders} />
                <MetricKpiCard label="Attributed revenue" icon={FiDollarSign} metric={waCustomerCommerce.attributedRevenue} format="currency" />
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-500">Customer and commerce metrics not available yet.</div>
            )}
          </div>

          <AdminSectionCard title="Messaging activity" subtitle={`Daily messages sent (${waPeriod})`} action={<span className="text-[12px] text-slate-500">{waPeriod}</span>}>
            <WhatsAppActivityChart points={waChart} loading={waLoading && !waData} />
          </AdminSectionCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <AdminSectionCard title="Recent conversations" action={<Link href="/admin/whatsapp/inbox" className="text-[12px] font-medium text-blue-950 hover:underline">View all</Link>} loading={waLoading && !waData} empty={!waLoading && waConversations.length === 0 ? 'No recent conversations.' : undefined}>
              <div className="divide-y divide-slate-100">
                {waConversations.slice(0, 5).map((c) => (
                  <Link key={c.id} href={`/admin/whatsapp/inbox?conversation=${encodeURIComponent(c.id)}`} className="flex items-start gap-2 py-2 first:pt-0 last:pb-0 hover:bg-slate-50 rounded px-1">
                    <div className="w-7 h-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0 mt-0.5">{(c.customerName || c.phoneNumber).slice(0, 1).toUpperCase()}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-slate-900 truncate">{c.customerName || c.phoneNumber}</span>
                        {c.unread && <span className="w-1.5 h-1.5 rounded-full bg-blue-950 shrink-0" />}
                        {c.orderId && <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1 shrink-0">Order</span>}
                        <span className="flex-1" />
                        <span className="text-[11px] text-slate-400 shrink-0">{formatRelative(c.lastMessageAt)}</span>
                      </div>
                      <p className="text-[12px] text-slate-500 truncate">{c.lastMessagePreview}</p>
                      {c.assignedTo && <p className="text-[11px] text-slate-400 truncate">Assigned to {c.assignedTo}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            </AdminSectionCard>

            <AdminSectionCard title="Product & sales" action={<Link href="/admin/whatsapp/commerce" className="text-[12px] font-medium text-blue-950 hover:underline">Open Commerce</Link>} loading={waLoading && !waData} empty={!waLoading && !waProducts ? 'No product activity available.' : undefined}>
              {waProducts && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Enquiries</p><p className="text-[15px] font-bold text-slate-900">{formatNumber(waProducts.productEnquiries)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">Sync issues</p><p className={`text-[15px] font-bold ${waProducts.syncIssues > 0 ? 'text-red-600' : 'text-slate-900'}`}>{formatNumber(waProducts.syncIssues)}</p></div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2"><p className="text-[12px] text-slate-500">WA orders</p><p className="text-[15px] font-bold text-slate-900">{formatNumber(waProducts.whatsappOrders)}</p></div>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-slate-700 mb-1">Recently shared</p>
                    {waProducts.recentlyShared.length === 0 ? <p className="text-[12px] text-slate-500">No products shared recently.</p> : (
                      <ul className="space-y-1">
                        {waProducts.recentlyShared.slice(0, 3).map((p) => (
                          <li key={p.productId}><Link href={`/pages/products?open=${encodeURIComponent(p.productId)}`} className="flex items-center gap-2 text-[12px] text-slate-700 hover:text-blue-950"><FiPackage className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span className="truncate">{p.name}</span><span className="flex-1" /><span className="text-[11px] text-slate-400 shrink-0">{formatRelative(p.sharedAt)}</span></Link></li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-slate-700 mb-1">Recent order notifications</p>
                    {waProducts.recentNotifications.length === 0 ? <p className="text-[12px] text-slate-500">No order notifications yet.</p> : (
                      <ul className="space-y-1">
                        {waProducts.recentNotifications.slice(0, 3).map((n) => (
                          <li key={`${n.orderId}-${n.at}`}><Link href={`/orders/${encodeURIComponent(n.orderId)}`} className="flex items-center gap-2 text-[12px] text-slate-700 hover:text-blue-950"><FiShoppingCart className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span className="truncate">Order {n.reference}</span><span className="text-[11px] text-slate-500 shrink-0">{n.status}</span><span className="flex-1" /><span className="text-[11px] text-slate-400 shrink-0">{formatRelative(n.at)}</span></Link></li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </AdminSectionCard>
          </div>

          <AdminSectionCard title="Automation & campaigns" action={<Link href="/admin/whatsapp/messages?tab=automation" className="text-[12px] font-medium text-blue-950 hover:underline">Open Messages</Link>} loading={waLoading && !waData} empty={!waLoading && !waAutomation ? 'No automation data available.' : undefined}>
            {waAutomation && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div className="bg-slate-50 border border-slate-200 rounded p-2"><div className="flex items-center gap-1 text-slate-500"><FiZap className="w-3.5 h-3.5" /><span className="text-[12px]">Active</span></div><p className="text-[15px] font-bold text-slate-900 mt-0.5">{formatNumber(waAutomation.activeAutomations)}</p></div>
                  <div className="bg-slate-50 border border-slate-200 rounded p-2"><div className="flex items-center gap-1 text-slate-500"><FiCheckCircle className="w-3.5 h-3.5" /><span className="text-[12px]">Successful</span></div><p className="text-[15px] font-bold text-slate-900 mt-0.5">{formatNumber(waAutomation.successfulRuns)}</p></div>
                  <div className="bg-slate-50 border border-slate-200 rounded p-2"><div className="flex items-center gap-1 text-slate-500"><FiXCircle className="w-3.5 h-3.5" /><span className="text-[12px]">Failed</span></div><p className={`text-[15px] font-bold mt-0.5 ${waAutomation.failedRuns > 0 ? 'text-red-600' : 'text-slate-900'}`}>{formatNumber(waAutomation.failedRuns)}</p></div>
                  <div className="bg-slate-50 border border-slate-200 rounded p-2"><div className="flex items-center gap-1 text-slate-500"><FiVolume2 className="w-3.5 h-3.5" /><span className="text-[12px]">Scheduled</span></div><p className="text-[15px] font-bold text-slate-900 mt-0.5">{formatNumber(waAutomation.scheduledCampaigns)}</p></div>
                  <div className="bg-slate-50 border border-slate-200 rounded p-2"><div className="flex items-center gap-1 text-slate-500"><FiAlertCircle className="w-3.5 h-3.5" /><span className="text-[12px]">Needs attention</span></div><p className={`text-[15px] font-bold mt-0.5 ${waAutomation.campaignsNeedingAttention > 0 ? 'text-amber-600' : 'text-slate-900'}`}>{formatNumber(waAutomation.campaignsNeedingAttention)}</p></div>
                </div>
                {waAutomation.templateAlerts.length > 0 && (
                  <div>
                    <p className="text-[12px] font-semibold text-slate-700 mb-1">Template updates</p>
                    <ul className="space-y-1">
                      {waAutomation.templateAlerts.slice(0, 3).map((t) => (
                        <li key={t.templateId} className="flex items-center gap-2 text-[12px]">
                          <FiAlertTriangle className={`w-3.5 h-3.5 shrink-0 ${t.status === 'rejected' ? 'text-red-500' : t.status === 'approved' ? 'text-emerald-500' : 'text-amber-500'}`} />
                          <span className="text-slate-700 truncate">{t.name}</span>
                          <span className={`text-[11px] rounded px-1.5 py-0.5 font-medium shrink-0 ${t.status === 'rejected' ? 'bg-red-50 text-red-600' : t.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{t.status}</span>
                          <span className="flex-1" />
                          <span className="text-[11px] text-slate-400 shrink-0">{formatRelative(t.at)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </AdminSectionCard>

          <AdminSectionCard title="Alerts & system health" action={<span className="text-[12px] text-slate-500">{waAlerts.length} item{waAlerts.length === 1 ? '' : 's'}</span>} loading={waLoading && !waData}>
            {waAlerts.length === 0 ? (
              <div className="py-4 text-center text-[13px] text-slate-500 inline-flex w-full items-center justify-center gap-2"><FiCheckCircle className="w-4 h-4 text-emerald-500" />Everything looks healthy.</div>
            ) : (
              <ul className="space-y-2">
                {waAlerts.map((a) => {
                  const meta = WA_SEVERITY_META[a.severity] ?? WA_SEVERITY_META.info; const Icon = meta.icon;
                  return (
                    <li key={a.id} className={`flex items-start gap-2 rounded border p-2 ${meta.bg} ${meta.border}`}>
                      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${meta.text}`} />
                      <div className="min-w-0 flex-1"><p className={`text-[13px] font-semibold ${meta.text}`}>{a.title}</p><p className="text-[12px] text-slate-600 mt-0.5">{a.description}</p></div>
                      <Link href={a.resolveHref} className="text-[12px] font-medium text-blue-950 hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1">{a.resolveLabel}<FiExternalLink className="w-3.5 h-3.5" /></Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </AdminSectionCard>
        </main>
      )}

      {/* MODALS: PRODUCT DETAIL & RESTOCK */}
      {selectedProduct && (() => {
        const img = resolveImageUrl(selectedProduct.image);
        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white border-l border-slate-200 w-full max-w-md h-full p-2 overflow-y-auto shadow-xl flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-[13px] font-semibold text-slate-900">Product Details</h3>
                  <button onClick={() => setSelectedProduct(null)} className="text-slate-400 hover:text-slate-900 p-1.5 rounded hover:bg-slate-100 transition"><X className="h-4 w-4" /></button>
                </div>
                <div className="space-y-2">
                  <div className="w-full h-40 rounded bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center"><ThumbImage src={img} alt={selectedProduct.name} className="w-full h-full" iconClassName="w-8 h-8" /></div>
                  <div>
                    <span className="text-[13px] font-semibold text-blue-950 uppercase">{selectedProduct.category}</span>
                    <h2 className="text-[15px] font-bold text-slate-900 mt-0.5">{selectedProduct.name}</h2>
                    <p className="text-[13px] text-slate-500 font-mono mt-0.5">SKU: {selectedProduct.sku}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-white border border-slate-200 p-2 rounded"><p className="text-[13px] text-slate-500">Units Sold</p><p className="text-[15px] font-bold text-slate-900 mt-0.5">{selectedProduct.sold}</p></div>
                    <div className="bg-white border border-slate-200 p-2 rounded"><p className="text-[13px] text-slate-500">Revenue</p><p className="text-[15px] font-bold text-slate-900 mt-0.5">{formatCurrency(selectedProduct.revenue)}</p></div>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100 text-[13px]">
                    <span className="text-slate-500">In Stock</span>
                    <span className={`font-semibold ${selectedProduct.stock <= 5 ? 'text-red-600' : 'text-emerald-600'}`}>{selectedProduct.stock} units</span>
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                <button
                  onClick={() => {
                    setRestockError(null); setRestockQty(10);
                    setRestockProduct({ id: selectedProduct.id, name: selectedProduct.name, sku: selectedProduct.sku, stock: selectedProduct.stock, threshold: 0, category: selectedProduct.category, image: selectedProduct.image });
                    setSelectedProduct(null);
                  }}
                  className="flex-1 bg-blue-950 hover:bg-blue-900 text-white font-medium py-2 px-2 rounded text-[13px] transition"
                >Restock</button>
                <button onClick={() => setSelectedProduct(null)} className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium py-2 px-3 rounded text-[13px] transition">Close</button>
              </div>
            </div>
          </div>
        );
      })()}

      {restockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded max-w-md w-full p-3 space-y-3 shadow-xl relative">
            <button onClick={() => { if (!isRestocking) { setRestockProduct(null); setRestockError(null); } }} disabled={isRestocking} className="absolute top-3 right-3 text-slate-400 hover:text-slate-900 p-1.5 rounded hover:bg-slate-100 transition disabled:opacity-50"><X className="h-4 w-4" /></button>
            <div>
              <h3 className="text-[13px] font-semibold text-slate-900">Restock Inventory</h3>
              <p className="text-[13px] text-slate-500 mt-0.5">Add units to <span className="font-medium text-slate-900">{restockProduct.name}</span></p>
            </div>
            <form onSubmit={handleRestock} className="space-y-2">
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1">Units to add</label>
                <input type="number" min={1} value={restockQty} onChange={(e) => setRestockQty(Number(e.target.value))} disabled={isRestocking} className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60" />
                <p className="text-[13px] text-slate-400 mt-1">Current stock: {restockProduct.stock} units</p>
              </div>
              {restockError && <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]"><AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" /><span className="text-red-700">{restockError}</span></div>}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setRestockProduct(null); setRestockError(null); }} disabled={isRestocking} className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2 py-2 rounded text-[13px] transition disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={isRestocking} className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-2 py-2 rounded text-[13px] transition disabled:opacity-60">
                  {isRestocking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{isRestocking ? 'Adding…' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Subcomponents                                                             */
/* -------------------------------------------------------------------------- */

function ThumbImage({ src, alt, className, iconClassName = 'w-4 h-4' }: { src: string; alt: string; className: string; iconClassName?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  if (!src || failed) return <span className={`${className} bg-slate-100 flex items-center justify-center text-slate-400`}><Package className={iconClassName} /></span>;
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" className={`${className} object-cover bg-slate-100`} onError={() => setFailed(true)} />;
}

function AdminSectionCard({ title, subtitle, action, loading, empty, children }: { title: string; subtitle?: string; action?: React.ReactNode; loading?: boolean; empty?: string; children?: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 rounded overflow-hidden">
      <div className="flex items-start justify-between gap-2 px-2.5 py-2 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-slate-900 truncate">{title}</h2>
          {subtitle && <p className="text-[12px] text-slate-500 mt-0.5 truncate">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-2">
        {loading ? <div className="flex items-center gap-2 text-[13px] text-slate-500 py-4"><Loader2 className="w-3.5 h-3.5 animate-spin" />Loading…</div>
          : empty ? <div className="text-center text-[13px] text-slate-400 py-6">{empty}</div>
            : children}
      </div>
    </section>
  );
}

function EmptyBlock({ icon, title, description }: { icon: React.ReactNode; title: string; description?: string }) {
  return (
    <div className="py-6 text-center">
      <span className="w-9 h-9 rounded bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">{icon}</span>
      <p className="mt-2 text-[13px] font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 text-[12px] text-slate-500 max-w-xs mx-auto">{description}</p>}
    </div>
  );
}

function QuickAction({ href, icon, title }: { href: string; icon: React.ReactNode; title: string }) {
  return (
    <Link href={href} className="w-full text-left border border-slate-200 rounded hover:border-slate-300 hover:bg-slate-50 p-2 flex items-center gap-2 transition-colors group">
      <span className="w-7 h-7 rounded bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-blue-950 group-hover:text-white transition-colors">{icon}</span>
      <span className="text-[13px] font-medium text-slate-800 flex-1 truncate">{title}</span>
      <ChevronRight className="w-3 h-3 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
    </Link>
  );
}

function StoreKpiCard({ kpi, isLoading }: { kpi: OverviewKpi; isLoading: boolean }) {
  const Icon = KPI_ICON_MAP[kpi.icon] ?? DollarSign;
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded p-2 flex flex-col justify-between min-h-[78px]">
        <div className="space-y-1.5 animate-pulse"><div className="h-3 bg-slate-100 rounded w-1/2" /><div className="h-4 bg-slate-100 rounded w-3/4" /><div className="h-6 bg-slate-100 rounded w-full mt-1.5" /></div>
      </div>
    );
  }
  return (
    <div className="bg-white border border-slate-200 rounded p-2 flex flex-col justify-between min-h-[78px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5"><Icon className="h-3.5 w-3.5 text-slate-400 shrink-0" /><p className="text-[12px] font-medium text-slate-500 truncate">{kpi.title}</p></div>
          <h3 className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
            {kpi.prefix}{kpi.value.toLocaleString(undefined, { minimumFractionDigits: kpi.decimals || 0, maximumFractionDigits: kpi.decimals || 0 })}{kpi.suffix}
          </h3>
        </div>
        <span className={`inline-flex items-center gap-0.5 text-[12px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${kpi.isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
          {kpi.isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {kpi.change > 0 ? `+${kpi.change}%` : `${kpi.change}%`}
        </span>
      </div>
      <div className="h-7 mt-1.5 -mx-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={kpi.sparklineData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}><Bar dataKey="value" fill={BLUE} radius={[1, 1, 0, 0]} /></BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function DeltaBadge({ current, previous }: { current: number | null; previous: number | null }) {
  if (current === null || previous === null || previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 0.5) return <span className="inline-flex items-center gap-1 text-[12px] text-slate-500"><FiMinus className="w-3 h-3" />0%</span>;
  const up = pct > 0; const Icon = up ? FiTrendingUp : FiTrendingDown;
  return <span className={`inline-flex items-center gap-1 text-[12px] font-medium ${up ? 'text-emerald-600' : 'text-red-600'}`}><Icon className="w-3 h-3" />{up ? '+' : ''}{pct.toFixed(1)}%</span>;
}

function MetricKpiCard({ label, icon: Icon, metric, format = 'number', hint }: { label: string; icon: IconType; metric: MetricValue; format?: 'number' | 'currency' | 'percent'; hint?: string }) {
  const formatted = format === 'currency' ? formatCurrency(metric.value) : format === 'percent' ? formatPercent(metric.value) : formatNumber(metric.value);
  const showDelta = metric.available && metric.previous !== null && metric.previous !== 0;
  return (
    <div className="bg-white border border-slate-200 rounded p-2">
      <div className="flex items-center justify-between gap-1 min-h-[24px]">
        <div className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0"><Icon className="w-3.5 h-3.5" /></div>
        {showDelta && <DeltaBadge current={metric.value} previous={metric.previous} />}
      </div>
      <p className="mt-1 text-[12px] text-slate-500 truncate">{label}</p>
      <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">{metric.available ? formatted : <span className="text-slate-300">—</span>}</p>
      {!metric.available ? <p className="text-[11px] text-slate-400">Not tracked</p> : hint ? <p className="text-[11px] text-slate-400 truncate">{hint}</p> : null}
    </div>
  );
}

function SocialKpiCard({ label, value, delta, hint, icon: Icon }: { label: string; value: string; delta?: number | null; hint?: string; icon: React.ComponentType<{ className?: string }> }) {
  const hasDelta = delta !== null && delta !== undefined;
  const up = hasDelta ? delta >= 0 : null;
  return (
    <div className="bg-white border border-slate-200 rounded p-2 flex flex-col justify-between min-h-[78px]">
      <div className="flex items-center justify-between gap-1"><span className="text-[12px] font-medium text-slate-500 truncate">{label}</span><Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" /></div>
      <div className="mt-1 text-[15px] font-bold text-slate-900 truncate">{value}</div>
      <div className="mt-1 flex items-center gap-1 text-[11px]">
        {up === null ? <span className="text-slate-400 truncate">{hint || 'No prior period'}</span> : (
          <>
            <span className={`inline-flex items-center gap-0.5 font-semibold px-1 py-0.5 rounded ${up ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
              {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}{up ? '+' : ''}{delta!.toFixed(1)}%
            </span>
            {hint && <span className="text-slate-400 truncate">{hint}</span>}
          </>
        )}
      </div>
    </div>
  );
}

function TikTokKpiCard({ label, value, delta, positive, icon, sub }: { label: string; value: string; delta?: string; positive?: boolean; icon: React.ReactNode; sub?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded p-2 flex flex-col gap-1 hover:border-slate-300 transition-colors">
      <div className="flex items-center gap-1.5 min-w-0"><span className="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-slate-100 text-slate-700">{icon}</span><span className="text-[12px] font-medium text-slate-500 truncate">{label}</span></div>
      <div className="text-[15px] font-bold text-slate-900 truncate tabular-nums">{value}</div>
      <div className="flex items-center gap-1.5 min-w-0">
        {delta !== undefined && (
          <span className={`inline-flex items-center text-[11px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
            {positive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}{delta}
          </span>
        )}
        {sub && <span className="text-[11px] text-slate-400 truncate">{sub}</span>}
      </div>
    </div>
  );
}

function SectionHeader({ icon: Icon, title, description, action }: { icon: IconType; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="w-7 h-7 rounded bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 mt-0.5"><Icon className="w-3.5 h-3.5" /></div>
      <div className="min-w-0 flex-1"><h2 className="text-[13px] font-semibold text-slate-900">{title}</h2>{description && <p className="text-[12px] text-slate-500">{description}</p>}</div>
      {action}
    </div>
  );
}

function SocialMiniChart({ points, color = BLUE, height = 44 }: { points: SocialSeriesPoint[]; color?: string; height?: number }) {
  if (!points || points.length === 0) {
    return <div className="flex items-center justify-center text-[11px] text-slate-400 bg-white border border-slate-100 rounded" style={{ height }}>No data</div>;
  }
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(l) => String(l)} formatter={(v: unknown) => [formatNumber(Number(v)), 'Value']} />
          <Bar dataKey="value" fill={color} radius={[1, 1, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function PosSalesChart({ series, loading }: { series: SalesPoint[]; loading: boolean }) {
  if (loading) return <div className="h-56 flex items-center justify-center text-[13px] text-slate-500"><Loader2 className="w-4 h-4 animate-spin mr-2" />Loading activity…</div>;
  if (series.length === 0) return <div className="h-56 flex flex-col items-center justify-center text-[13px] text-slate-500"><FiShoppingBag className="w-5 h-5 text-slate-300 mb-1" />No POS sales in this period.</div>;
  const chartRows = series.map((p) => ({ ...p, shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date }));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600"><span className="w-2 h-2 rounded-sm bg-[#172554]" />Revenue</span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600"><span className="w-2 h-2 rounded-sm bg-emerald-500" />Transactions</span>
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartRows} margin={{ top: 4, right: 4, left: -14, bottom: 0 }} barGap={2} barCategoryGap="15%">
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="shortDate" stroke="#94a3b8" fontSize={11} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
            <YAxis yAxisId="left" stroke={BLUE} fontSize={11} tickLine={false} width={44} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
            <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={11} tickLine={false} width={36} />
            <Tooltip cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }} contentStyle={TOOLTIP_STYLE} formatter={(v: unknown, name: unknown) => name === 'Revenue' ? [formatCurrency(Number(v)), 'Revenue'] : [formatNumber(Number(v)), String(name)]} />
            <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill={BLUE} radius={[2, 2, 0, 0]} />
            <Bar yAxisId="right" dataKey="transactions" name="Transactions" fill="#10b981" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PosPaymentChart({ series, loading }: { series: SalesPoint[]; loading: boolean }) {
  if (loading) return <div className="h-56 flex items-center justify-center text-[13px] text-slate-500"><Loader2 className="w-4 h-4 animate-spin mr-2" />Loading…</div>;
  if (series.length === 0) return <div className="h-56 flex flex-col items-center justify-center text-[13px] text-slate-500"><FiCreditCard className="w-5 h-5 text-slate-300 mb-1" />No payments yet.</div>;
  const chartRows = series.map((p) => ({ ...p, shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date }));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600"><span className="w-2 h-2 rounded-sm bg-[#172554]" />Cash</span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600"><span className="w-2 h-2 rounded-sm bg-emerald-500" />M-Pesa</span>
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartRows} margin={{ top: 4, right: 4, left: -14, bottom: 0 }} barGap={2} barCategoryGap="15%">
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="shortDate" stroke="#94a3b8" fontSize={11} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
            <YAxis stroke={BLUE} fontSize={11} tickLine={false} width={44} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
            <Tooltip cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }} contentStyle={TOOLTIP_STYLE} formatter={(v: unknown) => [formatCurrency(Number(v)), '']} />
            <Bar dataKey="cash" name="Cash" fill={BLUE} radius={[2, 2, 0, 0]} />
            <Bar dataKey="mpesa" name="M-Pesa" fill="#10b981" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function CashierCard({ cashier }: { cashier: CashierActivity }) {
  return (
    <div className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">{initials(cashier.name)}</span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900 truncate">{cashier.name}</p>
            <p className="text-[11px] text-slate-500 truncate">{cashier.shiftActive ? 'Active shift' : 'Off shift'}{cashier.shiftStartedAt && ` · ${formatRelative(cashier.shiftStartedAt)}`}</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border ${cashier.shiftActive ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${cashier.shiftActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />{cashier.shiftActive ? 'On' : 'Off'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0"><p className="text-[11px] text-slate-500 truncate">Sales</p><p className="text-[13px] font-semibold text-slate-900 truncate">{formatCurrency(cashier.totalSales)}</p></div>
        <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0"><p className="text-[11px] text-slate-500 truncate">Transactions</p><p className="text-[13px] font-semibold text-slate-900 truncate">{formatNumber(cashier.transactionCount)}</p></div>
      </div>
      {cashier.cashDrawerStatus && (
        <div className="flex items-center justify-between text-[12px] pt-1 border-t border-slate-100">
          <span className="text-slate-500">Cash drawer</span>
          <span className={`inline-flex items-center gap-1 font-medium ${cashier.cashDrawerStatus === 'open' ? 'text-emerald-600' : 'text-slate-600'}`}>
            {cashier.cashDrawerStatus === 'open' ? <FiActivity className="w-3 h-3" /> : <FiXCircle className="w-3 h-3" />}{cashier.cashDrawerStatus === 'open' ? 'Open' : 'Closed'}
          </span>
        </div>
      )}
    </div>
  );
}

function WhatsAppConnectionPanel({ connection, loading }: { connection: WaConnectionSummary | null; loading: boolean }) {
  if (loading) return <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] text-slate-500"><Loader2 className="w-4 h-4 animate-spin" />Loading connection…</div>;
  if (!connection) return <div className="bg-red-50 border border-red-200 rounded p-2 flex items-center gap-2 text-[13px] text-red-700"><FiAlertCircle className="w-4 h-4" />Could not load WhatsApp connection status.</div>;
  const meta = WA_STATE_META[connection.state] ?? WA_STATE_META.disconnected;
  return (
    <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"><FaWhatsapp className="w-4 h-4" /></div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-slate-900 truncate">{connection.displayName ?? 'WhatsApp Business'}</span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[12px] font-medium ${meta.bg} ${meta.border} ${meta.text}`}><span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />{meta.label}</span>
            </div>
            <p className="text-[12px] text-slate-500 font-mono truncate">{connection.phoneNumber ?? '—'}</p>
          </div>
        </div>
        <div className="h-6 w-px bg-slate-200 hidden sm:block" />
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-slate-600">
          <span className="inline-flex items-center gap-1"><span className={`w-1.5 h-1.5 rounded-full ${connection.phoneVerified ? 'bg-emerald-500' : 'bg-amber-500'}`} />{connection.phoneVerified ? 'Verified' : 'Unverified'}</span>
          <span className="inline-flex items-center gap-1"><span className={`w-1.5 h-1.5 rounded-full ${connection.apiStatus === 'ok' ? 'bg-emerald-500' : connection.apiStatus === 'degraded' ? 'bg-amber-500' : 'bg-red-500'}`} />API {connection.apiStatus ?? 'unknown'}</span>
          <span className="inline-flex items-center gap-1"><span className={`w-1.5 h-1.5 rounded-full ${connection.webhookStatus === 'ok' ? 'bg-emerald-500' : connection.webhookStatus === 'degraded' ? 'bg-amber-500' : 'bg-red-500'}`} />Webhook {connection.webhookStatus ?? 'unknown'}</span>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2 text-[12px] text-slate-500">
          <FiClock className="w-3.5 h-3.5" />Last sync {formatRelative(connection.lastSyncedAt)}
          <Link href="/admin/whatsapp/analytics?tab=connection" className="inline-flex items-center gap-1 text-blue-950 hover:underline font-medium"><FiSettings className="w-3.5 h-3.5" />Manage</Link>
        </div>
      </div>
      {connection.requiredAction && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded px-2 py-1.5 text-[12px] text-amber-800"><FiAlertCircle className="w-4 h-4 mt-0.5 shrink-0" /><span>{connection.requiredAction}</span></div>
      )}
    </div>
  );
}

function WhatsAppActivityChart({ points, loading }: { points: Array<{ date: string; sent: number }>; loading: boolean }) {
  if (loading) return <div className="h-44 flex items-center justify-center text-[13px] text-slate-500"><Loader2 className="w-4 h-4 animate-spin mr-2" />Loading activity…</div>;
  if (points.length === 0) return <div className="h-44 flex flex-col items-center justify-center text-[13px] text-slate-500"><BsBarChartFill className="w-5 h-5 text-slate-300 mb-1" />No messaging activity in this period.</div>;
  const rows = points.map((p) => ({ date: p.date, shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date, sent: p.sent }));
  return (
    <div className="h-44">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} interval="preserveStartEnd" minTickGap={20} />
          <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }} contentStyle={TOOLTIP_STYLE} labelFormatter={(label, payload) => String(payload?.[0]?.payload?.date ?? label)} />
          <Bar dataKey="sent" fill={BLUE} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}