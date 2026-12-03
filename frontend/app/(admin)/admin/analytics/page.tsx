'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart2,
  Box,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  Eye,
  FileText,
  Filter,
  Info,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MessageSquare,
  Package,
  Percent,
  PieChart as PieChartIcon,
  Printer,
  RefreshCw,
  Repeat,
  RotateCcw,
  Send,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Target,
  TrendingUp,
  User,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type { IconType } from 'react-icons';
import {
  FaFacebook,
  FaGlobe,
  FaInstagram,
  FaStore,
  FaTiktok,
  FaWhatsapp,
  FaYoutube,
} from 'react-icons/fa';
import {
  FiActivity,
  FiAlertCircle,
  FiAlertTriangle,
  FiBarChart2,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiExternalLink,
  FiEye,
  FiGlobe,
  FiHome,
  FiInbox,
  FiLink,
  FiLoader,
  FiLock,
  FiMessageSquare,
  FiMinus,
  FiMousePointer,
  FiPhone,
  FiPower,
  FiRefreshCw,
  FiRotateCw,
  FiSend,
  FiSettings,
  FiShoppingBag,
  FiTrendingDown,
  FiTrendingUp,
  FiUserCheck,
  FiUserPlus,
  FiUsers,
  FiVolume2,
  FiXCircle,
} from 'react-icons/fi';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { adminApi } from '@/lib/admin-api';
import { ApiError, request } from '@/lib/api';
import type {
  AnalyticsAbandonedCart,
  AnalyticsChannelsResponse,
  AnalyticsCounty,
  AnalyticsCustomersResponse,
  AnalyticsDevice,
  AnalyticsFunnelStage,
  AnalyticsKpi,
  AnalyticsProductPerfRow,
  AnalyticsProductStatus,
  AnalyticsProductsResponse,
  AnalyticsQuery,
  AnalyticsRange,
  AnalyticsSalesResponse,
  AnalyticsSessionsPoint,
  AnalyticsSource,
  AnalyticsTab,
  AnalyticsTrafficResponse,
} from '@/lib/admin-types';

type AreaMetric = 'sessions' | 'visitors' | 'pageviews';
type PageTab = AnalyticsTab | 'pos' | 'social' | 'whatsapp' | 'direct_orders';

// ── POS Types ────────────────────────────────────────────────────────────────
type PosUiRange =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | '90d'
  | 'year'
  | 'this_month'
  | 'prev_month'
  | 'custom';

interface PosFilters {
  range: PosUiRange;
  from: string;
  to: string;
  cashierId: 'all' | string;
  paymentMethod: 'all' | 'cash' | 'mpesa';
  productId: 'all' | string;
  categoryId: 'all' | string;
}

interface PosProductPerf {
  productId: string;
  name: string;
  sku: string;
  image: string | null;
  units: number;
  revenue: number;
  categoryId?: string | null;
  categoryName?: string | null;
  stock?: number | null;
}

interface PosOverview {
  grossRevenue: number;
  completedCount: number;
  totalProductsSold: number;
  avgTransactionValue: number;
  avgItemsPerTransaction: number;
  totalDiscounts: number;
  totalRefunds: number;
  netSales: number;
  pendingAmount: number;
  pendingCount: number;
  failedCount: number;
  failedAmount: number;
  cancelledCount: number;
}

interface PosTrendPoint {
  label: string;
  revenue: number;
  transactions: number;
  avgValue: number;
}

interface PosPaymentAnalytics {
  cash: { revenue: number; count: number };
  mpesa: { revenue: number; count: number };
  pending: { amount: number; count: number };
  failed: { amount: number; count: number };
  refunds: { cash: number; mpesa: number; total: number };
}

interface PosCashierPerf {
  id: string;
  name: string;
  revenue: number;
  transactions: number;
  avgValue: number;
  productsSold: number;
  discounts: number;
  refunds: number;
}

interface PosCategoryPerf {
  categoryId: string;
  name: string;
  units: number;
  revenue: number;
}

interface PosPatternPoint {
  key: number | string;
  label: string;
  revenue: number;
  transactions: number;
}

interface PosProfitability {
  available: boolean;
  cogs: number | null;
  grossProfit: number | null;
  grossMargin: number | null;
  byProduct: Array<{
    productId: string;
    name: string;
    revenue: number;
    cogs: number;
    profit: number;
    margin: number;
  }>;
  byCategory: Array<{
    categoryId: string;
    name: string;
    revenue: number;
    cogs: number;
    profit: number;
    margin: number;
  }>;
  note?: string | null;
}

interface PosAnalyticsResponse {
  overview: PosOverview;
  series: { daily: PosTrendPoint[]; weekly: PosTrendPoint[]; monthly: PosTrendPoint[] };
  payment: PosPaymentAnalytics;
  products: {
    bestByQuantity: PosProductPerf[];
    bestByRevenue: PosProductPerf[];
    slowMoving: PosProductPerf[];
    lowStock: PosProductPerf[];
  };
  categories: PosCategoryPerf[];
  cashiers: PosCashierPerf[];
  patterns: { byHour: PosPatternPoint[]; byDayOfWeek: PosPatternPoint[] };
  profitability: PosProfitability;
  options?: {
    cashiers?: Array<{ id: string; name: string }>;
    products?: Array<{ id: string; name: string; sku?: string }>;
    categories?: Array<{ id: string; name: string }>;
  };
}

// ── Social Types ─────────────────────────────────────────────────────────────
type SocialPlatformId = 'youtube' | 'facebook' | 'instagram' | 'tiktok';

type SocialDateRangeId =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_month'
  | 'previous_month'
  | 'custom';

type SocialContentType = 'all' | 'video' | 'post' | 'reel' | 'story' | 'short';

type SocialSubTab =
  | 'overview'
  | 'audience'
  | 'content'
  | 'commerce'
  | 'revenue'
  | 'campaigns'
  | 'products'
  | 'reports';

type SocialMetric = {
  value: number | null;
  previous: number | null;
  available: boolean;
};

type SocialPlatformAccount = {
  id: string;
  platform: SocialPlatformId;
  handle: string;
  name: string;
  last_synced_at: string | null;
  coverage_start: string | null;
  coverage_end: string | null;
  sync_status: 'ok' | 'failed' | 'pending' | 'never';
  missing_metrics: string[];
};

type SocialCampaign = {
  id: string;
  name: string;
  platform: SocialPlatformId;
  type: 'organic' | 'paid';
  spend: number | null;
  reach: SocialMetric;
  impressions: SocialMetric;
  views: SocialMetric;
  engagement: SocialMetric;
  clicks: SocialMetric;
  website_visits: SocialMetric;
  orders: SocialMetric;
  attributed_revenue: SocialMetric;
  roas: number | null;
};

type SocialContentRow = {
  id: string;
  campaign_id?: string | null;
  thumbnail_url: string | null;
  title: string;
  platform: SocialPlatformId;
  account_handle: string;
  content_type: string;
  published_at: string;
  views: SocialMetric;
  reach: SocialMetric;
  impressions: SocialMetric;
  likes: SocialMetric;
  comments: SocialMetric;
  shares: SocialMetric;
  saves: SocialMetric;
  engagement_rate: SocialMetric;
  link_clicks: SocialMetric;
  attributed_orders: SocialMetric;
  attributed_revenue: SocialMetric;
};

type SocialProductRow = {
  id: string;
  name: string;
  sku: string;
  image_url: string | null;
  product_views: number;
  clicks: number;
  add_to_cart: number;
  orders: number;
  units_sold: number;
  attributed_revenue: number;
  conversion_rate: number;
};

type SocialFunnelStage = {
  key: string;
  label: string;
  value: number;
  definition: string;
};

type SocialRevenueBreakdownRow = {
  key: string;
  label: string;
  visits: number;
  assisted_orders: number;
  attributed_orders: number;
  attributed_revenue: number;
  direct_orders: number;
  unattributed_orders: number;
};

type SocialPlatformSummary = {
  platform: SocialPlatformId;
  accounts: SocialPlatformAccount[];
  followers: SocialMetric;
  follower_growth: SocialMetric;
  reach: SocialMetric;
  impressions: SocialMetric;
  views: SocialMetric;
  engagement: SocialMetric;
  engagement_rate: SocialMetric;
  link_clicks: SocialMetric;
  profile_visits: SocialMetric;
  published_content: SocialMetric;
  unavailable: string[];
};

type SocialAudiencePoint = {
  date: string;
  [platform: string]: number | string;
};

type SocialAuditMeta = {
  attribution_model: string;
  reporting_window_days: number;
  generated_at: string;
  currency: string;
};

type SocialAnalyticsPayload = {
  accounts: SocialPlatformAccount[];
  platform_summaries: SocialPlatformSummary[];
  campaigns: SocialCampaign[];
  content: SocialContentRow[];
  products: SocialProductRow[];
  funnel: SocialFunnelStage[];
  revenue_breakdown: SocialRevenueBreakdownRow[];
  audience_growth: SocialAudiencePoint[];
  audit: SocialAuditMeta;
};

// ── WhatsApp Types ───────────────────────────────────────────────────────────
type WaSubTab = 'analytics' | 'connection' | 'health';
type WaPeriod = 'today' | '7d' | '30d' | '90d' | 'custom';

type WaMetricValue = {
  value: number | null;
  previous: number | null;
  available: boolean;
};

type WaMessagingSeriesPoint = {
  date: string;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  incoming: number;
  outgoing: number;
};

type WaAnalyticsData = {
  overview: {
    sent: WaMetricValue;
    delivered: WaMetricValue;
    read: WaMetricValue;
    failed: WaMetricValue;
    incoming: WaMetricValue;
    outgoing: WaMetricValue;
    activeConversations: WaMetricValue;
    newContacts: WaMetricValue;
    avgResponseTimeSeconds: WaMetricValue;
    unanswered: WaMetricValue;
  };
  messaging: {
    series: WaMessagingSeriesPoint[];
    byTemplate: Array<{
      templateName: string;
      category: string;
      sent: number;
      delivered: number;
      read: number;
      failed: number;
    }>;
    failures: Array<{ reason: string; count: number }>;
  };
  customers: {
    newContacts: WaMetricValue;
    returningCustomers: WaMetricValue;
    startedConversations: WaMetricValue;
    enquiries: WaMetricValue;
    optIns: WaMetricValue;
    optOuts: WaMetricValue;
    responseRate: WaMetricValue;
    repeatPurchases: WaMetricValue;
  };
  commerce: {
    referredVisits: WaMetricValue;
    productPageVisits: WaMetricValue;
    enquiries: WaMetricValue;
    attributedOrders: WaMetricValue;
    attributedRevenue: WaMetricValue;
    conversionRate: WaMetricValue;
    averageOrderValue: WaMetricValue;
  };
  campaigns: Array<{
    id: string;
    name: string;
    category: string;
    submitted: number;
    delivered: number;
    read: number;
    failed: number;
    clicks: number;
    visits: number;
    orders: number;
    revenue: number;
    cost: number;
    currency: string;
  }>;
  costs: {
    available: boolean;
    total: number | null;
    currency: string | null;
    byCategory: Array<{ category: string; cost: number }> | null;
    campaignCost: number | null;
    note: string | null;
  };
};

type WaConnectionInfo = {
  state:
  | 'connected'
  | 'connecting'
  | 'disconnected'
  | 'expired'
  | 'action_required'
  | 'error';
  metaBusinessPortfolio: string | null;
  wabaId: string | null;
  wabaName: string | null;
  phoneNumberId: string | null;
  displayName: string | null;
  phoneNumber: string | null;
  phoneVerified: boolean | null;
  businessProfile: {
    about: string | null;
    address: string | null;
    website: string | null;
    vertical: string | null;
  } | null;
  catalogueName: string | null;
  catalogueId: string | null;
  permissions: Array<{ name: string; granted: boolean }>;
  lastSyncedAt: string | null;
  requiredAction: string | null;
};

type WaHealthInfo = {
  api: {
    status: 'ok' | 'degraded' | 'down';
    lastRequestAt: string | null;
    failedRequests24h: number;
  };
  webhook: {
    status: 'ok' | 'degraded' | 'down';
    lastEventAt: string | null;
    verified: boolean;
  };
  token: {
    status: 'ok' | 'expiring' | 'expired';
    expiresAt: string | null;
  };
  errors: Array<{
    id: string;
    kind: 'api' | 'webhook' | 'rate_limit' | 'permission' | 'sync';
    message: string;
    at: string;
  }>;
};

// ── Direct Orders Types ──────────────────────────────────────────────────────
interface DirectOrdersAnalyticsSummary {
  monthOrders: number;
  monthRevenue: string;
  pendingShipment: number;
  activeCreators: number;
  conversionRate: number;
  bySource: Array<{ source: string; count: number; revenue: string | number | null }>;
  byStatus: Array<{ status: string; count: number }>;
  daily: Array<{ day: string; date: string; orders: number; revenue: string }>;
  customers: { total: number; new30d: number; returning: number };
  marketing: { adSpend: string; attributedRevenue: string; roas: number };
  fulfillment: { delivered: number; shipped: number; cancelled: number; returned: number };
}

interface DirectOrdersFinanceSummary {
  grossRevenue: string;
  refunds: string;
  creatorCommissions: string;
  withholdingTax: string;
  expenses: string;
  advertisingSpend: string;
  netRevenue: string;
}

interface DirectOrdersHealthSummary {
  integrations: Array<{
    key: string;
    name: string;
    status: string;
    accountName: string;
    lastSyncAt: string | null;
    error: string;
    warnings: number;
    syncFailures: number;
  }>;
}

interface AnalyticsDataMap {
  traffic?: AnalyticsTrafficResponse;
  sales?: AnalyticsSalesResponse;
  customers?: AnalyticsCustomersResponse;
  products?: AnalyticsProductsResponse;
  channels?: AnalyticsChannelsResponse;
}

// ── Constants ────────────────────────────────────────────────────────────────
const VALID_TABS: PageTab[] = [
  'traffic',
  'sales',
  'customers',
  'products',
  'channels',
  'pos',
  'social',
  'whatsapp',
  'direct_orders',
];

const PRODUCT_STATUS_STYLES: Record<AnalyticsProductStatus, string> = {
  best: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  low: 'bg-amber-50 text-amber-700 border-amber-100',
  out: 'bg-red-50 text-red-600 border-red-100',
  abandoned: 'bg-slate-50 text-slate-600 border-slate-200',
};

const PRODUCT_STATUS_LABELS: Record<AnalyticsProductStatus, string> = {
  best: 'Best Seller',
  low: 'Low Performer',
  out: 'Out of Stock',
  abandoned: 'Abandoned',
};

const CHANNEL_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Website: FaGlobe,
  WhatsApp: FaWhatsapp,
  Instagram: FaInstagram,
  Facebook: FaFacebook,
  TikTok: FaTiktok,
  YouTube: FaYoutube,
  Other: Target,
};

const SOCIAL_PLATFORMS: { id: SocialPlatformId; label: string; color: string }[] = [
  { id: 'youtube', label: 'YouTube', color: '#dc2626' },
  { id: 'facebook', label: 'Facebook', color: '#2563eb' },
  { id: 'instagram', label: 'Instagram', color: '#ec4899' },
  { id: 'tiktok', label: 'TikTok', color: '#0f172a' },
];

const SOCIAL_PLATFORM_LABEL: Record<SocialPlatformId, string> = {
  youtube: 'YouTube',
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

const SOCIAL_PLATFORM_META: Record<SocialPlatformId, { icon: IconType; color: string }> = {
  youtube: { icon: FaYoutube, color: 'text-red-600' },
  facebook: { icon: FaFacebook, color: 'text-blue-600' },
  instagram: { icon: FaInstagram, color: 'text-pink-600' },
  tiktok: { icon: FaTiktok, color: 'text-slate-900' },
};

const SOCIAL_DATE_RANGES: { id: SocialDateRangeId; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 days' },
  { id: 'last_30_days', label: 'Last 30 days' },
  { id: 'last_90_days', label: 'Last 90 days' },
  { id: 'this_month', label: 'This month' },
  { id: 'previous_month', label: 'Previous month' },
  { id: 'custom', label: 'Custom range' },
];

const SOCIAL_CONTENT_TYPES: { id: SocialContentType; label: string }[] = [
  { id: 'all', label: 'All content' },
  { id: 'video', label: 'Video' },
  { id: 'post', label: 'Post' },
  { id: 'reel', label: 'Reel' },
  { id: 'story', label: 'Story' },
  { id: 'short', label: 'Short' },
];

const SOCIAL_SUBTABS: { id: SocialSubTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'audience', label: 'Audience' },
  { id: 'content', label: 'Content' },
  { id: 'commerce', label: 'Social commerce' },
  { id: 'revenue', label: 'Revenue attribution' },
  { id: 'campaigns', label: 'Campaigns' },
  { id: 'products', label: 'Products' },
  { id: 'reports', label: 'Reports & sync' },
];

const SOCIAL_REPORT_DEFINITIONS: { id: string; title: string; description: string }[] = [
  {
    id: 'social_overview',
    title: 'Social media overview',
    description: 'Followers, reach, impressions, views and engagement across all platforms.',
  },
  {
    id: 'platform_comparison',
    title: 'Platform comparison',
    description: 'Side-by-side platform performance with metric availability notes.',
  },
  {
    id: 'audience_growth',
    title: 'Audience growth',
    description: 'Follower growth per platform for the selected period.',
  },
  {
    id: 'content_performance',
    title: 'Content performance',
    description: 'Every tracked piece of content with engagement and attribution.',
  },
  {
    id: 'campaign_performance',
    title: 'Campaign performance',
    description: 'Organic and paid campaign metrics including ROAS where valid.',
  },
  {
    id: 'social_commerce',
    title: 'Social commerce',
    description: 'Funnel from social clicks to completed purchase.',
  },
  {
    id: 'revenue_attribution',
    title: 'Revenue attribution',
    description: 'Attributed revenue by platform, campaign, content and UTM.',
  },
  {
    id: 'product_performance',
    title: 'Product performance',
    description: 'Products receiving social traffic with conversion metrics.',
  },
];

const WA_SUBTABS: Array<{ key: WaSubTab; label: string; icon: IconType }> = [
  { key: 'analytics', label: 'Analytics', icon: FiBarChart2 },
  { key: 'connection', label: 'Connection & settings', icon: FiSettings },
  { key: 'health', label: 'API & webhook health', icon: FiActivity },
];

const WA_PERIODS: Array<{ value: WaPeriod; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom range' },
];

// ── Formatters & Helpers ─────────────────────────────────────────────────────
const formatKES = (val: number | string | null | undefined, currency = 'KES') => {
  if (val == null || val === '') return '—';
  const n = typeof val === 'string' ? Number(val) : val;
  if (Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(n);
};

const formatCurrencyDecimals = (val: number | string | null | undefined, currency = 'KES') => {
  if (val == null || val === '') return '—';
  const n = typeof val === 'string' ? Number(val) : val;
  if (Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(n);
};

const formatNum = (val: number | null | undefined) => {
  if (val == null || Number.isNaN(val)) return '—';
  return new Intl.NumberFormat('en-KE').format(val);
};

const formatCompactNum = (n: number | null | undefined): string => {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
};

const formatPct = (val: number | null | undefined) => {
  if (val == null || Number.isNaN(val)) return '—';
  return `${(val * 100).toFixed(1)}%`;
};

const formatPercentRaw = (v: number | null | undefined, digits = 1): string => {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  return `${v.toFixed(digits)}%`;
};

function formatRelative(iso: string | null): string {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const diff = Math.max(0, Date.now() - then);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return '—';
  }
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return '—';
  }
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toISODate(d);
}

function startOfMonth(d: Date): Date {
  const x = new Date(d);
  x.setDate(1);
  return x;
}

function startOfPrevMonth(d: Date): Date {
  const x = new Date(d);
  x.setDate(1);
  x.setMonth(x.getMonth() - 1);
  return x;
}

function endOfPrevMonth(d: Date): Date {
  const x = new Date(d);
  x.setDate(0);
  return x;
}

function computePosRange(r: PosUiRange): { from: string; to: string } {
  const now = new Date();
  switch (r) {
    case 'today':
      return { from: toISODate(now), to: toISODate(now) };
    case 'yesterday': {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return { from: toISODate(y), to: toISODate(y) };
    }
    case '7d':
      return { from: daysAgoISO(6), to: toISODate(now) };
    case '30d':
      return { from: daysAgoISO(29), to: toISODate(now) };
    case '90d':
      return { from: daysAgoISO(89), to: toISODate(now) };
    case 'year':
      return { from: toISODate(new Date(now.getFullYear(), 0, 1)), to: toISODate(now) };
    case 'this_month':
      return { from: toISODate(startOfMonth(now)), to: toISODate(now) };
    case 'prev_month':
      return { from: toISODate(startOfPrevMonth(now)), to: toISODate(endOfPrevMonth(now)) };
    default:
      return { from: daysAgoISO(6), to: toISODate(now) };
  }
}

function mapGlobalToPosRange(range: AnalyticsRange): PosUiRange {
  switch (range) {
    case '7days':
      return '7d';
    case '30days':
      return '30d';
    case '90days':
      return '90d';
    case 'year':
      return 'year';
  }
}

function mapGlobalToSocialRange(range: AnalyticsRange): SocialDateRangeId {
  switch (range) {
    case '7days':
      return 'last_7_days';
    case '30days':
      return 'last_30_days';
    case '90days':
      return 'last_90_days';
    case 'year':
      return 'last_90_days';
  }
}

function mapGlobalToWaPeriod(range: AnalyticsRange): WaPeriod {
  switch (range) {
    case '7days':
      return '7d';
    case '30days':
      return '30d';
    case '90days':
    case 'year':
      return '90d';
  }
}

function posRangeLabelOf(r: PosUiRange, from: string, to: string): string {
  switch (r) {
    case 'today':
      return 'Today';
    case 'yesterday':
      return 'Yesterday';
    case '7d':
      return 'Last 7 days';
    case '30d':
      return 'Last 30 days';
    case '90d':
      return 'Last 90 days';
    case 'year':
      return 'Year to date';
    case 'this_month':
      return 'This month';
    case 'prev_month':
      return 'Previous month';
    case 'custom':
      return `${from} → ${to}`;
  }
}

function metricVal(m: SocialMetric | undefined): number | null {
  if (!m || !m.available) return null;
  return m.value;
}

function calcDelta(current: number | null, previous: number | null): number | null {
  if (
    current === null ||
    previous === null ||
    Number.isNaN(current) ||
    Number.isNaN(previous) ||
    previous === 0
  ) {
    return null;
  }
  return ((current - previous) / previous) * 100;
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function rowsToCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) lines.push(row.map(csvEscape).join(','));
  return lines.join('\n');
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const DEFAULT_POS_FILTERS: PosFilters = (() => {
  const r = computePosRange('7d');
  return {
    range: '7d',
    from: r.from,
    to: r.to,
    cashierId: 'all',
    paymentMethod: 'all',
    productId: 'all',
    categoryId: 'all',
  };
})();

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-2 gap-2 text-[13px] text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading analytics…</span>
        </div>
      }
    >
      <AnalyticsPageInner />
    </Suspense>
  );
}

function AnalyticsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawTabParam = searchParams.get('tab');
  const rawSubParam = searchParams.get('subtab');

  const resolvedInitial = useMemo<{ tab: PageTab; waSub: WaSubTab }>(() => {
    if (rawTabParam === 'connection' || rawTabParam === 'catalogue') {
      return { tab: 'whatsapp', waSub: 'connection' };
    }
    if (rawTabParam === 'health') {
      return { tab: 'whatsapp', waSub: 'health' };
    }
    if (rawTabParam && (VALID_TABS as string[]).includes(rawTabParam)) {
      const sub: WaSubTab =
        rawSubParam === 'connection' || rawSubParam === 'health' ? rawSubParam : 'analytics';
      return { tab: rawTabParam as PageTab, waSub: sub };
    }
    return { tab: 'traffic', waSub: 'analytics' };
  }, [rawTabParam, rawSubParam]);

  const [refreshTick, setRefreshTick] = useState(0);
  const [dateRange, setDateRange] = useState<AnalyticsRange>('7days');
  const [areaMetric, setAreaMetric] = useState<AreaMetric>('sessions');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PageTab>(resolvedInitial.tab);

  useEffect(() => {
    setActiveTab(resolvedInitial.tab);
    setWaSubTab(resolvedInitial.waSub);
  }, [resolvedInitial]);

  // ── Core Store Analytics State ─────────────────────────────────────────────
  const [reportData, setReportData] = useState<AnalyticsDataMap>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCartDay, setSelectedCartDay] = useState<string | null>(null);
  const [cartModalOpen, setCartModalOpen] = useState(false);
  const [selectedProductPerf, setSelectedProductPerf] = useState<AnalyticsProductPerfRow | null>(null);

  // ── POS Analytics State ────────────────────────────────────────────────────
  const [posFilters, setPosFilters] = useState<PosFilters>(DEFAULT_POS_FILTERS);
  const [posData, setPosData] = useState<PosAnalyticsResponse | null>(null);
  const [posLoading, setPosLoading] = useState(false);
  const [posError, setPosError] = useState<string | null>(null);
  const [showPosFilters, setShowPosFilters] = useState(false);
  const [posRangeOpen, setPosRangeOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(DEFAULT_POS_FILTERS.from);
  const [customTo, setCustomTo] = useState(DEFAULT_POS_FILTERS.to);
  const [posTrendView, setPosTrendView] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [posProductView, setPosProductView] = useState<'qty' | 'revenue' | 'slow' | 'low'>('qty');

  // ── Social Analytics State ─────────────────────────────────────────────────
  const [socialDateRange, setSocialDateRange] = useState<SocialDateRangeId>('last_30_days');
  const [socialCustomStart, setSocialCustomStart] = useState('');
  const [socialCustomEnd, setSocialCustomEnd] = useState('');
  const [socialPlatform, setSocialPlatform] = useState<'all' | SocialPlatformId>('all');
  const [socialAccount, setSocialAccount] = useState<'all' | string>('all');
  const [socialCampaign, setSocialCampaign] = useState<'all' | string>('all');
  const [socialContentType, setSocialContentType] = useState<SocialContentType>('all');
  const [socialCompare, setSocialCompare] = useState(true);
  const [socialSubTab, setSocialSubTab] = useState<SocialSubTab>('overview');
  const [socialSortCol, setSocialSortCol] = useState<keyof SocialContentRow>('views');
  const [socialSortDir, setSocialSortDir] = useState<'asc' | 'desc'>('desc');
  const [socialProductSort, setSocialProductSort] = useState<'views' | 'orders' | 'revenue'>('revenue');
  const [socialData, setSocialData] = useState<SocialAnalyticsPayload | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);

  // ── WhatsApp Analytics State ───────────────────────────────────────────────
  const [waSubTab, setWaSubTab] = useState<WaSubTab>(resolvedInitial.waSub);
  const [waPeriod, setWaPeriod] = useState<WaPeriod>('30d');
  const [waPeriodOpen, setWaPeriodOpen] = useState(false);
  const [waCustomFrom, setWaCustomFrom] = useState('');
  const [waCustomTo, setWaCustomTo] = useState('');
  const [waData, setWaData] = useState<WaAnalyticsData | null>(null);
  const [waConn, setWaConn] = useState<WaConnectionInfo | null>(null);
  const [waHealth, setWaHealth] = useState<WaHealthInfo | null>(null);
  const [waLoading, setWaLoading] = useState(false);
  const [waError, setWaError] = useState<string | null>(null);
  const [waConnecting, setWaConnecting] = useState(false);
  const [waDisconnecting, setWaDisconnecting] = useState(false);
  const [waReauthing, setWaReauthing] = useState(false);

  // ── Direct Orders Analytics State ──────────────────────────────────────────
  const [doSummary, setDoSummary] = useState<DirectOrdersAnalyticsSummary | null>(null);
  const [doFinance, setDoFinance] = useState<DirectOrdersFinanceSummary | null>(null);
  const [doHealth, setDoHealth] = useState<DirectOrdersHealthSummary | null>(null);
  const [doLoading, setDoLoading] = useState(false);
  const [doError, setDoError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  }, []);

  // ── Load Core Store Analytics Tabs ─────────────────────────────────────────
  useEffect(() => {
    if (
      activeTab === 'pos' ||
      activeTab === 'social' ||
      activeTab === 'whatsapp' ||
      activeTab === 'direct_orders'
    ) {
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    const query: AnalyticsQuery = { range: dateRange };

    const load = async () => {
      try {
        switch (activeTab) {
          case 'traffic': {
            const data = await adminApi.analytics.traffic(query, controller.signal);
            if (!controller.signal.aborted) setReportData((p) => ({ ...p, traffic: data }));
            break;
          }
          case 'sales': {
            const data = await adminApi.analytics.sales(query, controller.signal);
            if (!controller.signal.aborted) setReportData((p) => ({ ...p, sales: data }));
            break;
          }
          case 'customers': {
            const data = await adminApi.analytics.customers(query, controller.signal);
            if (!controller.signal.aborted) setReportData((p) => ({ ...p, customers: data }));
            break;
          }
          case 'products': {
            const data = await adminApi.analytics.products(query, controller.signal);
            if (!controller.signal.aborted) setReportData((p) => ({ ...p, products: data }));
            break;
          }
          case 'channels': {
            const data = await adminApi.analytics.channels(query, controller.signal);
            if (!controller.signal.aborted) setReportData((p) => ({ ...p, channels: data }));
            break;
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, [activeTab, dateRange, refreshTick]);

  // ── Load POS Analytics Tab ─────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'pos') return;
    if (!posFilters.from || !posFilters.to) return;

    const controller = new AbortController();
    setPosLoading(true);
    setPosError(null);

    const loadPos = async () => {
      try {
        const query: Record<string, unknown> = {
          from: posFilters.from,
          to: posFilters.to,
          cashierId: posFilters.cashierId === 'all' ? undefined : posFilters.cashierId,
          paymentMethod: posFilters.paymentMethod === 'all' ? undefined : posFilters.paymentMethod,
          productId: posFilters.productId === 'all' ? undefined : posFilters.productId,
          categoryId: posFilters.categoryId === 'all' ? undefined : posFilters.categoryId,
          channel: 'walk_in',
        };
        const res = (await adminApi.pos.analytics.get(query, controller.signal)) as PosAnalyticsResponse;
        if (!controller.signal.aborted) setPosData(res);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return;
        setPosError(err instanceof Error ? err.message : 'Could not load POS analytics.');
        setPosData(null);
      } finally {
        if (!controller.signal.aborted) setPosLoading(false);
      }
    };

    void loadPos();
    return () => controller.abort();
  }, [activeTab, posFilters, refreshTick]);

  // ── Load Social Analytics Tab ──────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'social') return;

    const controller = new AbortController();
    setSocialLoading(true);
    setSocialError(null);

    const sp = new URLSearchParams();
    sp.set('range', socialDateRange);
    if (socialDateRange === 'custom' && socialCustomStart) sp.set('start', socialCustomStart);
    if (socialDateRange === 'custom' && socialCustomEnd) sp.set('end', socialCustomEnd);
    if (socialPlatform !== 'all') sp.set('platform', socialPlatform);
    if (socialAccount !== 'all') sp.set('account', socialAccount);
    if (socialCampaign !== 'all') sp.set('campaign', socialCampaign);
    if (socialContentType !== 'all') sp.set('content_type', socialContentType);
    sp.set('compare', String(socialCompare));

    const loadSocial = async () => {
      try {
        const res = await request<SocialAnalyticsPayload>(
          `/api/v1/admin/social/analytics/?${sp.toString()}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setSocialData(res);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return;
        if (err instanceof ApiError) {
          setSocialError(err.message);
        } else {
          setSocialError(err instanceof Error ? err.message : 'Could not load social analytics.');
        }
      } finally {
        if (!controller.signal.aborted) setSocialLoading(false);
      }
    };

    void loadSocial();
    return () => controller.abort();
  }, [
    activeTab,
    socialDateRange,
    socialCustomStart,
    socialCustomEnd,
    socialPlatform,
    socialAccount,
    socialCampaign,
    socialContentType,
    socialCompare,
    refreshTick,
  ]);

  // ── Load WhatsApp Tab ──────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'whatsapp') return;

    const controller = new AbortController();
    setWaLoading(true);
    setWaError(null);

    const loadWa = async () => {
      try {
        if (waSubTab === 'analytics') {
          const res = await adminApi.whatsapp.analytics.dashboard(
            {
              period: waPeriod,
              ...(waPeriod === 'custom' && waCustomFrom ? { from: waCustomFrom } : {}),
              ...(waPeriod === 'custom' && waCustomTo ? { to: waCustomTo } : {}),
            },
            controller.signal,
          );
          if (!controller.signal.aborted) setWaData(res as unknown as WaAnalyticsData);
        } else if (waSubTab === 'connection') {
          const res = await adminApi.whatsapp.connection.status(controller.signal);
          if (!controller.signal.aborted) setWaConn(res as unknown as WaConnectionInfo);
        } else {
          const res = await adminApi.whatsapp.health.get(controller.signal);
          if (!controller.signal.aborted) setWaHealth(res as unknown as WaHealthInfo);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return;
        setWaError(
          err instanceof Error ? err.message : `Could not load WhatsApp ${waSubTab}.`,
        );
      } finally {
        if (!controller.signal.aborted) setWaLoading(false);
      }
    };

    void loadWa();
    return () => controller.abort();
  }, [activeTab, waSubTab, waPeriod, waCustomFrom, waCustomTo, refreshTick]);

  // ── Load Direct Orders Tab ─────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'direct_orders') return;

    const controller = new AbortController();
    setDoLoading(true);
    setDoError(null);

    const loadDirectOrders = async () => {
      try {
        const [summaryRes, financeRes, healthRes] = await Promise.all([
          request<DirectOrdersAnalyticsSummary>(
            '/api/v1/dashboard/direct-orders/analytics/summary/',
            { signal: controller.signal },
          ),
          request<DirectOrdersFinanceSummary>(
            '/api/v1/dashboard/direct-orders/finance/summary/',
            { signal: controller.signal },
          ),
          request<DirectOrdersHealthSummary>(
            '/api/v1/dashboard/direct-orders/health/summary/',
            { signal: controller.signal },
          ),
        ]);
        if (!controller.signal.aborted) {
          setDoSummary(summaryRes);
          setDoFinance(financeRes);
          setDoHealth(healthRes);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return;
        setDoError(
          err instanceof Error ? err.message : 'Could not load Direct Orders analytics.',
        );
      } finally {
        if (!controller.signal.aborted) setDoLoading(false);
      }
    };

    void loadDirectOrders();
    return () => controller.abort();
  }, [activeTab, refreshTick]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleGlobalRangeChange = (next: AnalyticsRange) => {
    setDateRange(next);
    const mappedPos = mapGlobalToPosRange(next);
    const bounds = computePosRange(mappedPos);
    setPosFilters((f) => ({ ...f, range: mappedPos, from: bounds.from, to: bounds.to }));
    setCustomFrom(bounds.from);
    setCustomTo(bounds.to);
    setSocialDateRange(mapGlobalToSocialRange(next));
    setWaPeriod(mapGlobalToWaPeriod(next));
  };

  const handlePosRangePick = (r: PosUiRange) => {
    setPosRangeOpen(false);
    if (r === 'custom') {
      setPosFilters((f) => ({ ...f, range: 'custom' }));
      return;
    }
    const { from, to } = computePosRange(r);
    setPosFilters((f) => ({ ...f, range: r, from, to }));
    setCustomFrom(from);
    setCustomTo(to);
  };

  const applyCustomPosRange = () => {
    if (!customFrom || !customTo) {
      showToast('Select both start and end dates.');
      return;
    }
    setPosFilters((f) => ({ ...f, range: 'custom', from: customFrom, to: customTo }));
    setPosRangeOpen(false);
  };

  const resetPosFilters = () => {
    const mapped = mapGlobalToPosRange(dateRange);
    const bounds = computePosRange(mapped);
    setPosFilters({
      range: mapped,
      from: bounds.from,
      to: bounds.to,
      cashierId: 'all',
      paymentMethod: 'all',
      productId: 'all',
      categoryId: 'all',
    });
    setCustomFrom(bounds.from);
    setCustomTo(bounds.to);
  };

  const handleRefresh = async () => {
    if (
      activeTab === 'pos' ||
      activeTab === 'social' ||
      activeTab === 'whatsapp' ||
      activeTab === 'direct_orders'
    ) {
      setRefreshTick((t) => t + 1);
      showToast(`Refreshed ${activeTab.replace('_', ' ').toUpperCase()} analytics`);
      return;
    }
    try {
      await adminApi.analytics.refreshCache({ tab: activeTab });
      setRefreshTick((t) => t + 1);
      showToast(`Refreshed ${activeTab.toUpperCase()} analytics`);
    } catch {
      showToast(`Refresh failed for ${activeTab.toUpperCase()}`);
    }
  };

  const handleWaConnect = async () => {
    setWaConnecting(true);
    setWaError(null);
    try {
      const json = await adminApi.whatsapp.connection.connect();
      window.location.href = json.onboardingUrl;
    } catch {
      setWaError('Could not start the connection flow.');
    } finally {
      setWaConnecting(false);
    }
  };

  const handleWaReauth = async () => {
    setWaReauthing(true);
    setWaError(null);
    try {
      const json = await adminApi.whatsapp.connection.reauth();
      window.location.href = json.onboardingUrl;
    } catch {
      setWaError('Could not start reauthorization.');
    } finally {
      setWaReauthing(false);
    }
  };

  const handleWaDisconnect = async () => {
    if (!waConn) return;
    if (
      !window.confirm(
        'Disconnect WhatsApp Business? Messaging and commerce features will stop until reconnected.',
      )
    ) {
      return;
    }
    setWaDisconnecting(true);
    setWaError(null);
    try {
      await adminApi.whatsapp.connection.disconnect();
      setRefreshTick((t) => t + 1);
      showToast('WhatsApp Business disconnected.');
    } catch {
      setWaError('Could not disconnect.');
    } finally {
      setWaDisconnecting(false);
    }
  };

  // ── Social Computed Memos ──────────────────────────────────────────────────
  const socialAccountOptions = useMemo(() => {
    if (!socialData) return [];
    const list = socialData.accounts || [];
    if (socialPlatform === 'all') return list;
    return list.filter((a) => a.platform === socialPlatform);
  }, [socialData, socialPlatform]);

  const socialCampaignOptions = useMemo(() => {
    if (!socialData) return [];
    return (socialData.campaigns || []).filter(
      (c) =>
        (socialPlatform === 'all' || c.platform === socialPlatform) &&
        (socialAccount === 'all' ||
          (socialData.accounts || []).some(
            (a) => a.id === socialAccount && a.platform === c.platform,
          )),
    );
  }, [socialData, socialPlatform, socialAccount]);

  const socialFilteredContent = useMemo(() => {
    if (!socialData) return [];
    let rows = (socialData.content || []).slice();
    if (socialPlatform !== 'all') rows = rows.filter((r) => r.platform === socialPlatform);
    if (socialContentType !== 'all') rows = rows.filter((r) => r.content_type === socialContentType);
    if (socialCampaign !== 'all') {
      rows = rows.filter((r) => !r.campaign_id || r.campaign_id === socialCampaign);
    }
    rows.sort((a, b) => {
      const av = metricVal(a[socialSortCol] as unknown as SocialMetric) ?? 0;
      const bv = metricVal(b[socialSortCol] as unknown as SocialMetric) ?? 0;
      return socialSortDir === 'asc' ? av - bv : bv - av;
    });
    return rows;
  }, [socialData, socialPlatform, socialContentType, socialCampaign, socialSortCol, socialSortDir]);

  const socialSortedProducts = useMemo(() => {
    if (!socialData) return [];
    const rows = (socialData.products || []).slice();
    rows.sort((a, b) => {
      if (socialProductSort === 'views') return b.product_views - a.product_views;
      if (socialProductSort === 'orders') return b.orders - a.orders;
      return b.attributed_revenue - a.attributed_revenue;
    });
    return rows;
  }, [socialData, socialProductSort]);

  const socialVisibleSummaries = useMemo(() => {
    if (!socialData) return [];
    const list = socialData.platform_summaries || [];
    if (socialPlatform === 'all') return list;
    return list.filter((s) => s.platform === socialPlatform);
  }, [socialData, socialPlatform]);

  const socialTotals = useMemo(() => {
    const empty = {
      followers: null as number | null,
      followersPrev: null as number | null,
      reach: null as number | null,
      reachPrev: null as number | null,
      impressions: null as number | null,
      impressionsPrev: null as number | null,
      views: null as number | null,
      viewsPrev: null as number | null,
      engagement: null as number | null,
      engagementPrev: null as number | null,
      engagement_rate: null as number | null,
      engagement_ratePrev: null as number | null,
      link_clicks: null as number | null,
      link_clicksPrev: null as number | null,
      profile_visits: null as number | null,
      profile_visitsPrev: null as number | null,
      published: null as number | null,
      publishedPrev: null as number | null,
    };
    if (!socialData) return empty;
    const sum = (sel: (s: SocialPlatformSummary) => SocialMetric | undefined) => {
      let cur: number | null = 0;
      let prev: number | null = 0;
      let anyAvailable = false;
      for (const s of socialVisibleSummaries) {
        const m = sel(s);
        if (!m || !m.available) continue;
        anyAvailable = true;
        if (m.value === null) cur = null;
        else if (cur !== null) cur += m.value;
        if (m.previous === null) prev = null;
        else if (prev !== null) prev += m.previous;
      }
      if (!anyAvailable) return { cur: null, prev: null };
      return { cur, prev };
    };

    const followers = sum((s) => s.followers);
    const reach = sum((s) => s.reach);
    const impressions = sum((s) => s.impressions);
    const views = sum((s) => s.views);
    const engagement = sum((s) => s.engagement);
    const linkClicks = sum((s) => s.link_clicks);
    const profileVisits = sum((s) => s.profile_visits);
    const published = sum((s) => s.published_content);

    const engRateCur =
      engagement.cur !== null && reach.cur ? (engagement.cur / reach.cur) * 100 : null;
    const engRatePrev =
      engagement.prev !== null && reach.prev ? (engagement.prev / reach.prev) * 100 : null;

    return {
      followers: followers.cur,
      followersPrev: followers.prev,
      reach: reach.cur,
      reachPrev: reach.prev,
      impressions: impressions.cur,
      impressionsPrev: impressions.prev,
      views: views.cur,
      viewsPrev: views.prev,
      engagement: engagement.cur,
      engagementPrev: engagement.prev,
      engagement_rate: engRateCur,
      engagement_ratePrev: engRatePrev,
      link_clicks: linkClicks.cur,
      link_clicksPrev: linkClicks.prev,
      profile_visits: profileVisits.cur,
      profile_visitsPrev: profileVisits.prev,
      published: published.cur,
      publishedPrev: published.prev,
    };
  }, [socialData, socialVisibleSummaries]);

  const toggleSocialSort = (col: keyof SocialContentRow) => {
    if (socialSortCol === col) {
      setSocialSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSocialSortCol(col);
      setSocialSortDir('desc');
    }
  };

  const handleSocialExport = (reportId: string) => {
    if (!socialData) return;
    if (reportId === 'social_overview') {
      const headers = [
        'Platform',
        'Followers',
        'Reach',
        'Impressions',
        'Views',
        'Engagement',
        'Engagement rate %',
        'Link clicks',
        'Profile visits',
        'Published content',
        'Unavailable metrics',
      ];
      const rows = socialVisibleSummaries.map((s) => [
        SOCIAL_PLATFORM_LABEL[s.platform],
        metricVal(s.followers),
        metricVal(s.reach),
        metricVal(s.impressions),
        metricVal(s.views),
        metricVal(s.engagement),
        metricVal(s.engagement_rate),
        metricVal(s.link_clicks),
        metricVal(s.profile_visits),
        metricVal(s.published_content),
        s.unavailable.join('; '),
      ]);
      downloadCsv(`social-overview-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'platform_comparison') {
      const headers = [
        'Platform',
        'Account',
        'Followers',
        'Reach',
        'Impressions',
        'Views',
        'Engagement',
        'Engagement rate %',
        'Link clicks',
        'Profile visits',
        'Published content',
        'Sync status',
        'Last synced',
      ];
      const rows = (socialData.accounts || []).map((a) => {
        const summary = (socialData.platform_summaries || []).find(
          (s) => s.platform === a.platform,
        );
        return [
          SOCIAL_PLATFORM_LABEL[a.platform],
          a.handle,
          summary ? metricVal(summary.followers) : null,
          summary ? metricVal(summary.reach) : null,
          summary ? metricVal(summary.impressions) : null,
          summary ? metricVal(summary.views) : null,
          summary ? metricVal(summary.engagement) : null,
          summary ? metricVal(summary.engagement_rate) : null,
          summary ? metricVal(summary.link_clicks) : null,
          summary ? metricVal(summary.profile_visits) : null,
          summary ? metricVal(summary.published_content) : null,
          a.sync_status,
          a.last_synced_at ?? '',
        ];
      });
      downloadCsv(`platform-comparison-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'audience_growth') {
      const headers = ['Date', ...SOCIAL_PLATFORMS.map((p) => p.label)];
      const rows = (socialData.audience_growth || []).map((pt) => [
        pt.date,
        ...SOCIAL_PLATFORMS.map((p) => (typeof pt[p.id] === 'number' ? (pt[p.id] as number) : null)),
      ]);
      downloadCsv(`audience-growth-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'content_performance') {
      const headers = [
        'Title',
        'Platform',
        'Account',
        'Content type',
        'Published',
        'Views',
        'Reach',
        'Impressions',
        'Likes',
        'Comments',
        'Shares',
        'Saves',
        'Engagement rate %',
        'Link clicks',
        'Attributed orders',
        'Attributed revenue',
      ];
      const rows = socialFilteredContent.map((r) => [
        r.title,
        SOCIAL_PLATFORM_LABEL[r.platform],
        r.account_handle,
        r.content_type,
        r.published_at,
        metricVal(r.views),
        metricVal(r.reach),
        metricVal(r.impressions),
        metricVal(r.likes),
        metricVal(r.comments),
        metricVal(r.shares),
        metricVal(r.saves),
        metricVal(r.engagement_rate),
        metricVal(r.link_clicks),
        metricVal(r.attributed_orders),
        metricVal(r.attributed_revenue),
      ]);
      downloadCsv(`content-performance-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'campaign_performance') {
      const headers = [
        'Campaign',
        'Platform',
        'Type',
        'Reach',
        'Impressions',
        'Views',
        'Engagement',
        'Clicks',
        'Website visits',
        'Orders',
        'Attributed revenue',
        'Spend',
        'ROAS',
      ];
      const rows = (socialData.campaigns || []).map((c) => [
        c.name,
        SOCIAL_PLATFORM_LABEL[c.platform],
        c.type,
        metricVal(c.reach),
        metricVal(c.impressions),
        metricVal(c.views),
        metricVal(c.engagement),
        metricVal(c.clicks),
        metricVal(c.website_visits),
        metricVal(c.orders),
        metricVal(c.attributed_revenue),
        c.spend,
        c.roas,
      ]);
      downloadCsv(`campaign-performance-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'social_commerce') {
      const headers = ['Stage', 'Value', 'Definition'];
      const rows = (socialData.funnel || []).map((f) => [f.label, f.value, f.definition]);
      downloadCsv(`social-commerce-funnel-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'revenue_attribution') {
      const headers = [
        'Segment',
        'Visits',
        'Assisted orders',
        'Attributed orders',
        'Attributed revenue',
        'Direct orders',
        'Unattributed orders',
      ];
      const rows = (socialData.revenue_breakdown || []).map((r) => [
        r.label,
        r.visits,
        r.assisted_orders,
        r.attributed_orders,
        r.attributed_revenue,
        r.direct_orders,
        r.unattributed_orders,
      ]);
      downloadCsv(`revenue-attribution-${Date.now()}.csv`, rowsToCsv(headers, rows));
    } else if (reportId === 'product_performance') {
      const headers = [
        'Product',
        'SKU',
        'Product views',
        'Clicks',
        'Add to cart',
        'Orders',
        'Units sold',
        'Attributed revenue',
        'Conversion rate %',
      ];
      const rows = socialSortedProducts.map((p) => [
        p.name,
        p.sku,
        p.product_views,
        p.clicks,
        p.add_to_cart,
        p.orders,
        p.units_sold,
        p.attributed_revenue,
        p.conversion_rate,
      ]);
      downloadCsv(`product-performance-${Date.now()}.csv`, rowsToCsv(headers, rows));
    }
    showToast('Social report exported.');
  };

  // ── Global CSV Export ──────────────────────────────────────────────────────
  const handleExportCsv = () => {
    if (activeTab === 'social') {
      if (!socialData) {
        showToast('No social analytics data to export');
        return;
      }
      handleSocialExport('social_overview');
      return;
    }

    if (activeTab === 'whatsapp') {
      if (!waData) {
        showToast('No WhatsApp analytics data to export');
        return;
      }
      const headers = ['Metric', 'Value', 'Previous'];
      const entries: Array<[string, WaMetricValue]> = [
        ['Messages sent', waData.overview.sent],
        ['Delivered', waData.overview.delivered],
        ['Read', waData.overview.read],
        ['Failed', waData.overview.failed],
        ['Incoming', waData.overview.incoming],
        ['Active conversations', waData.overview.activeConversations],
        ['Unanswered', waData.overview.unanswered],
        ['New contacts', waData.overview.newContacts],
        ['Avg response time (s)', waData.overview.avgResponseTimeSeconds],
        ['Referred visits', waData.commerce.referredVisits],
        ['Attributed orders', waData.commerce.attributedOrders],
        ['Attributed revenue', waData.commerce.attributedRevenue],
      ];
      downloadCsv(
        `whatsapp-analytics-${waPeriod}.csv`,
        rowsToCsv(
          headers,
          entries.map(([lbl, m]) => [lbl, m.available ? m.value : null, m.previous]),
        ),
      );
      showToast('Exported WhatsApp CSV');
      return;
    }

    if (activeTab === 'direct_orders') {
      if (!doSummary && !doFinance) {
        showToast('No Direct Orders analytics data to export');
        return;
      }
      const pairs: Array<[string, string | number | null | undefined]> = [
        ['Month Orders', doSummary?.monthOrders],
        ['Month Revenue', doSummary?.monthRevenue],
        ['Pending Shipment', doSummary?.pendingShipment],
        ['Active Creators', doSummary?.activeCreators],
        ['Conversion Rate (%)', doSummary?.conversionRate],
        ['Total Customers', doSummary?.customers?.total],
        ['New Customers (30d)', doSummary?.customers?.new30d],
        ['Returning Customers', doSummary?.customers?.returning],
        ['Ad Spend', doSummary?.marketing?.adSpend],
        ['Attributed Revenue', doSummary?.marketing?.attributedRevenue],
        ['ROAS', doSummary?.marketing?.roas],
        ['Gross Revenue', doFinance?.grossRevenue],
        ['Refunds', doFinance?.refunds],
        ['Creator Commissions', doFinance?.creatorCommissions],
        ['Withholding Tax', doFinance?.withholdingTax],
        ['Expenses', doFinance?.expenses],
        ['Net Revenue', doFinance?.netRevenue],
      ];
      downloadCsv(
        `direct-orders-analytics-${toISODate(new Date())}.csv`,
        rowsToCsv(['Metric', 'Value'], pairs.map(([k, v]) => [k, v])),
      );
      showToast('Exported Direct Orders CSV');
      return;
    }

    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: string[] = [];

    if (activeTab === 'traffic' && reportData.traffic) {
      rows.push('Metric,Value,Delta');
      for (const k of reportData.traffic.kpis ?? []) {
        rows.push([esc(k.label), esc(k.value), esc(k.delta)].join(','));
      }
    } else if (activeTab === 'sales' && reportData.sales) {
      rows.push('Date,Gross,Net,Refunds');
      for (const p of reportData.sales.trend ?? []) {
        rows.push([esc(p.date), esc(p.gross), esc(p.net), esc(p.refunds)].join(','));
      }
    } else if (activeTab === 'customers' && reportData.customers) {
      rows.push('Customer,Email,Tier,Orders,Lifetime Spend');
      for (const c of reportData.customers.top_customers ?? []) {
        rows.push([esc(c.name), esc(c.email), esc(c.tier), esc(c.orders), esc(c.spent)].join(','));
      }
    } else if (activeTab === 'products' && reportData.products) {
      rows.push('Product,SKU,Views,Purchases,Revenue,Stock,Conversion');
      for (const r of reportData.products.rows ?? []) {
        rows.push(
          [
            esc(r.name),
            esc(r.sku),
            esc(r.views),
            esc(r.purchases),
            esc(r.revenue),
            esc(r.stock),
            esc(r.conversion),
          ].join(','),
        );
      }
    } else if (activeTab === 'channels' && reportData.channels) {
      rows.push('Channel,Share %,Visitors,Orders,Revenue,Conversion');
      for (const ch of reportData.channels.channels ?? []) {
        rows.push(
          [
            esc(ch.name),
            esc(ch.share),
            esc(ch.visitors),
            esc(ch.orders),
            esc(ch.revenue),
            esc(ch.convRate),
          ].join(','),
        );
      }
    } else if (activeTab === 'pos' && posData) {
      const pairs: Array<[string, string | number]> = [
        ['Range', `${posFilters.from} → ${posFilters.to}`],
        ['Channel', 'walk_in'],
        ['Gross revenue', posData.overview.grossRevenue],
        ['Completed transactions', posData.overview.completedCount],
        ['Products sold', posData.overview.totalProductsSold],
        ['Average transaction value', posData.overview.avgTransactionValue],
        ['Average items per transaction', posData.overview.avgItemsPerTransaction],
        ['Discounts', posData.overview.totalDiscounts],
        ['Refunds', posData.overview.totalRefunds],
        ['Net sales', posData.overview.netSales],
        ['Pending amount', posData.overview.pendingAmount],
        ['Failed amount', posData.overview.failedAmount],
        ['Cash revenue', posData.payment.cash.revenue],
        ['M-Pesa revenue', posData.payment.mpesa.revenue],
      ];
      rows.push('Metric,Value');
      for (const [m, v] of pairs) {
        rows.push([esc(m), esc(v)].join(','));
      }
    }

    if (rows.length === 0) {
      showToast('No analytics data to export');
      return;
    }

    downloadCsv(
      activeTab === 'pos'
        ? `pos-analytics-${posFilters.from}-${posFilters.to}.csv`
        : `analytics-${activeTab}-${dateRange}.csv`,
      rows.join('\n'),
    );
    showToast(`Exported ${activeTab.toUpperCase()} CSV`);
  };

  // ── Core Store Slices ──────────────────────────────────────────────────────
  const traffic = reportData.traffic;
  const sales = reportData.sales;
  const customers = reportData.customers;
  const products = reportData.products;
  const channels = reportData.channels;

  const kpis: AnalyticsKpi[] = traffic?.kpis ?? [];
  const sessionsTimeline: AnalyticsSessionsPoint[] = traffic?.sessions_timeline ?? [];
  const trafficSources: AnalyticsSource[] = traffic?.sources ?? [];
  const funnelStages: AnalyticsFunnelStage[] = traffic?.funnel ?? [];
  const devicesData: AnalyticsDevice[] = traffic?.devices ?? [];
  const counties: AnalyticsCounty[] = traffic?.counties ?? [];
  const abandonedCarts: AnalyticsAbandonedCart[] = traffic?.abandoned_carts ?? [];
  const abandonedTrend = traffic?.abandoned_trend ?? [];

  const cartAbandonmentRate = traffic?.cart_abandonment?.rate ?? 0;
  const cartPotentialLost = traffic?.cart_abandonment?.potential_lost ?? 0;

  const filteredCarts = selectedCartDay
    ? abandonedCarts.filter((c) => c.date === selectedCartDay)
    : abandonedCarts;

  // ── POS Memos ──────────────────────────────────────────────────────────────
  const posOverview = posData?.overview;
  const posSeries = posData?.series;
  const posPayment = posData?.payment;
  const posProfitability = posData?.profitability;
  const posRangeLabel = posRangeLabelOf(posFilters.range, posFilters.from, posFilters.to);

  const posPaymentBarData = useMemo(() => {
    if (!posPayment) return [];
    return [
      { label: 'Cash', value: posPayment.cash.revenue, color: '#172554', count: posPayment.cash.count },
      { label: 'M-Pesa', value: posPayment.mpesa.revenue, color: '#10b981', count: posPayment.mpesa.count },
    ];
  }, [posPayment]);

  const posActiveTrend = posSeries ? posSeries[posTrendView] : [];

  const posProductRows: PosProductPerf[] = useMemo(() => {
    if (!posData) return [];
    switch (posProductView) {
      case 'qty':
        return posData.products.bestByQuantity;
      case 'revenue':
        return posData.products.bestByRevenue;
      case 'slow':
        return posData.products.slowMoving;
      case 'low':
        return posData.products.lowStock;
    }
  }, [posData, posProductView]);

  const posCategories = posData?.categories ?? [];
  const posCashiers = posData?.cashiers ?? [];
  const posByHour = posData?.patterns.byHour ?? [];
  const posByDay = posData?.patterns.byDayOfWeek ?? [];
  const posCashierOptions = posData?.options?.cashiers ?? [];
  const posProductOptions = posData?.options?.products ?? [];
  const posCategoryOptions = posData?.options?.categories ?? [];

  const activeLoading =
    activeTab === 'pos'
      ? posLoading
      : activeTab === 'social'
        ? socialLoading
        : activeTab === 'whatsapp'
          ? waLoading
          : activeTab === 'direct_orders'
            ? doLoading
            : isLoading;

  const activeError =
    activeTab === 'pos'
      ? posError
      : activeTab === 'social'
        ? socialError
        : activeTab === 'whatsapp'
          ? waError
          : activeTab === 'direct_orders'
            ? doError
            : error;

  const waPeriodLabel = WA_PERIODS.find((p) => p.value === waPeriod)?.label ?? 'Last 30 days';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans relative">
      {toastMessage && (
        <div className="fixed bottom-2 right-2 left-2 sm:left-auto z-[110] bg-slate-900 text-white p-2 rounded flex items-center gap-2 text-[13px]">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="flex-1">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="p-2 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {selectedProductPerf && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedProductPerf(null)}
        >
          <div
            className="bg-white border-l border-slate-200 w-full max-w-md h-full p-2 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2 text-[13px]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-2">
                  <p className="text-[13px] font-medium text-blue-950 uppercase">
                    {selectedProductPerf.category}
                  </p>
                  <h3 className="text-[15px] font-bold text-slate-900">{selectedProductPerf.name}</h3>
                  <p className="text-[13px] text-slate-500 font-mono">SKU: {selectedProductPerf.sku}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProductPerf(null)}
                  className="p-2 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="w-full h-40 sm:h-48 rounded bg-slate-100 border border-slate-200 overflow-hidden">
                {selectedProductPerf.image ? (
                  <img
                    src={selectedProductPerf.image}
                    alt={selectedProductPerf.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="w-full h-full flex items-center justify-center text-slate-400">
                    <Package className="w-8 h-8" />
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Stat label="Views" value={selectedProductPerf.views.toLocaleString()} />
                <Stat label="Purchases" value={selectedProductPerf.purchases.toString()} />
                <Stat label="Revenue" value={formatKES(selectedProductPerf.revenue)} />
                <Stat label="Conversion" value={selectedProductPerf.conversion} />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between p-2 border-b border-slate-100">
                  <span className="text-slate-500">Stock</span>
                  <span
                    className={`font-semibold ${selectedProductPerf.stock === 0 ? 'text-red-600' : 'text-emerald-600'
                      }`}
                  >
                    {selectedProductPerf.stock === 0
                      ? 'Out of stock'
                      : `${selectedProductPerf.stock} units`}
                  </span>
                </div>
                <div className="flex justify-between items-center p-2 border-b border-slate-100">
                  <span className="text-slate-500">Status</span>
                  <span
                    className={`inline-block p-2 rounded text-[13px] font-medium border ${PRODUCT_STATUS_STYLES[selectedProductPerf.status]
                      }`}
                  >
                    {PRODUCT_STATUS_LABELS[selectedProductPerf.status]}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedProductPerf(null);
                  router.push('/admin/products');
                }}
                className="w-full bg-blue-950 hover:bg-blue-900 text-white font-medium p-2 rounded text-[13px]"
              >
                View in Products
              </button>
            </div>
          </div>
        </div>
      )}

      {cartModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2">
          <div className="bg-white border border-slate-200 rounded max-w-2xl w-full max-h-[92vh] flex flex-col text-[13px]">
            <div className="flex items-center justify-between p-2 border-b border-slate-100 shrink-0 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-2">
                  <h3 className="text-[15px] font-bold text-slate-900 truncate">
                    Abandoned Cart Recovery
                  </h3>
                  <p className="text-slate-500 text-[13px] truncate">
                    {selectedCartDay
                      ? `Showing carts from ${selectedCartDay}`
                      : 'Send a WhatsApp reminder to bring them back'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartModalOpen(false);
                  setSelectedCartDay(null);
                }}
                className="p-2 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2 space-y-2 overflow-y-auto flex-1">
              {filteredCarts.length === 0 ? (
                <p className="text-center text-slate-500 p-2">No carts for this day.</p>
              ) : (
                filteredCarts.map((cart) => (
                  <div
                    key={cart.id}
                    className="p-2 bg-slate-50 border border-slate-200 rounded flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-2 min-w-0 w-full sm:w-auto">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-900 truncate">{cart.customer}</span>
                        {cart.phone && (
                          <span className="text-[13px] bg-slate-200 text-slate-700 p-2 rounded font-mono">
                            {cart.phone}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-600 truncate">
                        {cart.items} • <span className="font-medium text-emerald-600">{cart.value}</span>
                      </div>
                      <div className="text-[13px] text-slate-400">
                        Abandoned {cart.time} ({cart.date})
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCartModalOpen(false);
                        router.push('/admin/whatsapp/inbox');
                      }}
                      className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium p-2 rounded transition shrink-0 text-[13px] w-full sm:w-auto justify-center"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send WhatsApp</span>
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end p-2 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCartModalOpen(false);
                  setSelectedCartDay(null);
                }}
                className="p-2 bg-slate-900 text-white font-medium rounded hover:bg-slate-800 transition text-[13px] w-full sm:w-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Sticky Header ──────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto p-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[15px] font-semibold text-slate-900">Analytics</h1>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={activeLoading}
              className="bg-white border border-slate-200 rounded p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              title="Refresh this tab"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${activeLoading ? 'animate-spin' : ''}`} />
            </button>

            {activeTab !== 'pos' &&
              activeTab !== 'social' &&
              activeTab !== 'whatsapp' &&
              activeTab !== 'direct_orders' && (
                <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] font-medium text-slate-700">
                  <Calendar className="w-3.5 h-3.5 text-blue-950" />
                  <select
                    value={dateRange}
                    onChange={(e) => handleGlobalRangeChange(e.target.value as AnalyticsRange)}
                    className="bg-transparent border-none focus:outline-none cursor-pointer text-[13px]"
                  >
                    <option value="7days">Last 7 Days</option>
                    <option value="30days">Last 30 Days</option>
                    <option value="90days">Last 90 Days</option>
                    <option value="year">Year to Date</option>
                  </select>
                </div>
              )}

            {activeTab === 'social' && (
              <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] font-medium text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-blue-950" />
                <select
                  value={socialDateRange}
                  onChange={(e) => setSocialDateRange(e.target.value as SocialDateRangeId)}
                  className="bg-transparent border-none focus:outline-none cursor-pointer text-[13px]"
                >
                  {SOCIAL_DATE_RANGES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeTab === 'whatsapp' && waSubTab === 'analytics' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setWaPeriodOpen((o) => !o)}
                  className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Calendar className="w-3.5 h-3.5 text-blue-950" />
                  <span>{waPeriodLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {waPeriodOpen && (
                  <>
                    <div className="fixed inset-0 z-[60]" onClick={() => setWaPeriodOpen(false)} />
                    <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded shadow-xl z-[70] p-1 text-[13px]">
                      {WA_PERIODS.map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => {
                            setWaPeriod(p.value);
                            setWaPeriodOpen(false);
                          }}
                          className={`w-full text-left p-2 rounded hover:bg-slate-50 ${waPeriod === p.value
                              ? 'bg-slate-100 text-blue-950 font-medium'
                              : 'text-slate-700'
                            }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'pos' && (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPosRangeOpen((o) => !o)}
                    className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Calendar className="w-3.5 h-3.5 text-blue-950" />
                    <span>{posRangeLabel}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                  {posRangeOpen && (
                    <>
                      <div className="fixed inset-0 z-[60]" onClick={() => setPosRangeOpen(false)} />
                      <div className="absolute right-0 mt-1 w-64 bg-white border border-slate-200 rounded shadow-xl z-[70] p-2 space-y-2 text-[13px]">
                        <div className="space-y-1">
                          {(
                            [
                              ['today', 'Today'],
                              ['yesterday', 'Yesterday'],
                              ['7d', 'Last 7 days'],
                              ['30d', 'Last 30 days'],
                              ['90d', 'Last 90 days'],
                              ['year', 'Year to date'],
                              ['this_month', 'This month'],
                              ['prev_month', 'Previous month'],
                              ['custom', 'Custom range…'],
                            ] as Array<[PosUiRange, string]>
                          ).map(([r, label]) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => handlePosRangePick(r)}
                              className={`w-full text-left p-2 rounded hover:bg-slate-50 ${posFilters.range === r
                                  ? 'bg-slate-100 text-blue-950 font-medium'
                                  : 'text-slate-700'
                                }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        {posFilters.range === 'custom' && (
                          <div className="border-t border-slate-100 p-2 space-y-2">
                            <div className="space-y-1">
                              <label className="block text-[12px] font-medium text-slate-600">
                                From
                              </label>
                              <input
                                type="date"
                                value={customFrom}
                                onChange={(e) => setCustomFrom(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[12px] font-medium text-slate-600">
                                To
                              </label>
                              <input
                                type="date"
                                value={customTo}
                                onChange={(e) => setCustomTo(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={applyCustomPosRange}
                              className="w-full bg-blue-950 hover:bg-blue-900 text-white font-medium p-2 rounded text-[13px]"
                            >
                              Apply
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[13px] font-medium p-2 rounded transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Print</span>
                </button>

                <Link
                  href="/admin/pos/transactions"
                  className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[13px] font-medium p-2 rounded transition"
                >
                  <List className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Transactions</span>
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium p-2 rounded transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </div>

        {/* ── Main Navigation Tabs ─────────────────────────────────────────── */}
        <div className="max-w-[1700px] mx-auto p-1.5">
          <div className="inline-flex bg-slate-100 p-0.5 gap-2 rounded border border-slate-200 overflow-x-auto max-w-full">
            {(
              [
                { id: 'traffic', label: 'Traffic' },
                { id: 'sales', label: 'Sales' },
                { id: 'customers', label: 'Customers' },
                { id: 'products', label: 'Products' },
                { id: 'channels', label: 'Channels' },
                { id: 'pos', label: 'POS / Walk-in' },
                { id: 'social', label: 'Social' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'direct_orders', label: 'Direct Orders' },
              ] as { id: PageTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`p-2 rounded text-[13px] font-medium transition whitespace-nowrap ${activeTab === tab.id
                    ? 'bg-white text-blue-950'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ── Main Content ───────────────────────────────────────────────────── */}
      <main className="max-w-[1700px] mx-auto p-2 space-y-2">
        {activeError && !activeLoading && (
          <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <div className="flex-1 min-w-0 space-y-1">
              <p className="font-medium text-red-700">Couldn&apos;t load this report</p>
              <p className="text-red-600 break-words">{activeError}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium p-2 rounded text-[13px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── Store Core Tabs Loading ──────────────────────────────────────── */}
        {activeTab !== 'pos' &&
          activeTab !== 'social' &&
          activeTab !== 'whatsapp' &&
          activeTab !== 'direct_orders' &&
          isLoading ? (
          <div className="space-y-2">
            <div className="h-20 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-64 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-56 bg-slate-100 rounded w-full animate-pulse" />
          </div>
        ) : (
          <>
            {/* ══════════════════ TRAFFIC TAB ══════════════════ */}
            {activeTab === 'traffic' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {kpis.map((kpi) => (
                    <div
                      key={kpi.id}
                      className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0"
                    >
                      <div className="text-[13px] font-medium text-slate-500 truncate">{kpi.label}</div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{kpi.value}</div>
                      <span
                        className={`inline-flex items-center gap-2 text-[13px] font-medium p-2 rounded ${kpi.positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                          }`}
                      >
                        {kpi.positive ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        <span>{kpi.delta}</span>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                  <div className="lg:col-span-8 bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[13px] font-semibold text-slate-900">Traffic Overview</h3>
                      <div className="flex items-center gap-2 bg-slate-100 p-2 rounded overflow-x-auto max-w-full">
                        {(['sessions', 'visitors', 'pageviews'] as AreaMetric[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setAreaMetric(m)}
                            className={`p-2 rounded text-[13px] font-medium transition capitalize whitespace-nowrap ${areaMetric === m
                                ? 'bg-white text-blue-950'
                                : 'text-slate-600 hover:text-slate-900'
                              }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="h-56 sm:h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={sessionsTimeline}
                          margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                          barCategoryGap="15%"
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis
                            dataKey="date"
                            stroke="#94a3b8"
                            fontSize={11}
                            tickLine={false}
                            interval="preserveStartEnd"
                            minTickGap={16}
                          />
                          <YAxis stroke="#172554" fontSize={11} tickLine={false} width={36} />
                          <Tooltip
                            cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                            contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                          />
                          <Bar dataKey={areaMetric} fill="#172554" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-4 bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Traffic Sources</h3>

                    <div className="h-44 sm:h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={trafficSources}
                            cx="50%"
                            cy="50%"
                            innerRadius={40}
                            outerRadius={65}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {trafficSources.map((entry, index) => (
                              <Cell key={index} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-2 text-[13px]">
                      {trafficSources.map((src) => (
                        <div key={src.name} className="flex items-center justify-between gap-2 rounded p-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: src.color }}
                            />
                            <span className="text-slate-700 truncate">{src.name}</span>
                          </div>
                          <span className="font-medium text-slate-900 shrink-0">{src.value}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <h3 className="text-[13px] font-semibold text-slate-900">Conversion Funnel</h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {funnelStages.map((stage, idx) => (
                      <div
                        key={stage.stage}
                        className="bg-slate-50 border border-slate-200 rounded p-2 space-y-2 min-w-0"
                      >
                        <div className="text-[13px] text-slate-400">Step {idx + 1}</div>
                        <div className="font-medium text-slate-900 text-[13px] truncate">{stage.stage}</div>
                        <div className="text-[15px] font-bold text-blue-950">
                          {stage.count.toLocaleString()}
                        </div>
                        <div className="text-[13px] text-red-600 bg-red-50 p-2 rounded inline-block">
                          {stage.dropoff}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                  <div className="lg:col-span-6 bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Device Breakdown</h3>

                    <div className="h-52 sm:h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={devicesData}
                          layout="vertical"
                          margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis type="number" stroke="#94a3b8" fontSize={11} tickLine={false} />
                          <YAxis
                            dataKey="device"
                            type="category"
                            width={90}
                            stroke="#172554"
                            fontSize={11}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                            contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                          />
                          <Bar dataKey="users" radius={[0, 2, 2, 0]} barSize={20}>
                            {devicesData.map((d, i) => (
                              <Cell key={i} fill={d.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-2">
                      {devicesData.map((d) => (
                        <div
                          key={d.device}
                          className="flex items-center justify-between gap-2 rounded p-2 text-[13px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: d.fill }}
                            />
                            <span className="text-slate-700 truncate">{d.device}</span>
                          </div>
                          <span className="font-medium text-slate-900 shrink-0">
                            {d.users.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-6 bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Top Locations</h3>

                    <div className="space-y-2">
                      {counties.length === 0 ? (
                        <p className="text-[13px] text-slate-400 italic p-2 text-center">
                          No address data yet.
                        </p>
                      ) : (
                        counties.map((loc) => (
                          <div key={loc.county} className="space-y-2 text-[13px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-800 truncate">{loc.county}</span>
                              <span className="font-mono text-slate-600 shrink-0">
                                {loc.visitors.toLocaleString()} ({loc.share}%)
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                              <div className="bg-blue-950 h-full rounded" style={{ width: `${loc.share}%` }} />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-2 min-w-0">
                      <div className="text-[13px] font-medium text-red-600">Cart Abandonment Rate</div>
                      <div className="text-[15px] font-bold text-slate-900">
                        {cartAbandonmentRate.toFixed(1)}%
                      </div>
                      <p className="text-[13px] text-slate-500">
                        Potential lost:{' '}
                        <span className="font-medium text-slate-800 font-mono">
                          {formatKES(cartPotentialLost)}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCartDay(null);
                        setCartModalOpen(true);
                      }}
                      className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium p-2 rounded transition text-[13px] w-full sm:w-auto justify-center"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Recover ({abandonedCarts.length})</span>
                    </button>
                  </div>

                  <div className="h-44 sm:h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={abandonedTrend}
                        margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                        barCategoryGap="15%"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="date"
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          interval="preserveStartEnd"
                          minTickGap={16}
                        />
                        <YAxis stroke="#f43f5e" fontSize={11} tickLine={false} width={36} />
                        <Tooltip
                          cursor={{ fill: 'rgba(244, 63, 94, 0.08)' }}
                          contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                        />
                        <Bar
                          dataKey="carts"
                          name="Abandoned Carts"
                          fill="#f43f5e"
                          radius={[2, 2, 0, 0]}
                          cursor="pointer"
                          onClick={(data: { date?: string; payload?: { date?: string } }) => {
                            const clickedDate = data?.date ?? data?.payload?.date;
                            if (clickedDate) {
                              setSelectedCartDay(clickedDate);
                              setCartModalOpen(true);
                            }
                          }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}

            {/* ══════════════════ SALES TAB ══════════════════ */}
            {activeTab === 'sales' && sales && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {[
                    {
                      label: 'Gross Sales',
                      value: formatKES(sales.summary.gross),
                      delta: sales.summary.deltas?.gross?.delta ?? '0.0%',
                      positive: sales.summary.deltas?.gross?.positive ?? true,
                      icon: DollarSign,
                    },
                    {
                      label: 'Net Sales',
                      value: formatKES(sales.summary.net),
                      delta: sales.summary.deltas?.net?.delta ?? '0.0%',
                      positive: sales.summary.deltas?.net?.positive ?? true,
                      icon: Wallet,
                    },
                    {
                      label: 'Refunds',
                      value: formatKES(sales.summary.refunds),
                      delta: sales.summary.deltas?.refunds?.delta ?? '0.0%',
                      positive: sales.summary.deltas?.refunds?.positive ?? true,
                      icon: RotateCcw,
                    },
                    {
                      label: 'Orders',
                      value: sales.summary.orders.toLocaleString(),
                      delta: sales.summary.deltas?.orders?.delta ?? '0.0%',
                      positive: sales.summary.deltas?.orders?.positive ?? true,
                      icon: ShoppingCart,
                    },
                    {
                      label: 'Avg. Order Value',
                      value: formatKES(sales.summary.aov),
                      delta: sales.summary.deltas?.aov?.delta ?? '0.0%',
                      positive: sales.summary.deltas?.aov?.positive ?? true,
                      icon: TrendingUp,
                    },
                    {
                      label: 'Revenue Growth',
                      value: `${sales.summary.revenueGrowth}%`,
                      delta:
                        sales.summary.deltas?.revenueGrowth?.delta ?? `${sales.summary.revenueGrowth}%`,
                      positive:
                        sales.summary.deltas?.revenueGrowth?.positive ??
                        sales.summary.revenueGrowth >= 0,
                      icon: ArrowUpRight,
                    },
                  ].map((s) => (
                    <div key={s.label} className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <s.icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-[13px] font-medium text-slate-500 truncate">{s.label}</span>
                      </div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{s.value}</div>
                      <span
                        className={`inline-flex items-center gap-2 text-[13px] font-medium p-2 rounded ${s.positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                          }`}
                      >
                        {s.positive ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        <span>{s.delta}</span>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <h3 className="text-[13px] font-semibold text-slate-900">Sales Trend — Gross vs Net</h3>
                  <div className="h-56 sm:h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sales.trend}
                        margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                        barGap={2}
                        barCategoryGap="15%"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="date"
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          interval="preserveStartEnd"
                          minTickGap={16}
                        />
                        <YAxis
                          stroke="#172554"
                          fontSize={11}
                          tickLine={false}
                          width={40}
                          tickFormatter={(v) => `${v / 1000}k`}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                          formatter={(v: unknown) => formatKES(Number(v))}
                          contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                        />
                        <Bar dataKey="gross" name="Gross" fill="#172554" radius={[2, 2, 0, 0]} />
                        <Bar dataKey="net" name="Net" fill="#10b981" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-950" />
                      <span>Gross</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>Net</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                  {[
                    { title: 'Sales by Product', data: sales.by_product },
                    { title: 'Sales by Category', data: sales.by_category },
                    { title: 'Sales by Brand', data: sales.by_brand },
                  ].map((block) => (
                    <div
                      key={block.title}
                      className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0"
                    >
                      <h3 className="text-[13px] font-semibold text-slate-900">{block.title}</h3>
                      <div className="space-y-2">
                        {block.data.length === 0 ? (
                          <p className="text-[13px] text-slate-400 italic p-2 text-center">
                            No data for this range.
                          </p>
                        ) : (
                          block.data.map((row, idx) => (
                            <div key={`${row.name || 'row'}-${idx}`} className="p-2 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[13px]">
                                <span className="font-medium text-slate-800 truncate">{row.name}</span>
                                <span className="font-mono font-semibold text-slate-900 shrink-0">
                                  {formatKES(row.revenue)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[13px] text-slate-500">
                                <span className="truncate">
                                  {row.orders} orders · {row.units} units
                                </span>
                                <span
                                  className={
                                    row.growth >= 0
                                      ? 'text-emerald-600 shrink-0'
                                      : 'text-red-600 shrink-0'
                                  }
                                >
                                  {row.growth >= 0 ? '+' : ''}
                                  {row.growth}%
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* ══════════════════ CUSTOMERS TAB ══════════════════ */}
            {activeTab === 'customers' && customers && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {customers.metrics.map((m) => (
                    <div
                      key={m.id}
                      className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0"
                    >
                      <div className="text-[13px] font-medium text-slate-500 truncate">{m.label}</div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{m.value}</div>
                      <span
                        className={`inline-flex items-center gap-2 text-[13px] font-medium p-2 rounded ${m.positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                          }`}
                      >
                        {m.positive ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        <span>{m.delta}</span>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <h3 className="text-[13px] font-semibold text-slate-900">
                    New vs Returning Customers
                  </h3>
                  <div className="h-56 sm:h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={customers.new_vs_returning}
                        margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                        barCategoryGap="15%"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="date"
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          interval="preserveStartEnd"
                          minTickGap={16}
                        />
                        <YAxis stroke="#172554" fontSize={11} tickLine={false} width={36} />
                        <Tooltip
                          cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                          contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                        />
                        <Bar dataKey="new" name="New" stackId="a" fill="#172554" />
                        <Bar
                          dataKey="returning"
                          name="Returning"
                          stackId="a"
                          fill="#10b981"
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-950" />
                      <span>New</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>Returning</span>
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                  <div className="p-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-slate-700 truncate">
                      Top Customers by Lifetime Value
                    </span>
                    <span className="text-[13px] text-blue-950 font-medium shrink-0">
                      Top {customers.top_customers.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[600px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="p-2 font-medium">Customer</th>
                          <th className="p-2 font-medium">Tier</th>
                          <th className="p-2 font-medium text-right">Orders</th>
                          <th className="p-2 font-medium text-right">Lifetime Spend</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customers.top_customers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-2 text-center text-slate-400 text-[13px]">
                              No customers yet.
                            </td>
                          </tr>
                        ) : (
                          customers.top_customers.map((c) => (
                            <tr key={c.id} className="hover:bg-slate-50 transition">
                              <td className="p-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="h-8 w-8 rounded-full bg-blue-950 text-white flex items-center justify-center text-[13px] font-semibold shrink-0">
                                    {c.avatar}
                                  </div>
                                  <div className="min-w-0 space-y-2">
                                    <p className="font-medium text-slate-900 truncate">{c.name}</p>
                                    <p className="text-[13px] text-slate-400 truncate">{c.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-2">
                                <span
                                  className={`inline-block p-2 rounded text-[13px] font-medium border ${c.tier === 'VIP'
                                      ? 'bg-violet-50 text-violet-700 border-violet-100'
                                      : c.tier === 'Gold'
                                        ? 'bg-amber-50 text-amber-700 border-amber-100'
                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                >
                                  {c.tier}
                                </span>
                              </td>
                              <td className="p-2 text-right font-mono text-slate-700">{c.orders}</td>
                              <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                {formatKES(c.spent)}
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

            {/* ══════════════════ PRODUCTS TAB ══════════════════ */}
            {activeTab === 'products' && products && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {[
                    {
                      label: 'Most Viewed',
                      value: products.summary.most_viewed,
                      icon: Eye,
                      color: 'text-blue-950 bg-blue-50',
                    },
                    {
                      label: 'Most Purchased',
                      value: products.summary.most_purchased,
                      icon: ShoppingCart,
                      color: 'text-emerald-700 bg-emerald-50',
                    },
                    {
                      label: 'Best Seller',
                      value: products.summary.best_seller,
                      icon: TrendingUp,
                      color: 'text-blue-950 bg-blue-50',
                    },
                    {
                      label: 'Low Performers',
                      value: products.summary.low_performers.toString(),
                      icon: ArrowDownRight,
                      color: 'text-amber-700 bg-amber-50',
                    },
                    {
                      label: 'Out of Stock',
                      value: products.summary.out_of_stock.toString(),
                      icon: AlertTriangle,
                      color: 'text-red-600 bg-red-50',
                    },
                    {
                      label: 'Abandoned',
                      value: products.summary.abandoned.toString(),
                      icon: Package,
                      color: 'text-slate-600 bg-slate-50',
                    },
                  ].map((s) => (
                    <div key={s.label} className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${s.color}`}>
                          <s.icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[13px] font-medium text-slate-500 truncate">{s.label}</span>
                      </div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{s.value}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                  <div className="p-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-slate-700 truncate">
                      Product Performance
                    </span>
                    <span className="text-[13px] text-blue-950 font-medium shrink-0 hidden sm:inline">
                      Tap a row for details
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="p-2 font-medium">Product</th>
                          <th className="p-2 font-medium text-right">Views</th>
                          <th className="p-2 font-medium text-right">Purchases</th>
                          <th className="p-2 font-medium text-right">Revenue</th>
                          <th className="p-2 font-medium text-right">Stock</th>
                          <th className="p-2 font-medium text-right">Conversion</th>
                          <th className="p-2 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.rows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-2 text-center text-slate-400 text-[13px]">
                              No product activity in this range.
                            </td>
                          </tr>
                        ) : (
                          products.rows.map((p, idx) => (
                            <tr
                              key={`${p.id || 'no-id'}-${p.sku || 'no-sku'}-${idx}`}
                              onClick={() => setSelectedProductPerf(p)}
                              className="hover:bg-slate-50 cursor-pointer transition"
                            >
                              <td className="p-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {p.image ? (
                                    <img
                                      src={p.image}
                                      alt={p.name}
                                      className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <span className="w-8 h-8 rounded-sm bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center text-slate-400">
                                      <Package className="w-3.5 h-3.5" />
                                    </span>
                                  )}
                                  <div className="min-w-0 space-y-2">
                                    <p className="font-medium text-slate-900 truncate max-w-[180px]">
                                      {p.name}
                                    </p>
                                    <p className="text-[13px] text-slate-400 font-mono truncate max-w-[180px]">
                                      {p.sku}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-2 text-right font-mono text-slate-700">
                                {p.views.toLocaleString()}
                              </td>
                              <td className="p-2 text-right font-mono text-slate-700">{p.purchases}</td>
                              <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                {formatKES(p.revenue)}
                              </td>
                              <td
                                className={`p-2 text-right font-mono ${p.stock === 0 ? 'text-red-600 font-semibold' : 'text-slate-700'
                                  }`}
                              >
                                {p.stock === 0 ? 'Out' : p.stock}
                              </td>
                              <td className="p-2 text-right font-mono text-slate-600">{p.conversion}</td>
                              <td className="p-2 text-right">
                                <span
                                  className={`inline-block p-2 rounded text-[13px] font-medium border whitespace-nowrap ${PRODUCT_STATUS_STYLES[p.status]
                                    }`}
                                >
                                  {PRODUCT_STATUS_LABELS[p.status]}
                                </span>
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

            {/* ══════════════════ CHANNELS TAB ══════════════════ */}
            {activeTab === 'channels' && channels && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {channels.channels.map((ch) => {
                    const Icon = CHANNEL_ICON_MAP[ch.icon] ?? Target;
                    return (
                      <div
                        key={ch.name}
                        className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-9 h-9 rounded flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${ch.color}20`, color: ch.color }}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 space-y-2">
                              <div className="text-[13px] font-semibold text-slate-900 truncate">
                                {ch.name}
                              </div>
                              <div className="text-[13px] text-slate-500 truncate">
                                {ch.visitors.toLocaleString()} visitors
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-2">
                            <div className="text-[15px] font-bold text-slate-900">{ch.share}%</div>
                            <div className="text-[13px] text-slate-500">of traffic</div>
                          </div>
                        </div>

                        <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{ width: `${ch.share}%`, backgroundColor: ch.color }}
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="space-y-2">
                            <p className="text-[13px] text-slate-500">Orders</p>
                            <p className="text-[13px] font-semibold text-slate-900">{ch.orders}</p>
                          </div>
                          <div className="min-w-0 space-y-2">
                            <p className="text-[13px] text-slate-500">Revenue</p>
                            <p className="text-[13px] font-semibold text-slate-900 truncate">
                              {ch.revenue}
                            </p>
                          </div>
                          <div className="space-y-2">
                            <p className="text-[13px] text-slate-500">Conv.</p>
                            <p className="text-[13px] font-semibold text-emerald-600">{ch.convRate}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <h3 className="text-[13px] font-semibold text-slate-900">Channel Traffic Trend</h3>
                  <div className="h-52 sm:h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={channels.trend}
                        margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                        barGap={1}
                        barCategoryGap="10%"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="date"
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          interval="preserveStartEnd"
                          minTickGap={16}
                        />
                        <YAxis stroke="#172554" fontSize={11} tickLine={false} width={36} />
                        <Tooltip
                          cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                          contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                        />
                        <Bar dataKey="website" name="Website" fill="#172554" radius={[2, 2, 0, 0]} />
                        <Bar dataKey="whatsapp" name="WhatsApp" fill="#10b981" radius={[2, 2, 0, 0]} />
                        <Bar dataKey="instagram" name="Instagram" fill="#ec4899" radius={[2, 2, 0, 0]} />
                        <Bar dataKey="facebook" name="Facebook" fill="#0284c7" radius={[2, 2, 0, 0]} />
                        <Bar dataKey="tiktok" name="TikTok" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-950" />
                      <span>Website</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>WhatsApp</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                      <span>Instagram</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
                      <span>Facebook</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <span>TikTok</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Social Activity</h3>
                    <div className="space-y-2">
                      {channels.social_activity.length === 0 ? (
                        <p className="text-[13px] text-slate-400 italic p-2 text-center">
                          No social posts published yet.
                        </p>
                      ) : (
                        channels.social_activity.map((s, idx) => (
                          <div
                            key={`${s.platform || 'platform'}-${idx}`}
                            className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: s.color }}
                              />
                              <div className="min-w-0 space-y-2">
                                <p className="text-[13px] font-medium text-slate-900 truncate">{s.platform}</p>
                                <p className="text-[13px] text-slate-500 truncate">{s.metric}</p>
                              </div>
                            </div>
                            <div className="text-right shrink-0 space-y-2">
                              <p className="text-[13px] font-semibold text-slate-900">{s.value}</p>
                              <p className={`text-[13px] ${s.positive ? 'text-emerald-600' : 'text-red-600'}`}>
                                {s.delta}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Platform Attribution</h3>
                    <div className="space-y-2">
                      {channels.attribution.map((p, idx) => (
                        <div
                          key={`${p.platform || 'platform'}-${idx}`}
                          className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded"
                        >
                          <div className="min-w-0 space-y-2">
                            <p className="text-[13px] font-medium text-slate-900 truncate">{p.platform}</p>
                            <p className="text-[13px] text-slate-500 truncate">{p.metric}</p>
                          </div>
                          <div className="text-right shrink-0 space-y-2">
                            <p className="text-[13px] font-semibold text-blue-950">{p.value}</p>
                            <p className="text-[13px] text-slate-400 truncate max-w-[120px] sm:max-w-[140px]">
                              {p.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ══════════════════ POS / WALK-IN TAB ══════════════════ */}
            {activeTab === 'pos' && (
              <div className="space-y-2">
                <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <Layers className="w-4 h-4 text-blue-950 shrink-0" />
                    <div className="min-w-0 space-y-2">
                      <p className="text-[12px] text-slate-500">
                        Physical shop walk-in sales ({posRangeLabel})
                      </p>
                      <p className="text-[13px] font-medium text-slate-900 truncate">
                        Website and WhatsApp sales are excluded from POS metrics.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPosFilters((v) => !v)}
                    className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Filters</span>
                  </button>

                  <button
                    type="button"
                    onClick={resetPosFilters}
                    className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                {showPosFilters && (
                  <div className="bg-white border border-slate-200 rounded p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="space-y-2">
                      <label className="block text-[12px] font-medium text-slate-600">Cashier</label>
                      <select
                        value={posFilters.cashierId}
                        onChange={(e) => setPosFilters((f) => ({ ...f, cashierId: e.target.value }))}
                        className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                      >
                        <option value="all">All cashiers</option>
                        {posCashierOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-[12px] font-medium text-slate-600">
                        Payment method
                      </label>
                      <select
                        value={posFilters.paymentMethod}
                        onChange={(e) =>
                          setPosFilters((f) => ({
                            ...f,
                            paymentMethod: e.target.value as PosFilters['paymentMethod'],
                          }))
                        }
                        className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                      >
                        <option value="all">All methods</option>
                        <option value="cash">Cash</option>
                        <option value="mpesa">M-Pesa</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-[12px] font-medium text-slate-600">Product</label>
                      <select
                        value={posFilters.productId}
                        onChange={(e) => setPosFilters((f) => ({ ...f, productId: e.target.value }))}
                        className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                      >
                        <option value="all">All products</option>
                        {posProductOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku ? `${p.name} (${p.sku})` : p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-[12px] font-medium text-slate-600">Category</label>
                      <select
                        value={posFilters.categoryId}
                        onChange={(e) => setPosFilters((f) => ({ ...f, categoryId: e.target.value }))}
                        className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                      >
                        <option value="all">All categories</option>
                        {posCategoryOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {posLoading && !posData ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-24 bg-white border border-slate-200 rounded animate-pulse"
                        />
                      ))}
                    </div>
                    <div className="bg-white border border-slate-200 rounded p-2">
                      <PosLoadingBlock rows={1} height={200} />
                    </div>
                  </div>
                ) : posOverview && posSeries && posPayment && posProfitability ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      <PosKpiCard
                        label="Gross revenue"
                        value={formatKES(posOverview.grossRevenue)}
                        hint="Completed sales"
                        icon={DollarSign}
                      />
                      <PosKpiCard
                        label="Completed transactions"
                        value={formatNum(posOverview.completedCount)}
                        hint="Walk-in sales"
                        icon={ShoppingCart}
                      />
                      <PosKpiCard
                        label="Products sold"
                        value={formatNum(posOverview.totalProductsSold)}
                        hint="Total units"
                        icon={Package}
                      />
                      <PosKpiCard
                        label="Avg. transaction"
                        value={formatKES(posOverview.avgTransactionValue)}
                        hint="Per receipt"
                        icon={TrendingUp}
                      />
                      <PosKpiCard
                        label="Avg. items / tx"
                        value={posOverview.avgItemsPerTransaction.toFixed(2)}
                        hint="Basket size"
                        icon={ShoppingCart}
                      />
                      <PosKpiCard
                        label="Discounts"
                        value={formatKES(posOverview.totalDiscounts)}
                        hint="Applied"
                        icon={Tag}
                      />
                      <PosKpiCard
                        label="Refunds"
                        value={formatKES(posOverview.totalRefunds)}
                        hint="Processed"
                        icon={Repeat}
                      />
                      <PosKpiCard
                        label="Net sales"
                        value={formatKES(posOverview.netSales)}
                        hint="After refunds"
                        icon={Award}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <PosKpiCard
                        label="Pending"
                        value={formatKES(posOverview.pendingAmount)}
                        hint={`${formatNum(posOverview.pendingCount)} awaiting`}
                        icon={Clock}
                      />
                      <PosKpiCard
                        label="Failed"
                        value={formatKES(posOverview.failedAmount)}
                        hint={`${formatNum(posOverview.failedCount)} transactions`}
                        icon={XCircle}
                      />
                      <PosKpiCard
                        label="Cancelled"
                        value={formatNum(posOverview.cancelledCount)}
                        hint="Transactions"
                        icon={XCircle}
                      />
                      <PosKpiCard
                        label="M-Pesa revenue"
                        value={formatKES(posPayment.mpesa.revenue)}
                        hint={`${formatNum(posPayment.mpesa.count)} tx`}
                        icon={CreditCard}
                      />
                    </div>

                    <PosSectionCard
                      title="Revenue and transaction trends"
                      subtitle="Revenue vs transaction count over the selected period"
                      icon={BarChart2}
                      action={
                        <div className="inline-flex items-center gap-2 bg-slate-100 p-2 rounded border border-slate-200 text-[12px]">
                          {(['daily', 'weekly', 'monthly'] as const).map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setPosTrendView(v)}
                              className={`p-2 rounded font-medium ${posTrendView === v
                                  ? 'bg-white text-blue-950'
                                  : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                              {v.charAt(0).toUpperCase() + v.slice(1)}
                            </button>
                          ))}
                        </div>
                      }
                    >
                      {posActiveTrend.length === 0 ? (
                        <PosEmptyState
                          icon={Activity}
                          title="No transactions in this period."
                          hint="Adjust the date range or filters."
                        />
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 text-[12px] text-slate-600">
                              <span className="w-2 h-2 rounded-sm bg-[#172554]" />
                              <span>Revenue</span>
                            </span>
                            <span className="inline-flex items-center gap-2 text-[12px] text-slate-600">
                              <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                              <span>Transactions</span>
                            </span>
                          </div>
                          <div className="h-56 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={posActiveTrend}
                                margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                                barGap={2}
                                barCategoryGap="15%"
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis
                                  dataKey="label"
                                  stroke="#94a3b8"
                                  fontSize={11}
                                  tickLine={false}
                                  interval="preserveStartEnd"
                                  minTickGap={16}
                                />
                                <YAxis
                                  yAxisId="left"
                                  stroke="#172554"
                                  fontSize={11}
                                  tickLine={false}
                                  width={40}
                                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                                />
                                <YAxis
                                  yAxisId="right"
                                  orientation="right"
                                  stroke="#10b981"
                                  fontSize={11}
                                  tickLine={false}
                                  width={36}
                                />
                                <Tooltip
                                  cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                  contentStyle={{
                                    fontSize: 12,
                                    borderRadius: 4,
                                    border: '1px solid #e2e8f0',
                                  }}
                                  formatter={(v: unknown, name: unknown) =>
                                    name === 'Revenue'
                                      ? [formatKES(Number(v)), 'Revenue']
                                      : [formatNum(Number(v)), String(name)]
                                  }
                                />
                                <Bar
                                  yAxisId="left"
                                  dataKey="revenue"
                                  name="Revenue"
                                  fill="#172554"
                                  radius={[2, 2, 0, 0]}
                                />
                                <Bar
                                  yAxisId="right"
                                  dataKey="transactions"
                                  name="Transactions"
                                  fill="#10b981"
                                  radius={[2, 2, 0, 0]}
                                />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                    </PosSectionCard>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                      <PosSectionCard
                        title="Payment distribution"
                        subtitle="Revenue share by method"
                        icon={PieChartIcon}
                      >
                        {posPaymentBarData.length === 0 ? (
                          <PosEmptyState icon={PieChartIcon} title="No payments recorded." />
                        ) : (
                          <div className="space-y-2">
                            <div className="h-40">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                  data={posPaymentBarData}
                                  margin={{ top: 4, right: 4, left: -18, bottom: 0 }}
                                >
                                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                                  <YAxis
                                    stroke="#172554"
                                    fontSize={11}
                                    tickLine={false}
                                    width={40}
                                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                                  />
                                  <Tooltip
                                    cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                    contentStyle={{
                                      fontSize: 12,
                                      borderRadius: 4,
                                      border: '1px solid #e2e8f0',
                                    }}
                                    formatter={(v: unknown) => [formatKES(Number(v)), 'Revenue']}
                                  />
                                  <Bar dataKey="value" name="Revenue" radius={[2, 2, 0, 0]}>
                                    {posPaymentBarData.map((e) => (
                                      <Cell key={e.label} fill={e.color} />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                            <div className="space-y-2">
                              {posPaymentBarData.map((p) => (
                                <div
                                  key={p.label}
                                  className="flex items-center justify-between gap-2 text-[13px]"
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-sm" style={{ background: p.color }} />
                                    <span className="text-slate-600">{p.label}</span>
                                  </span>
                                  <span className="font-mono font-semibold text-slate-900">
                                    {formatKES(p.value)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </PosSectionCard>

                      <PosSectionCard
                        title="Payment summary"
                        subtitle="Cash, M-Pesa and exceptions"
                        icon={CreditCard}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="inline-flex items-center gap-2">
                              <span className="w-2 h-2 rounded-sm bg-blue-950" />
                              <span className="text-slate-600">Cash revenue</span>
                            </span>
                            <span className="font-mono font-semibold text-slate-900">
                              {formatKES(posPayment.cash.revenue)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="inline-flex items-center gap-2">
                              <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                              <span className="text-slate-600">M-Pesa revenue</span>
                            </span>
                            <span className="font-mono font-semibold text-slate-900">
                              {formatKES(posPayment.mpesa.revenue)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px] p-2 border-t border-slate-100">
                            <span className="text-slate-500">Cash transactions</span>
                            <span className="font-mono text-slate-900">
                              {formatNum(posPayment.cash.count)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="text-slate-500">M-Pesa transactions</span>
                            <span className="font-mono text-slate-900">
                              {formatNum(posPayment.mpesa.count)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="text-slate-500">Pending amount</span>
                            <span className="font-mono text-amber-700">
                              {formatKES(posPayment.pending.amount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="text-slate-500">Failed amount</span>
                            <span className="font-mono text-rose-600">
                              {formatKES(posPayment.failed.amount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="text-slate-500">Refunds (cash)</span>
                            <span className="font-mono text-slate-900">
                              {formatKES(posPayment.refunds.cash)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="text-slate-500">Refunds (M-Pesa)</span>
                            <span className="font-mono text-slate-900">
                              {formatKES(posPayment.refunds.mpesa)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[13px] p-2 border-t border-slate-100">
                            <span className="text-slate-900 font-semibold">Total refunds</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {formatKES(posPayment.refunds.total)}
                            </span>
                          </div>
                        </div>
                      </PosSectionCard>

                      <PosSectionCard
                        title="Peak hours"
                        subtitle="Revenue by hour of day"
                        icon={Clock}
                      >
                        {posByHour.length === 0 ? (
                          <PosEmptyState
                            icon={Clock}
                            title="Not enough timestamp data."
                            hint="Hourly patterns appear once enough sales exist."
                          />
                        ) : (
                          <div className="h-40">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={posByHour} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis
                                  dataKey="label"
                                  stroke="#94a3b8"
                                  fontSize={10}
                                  tickLine={false}
                                  interval={2}
                                />
                                <YAxis
                                  stroke="#172554"
                                  fontSize={10}
                                  tickLine={false}
                                  width={36}
                                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                                />
                                <Tooltip
                                  cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                  contentStyle={{
                                    fontSize: 12,
                                    borderRadius: 4,
                                    border: '1px solid #e2e8f0',
                                  }}
                                  formatter={(v: unknown) => [formatKES(Number(v)), 'Revenue']}
                                />
                                <Bar dataKey="revenue" fill="#172554" radius={[2, 2, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </PosSectionCard>
                    </div>

                    <PosSectionCard
                      title="Product performance"
                      subtitle="Best sellers, slow movers and low stock"
                      icon={Package}
                      action={
                        <div className="inline-flex items-center gap-2 bg-slate-100 p-2 rounded border border-slate-200 text-[12px] flex-wrap">
                          {(
                            [
                              ['qty', 'Top by qty'],
                              ['revenue', 'Top by revenue'],
                              ['slow', 'Slow moving'],
                              ['low', 'Low stock'],
                            ] as Array<['qty' | 'revenue' | 'slow' | 'low', string]>
                          ).map(([v, label]) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setPosProductView(v)}
                              className={`p-2 rounded font-medium ${posProductView === v
                                  ? 'bg-white text-blue-950'
                                  : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      }
                    >
                      {posProductRows.length === 0 ? (
                        <PosEmptyState
                          icon={Package}
                          title="No product data for this view."
                          hint="Adjust the range or filters."
                        />
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-[13px] min-w-[720px]">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                <th className="p-2 font-medium">Product</th>
                                <th className="p-2 font-medium">SKU</th>
                                <th className="p-2 font-medium">Category</th>
                                <th className="p-2 font-medium text-right">Units</th>
                                <th className="p-2 font-medium text-right">Revenue</th>
                                {posProductView === 'low' && (
                                  <th className="p-2 font-medium text-right">Stock</th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {posProductRows.map((p) => (
                                <tr key={p.productId} className="hover:bg-slate-50">
                                  <td className="p-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      {p.image ? (
                                        <img
                                          src={p.image}
                                          alt={p.name}
                                          className="w-8 h-8 rounded object-cover border border-slate-200 bg-white shrink-0"
                                          onError={(e) => {
                                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <span className="w-8 h-8 rounded bg-white border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                          <Box className="w-3.5 h-3.5" />
                                        </span>
                                      )}
                                      <span className="truncate text-slate-900 max-w-[220px]">{p.name}</span>
                                    </div>
                                  </td>
                                  <td className="p-2 font-mono text-[12px] text-slate-500">
                                    {p.sku || '—'}
                                  </td>
                                  <td className="p-2 text-slate-600">{p.categoryName || '—'}</td>
                                  <td className="p-2 text-right font-mono text-slate-700">
                                    {formatNum(p.units)}
                                  </td>
                                  <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                    {formatKES(p.revenue)}
                                  </td>
                                  {posProductView === 'low' && (
                                    <td className="p-2 text-right font-mono text-amber-700">
                                      {p.stock == null ? '—' : formatNum(p.stock)}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </PosSectionCard>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                      <PosSectionCard
                        title="Category performance"
                        subtitle="Units and revenue by category"
                        icon={LayoutGrid}
                      >
                        {posCategories.length === 0 ? (
                          <PosEmptyState icon={LayoutGrid} title="No category sales." />
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-[13px] min-w-[360px]">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                  <th className="p-2 font-medium">Category</th>
                                  <th className="p-2 font-medium text-right">Units</th>
                                  <th className="p-2 font-medium text-right">Revenue</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {posCategories.map((c) => (
                                  <tr key={c.categoryId} className="hover:bg-slate-50">
                                    <td className="p-2 text-slate-900 truncate max-w-[180px]">{c.name}</td>
                                    <td className="p-2 text-right font-mono text-slate-700">
                                      {formatNum(c.units)}
                                    </td>
                                    <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                      {formatKES(c.revenue)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </PosSectionCard>

                      <PosSectionCard
                        title="Sales by day of week"
                        subtitle="Revenue pattern across the week"
                        icon={BarChart2}
                      >
                        {posByDay.length === 0 ? (
                          <PosEmptyState icon={BarChart2} title="Not enough timestamp data." />
                        ) : (
                          <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={posByDay} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                                <YAxis
                                  stroke="#172554"
                                  fontSize={11}
                                  tickLine={false}
                                  width={36}
                                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                                />
                                <Tooltip
                                  cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                  contentStyle={{
                                    fontSize: 12,
                                    borderRadius: 4,
                                    border: '1px solid #e2e8f0',
                                  }}
                                  formatter={(v: unknown) => [formatKES(Number(v)), 'Revenue']}
                                />
                                <Bar dataKey="revenue" fill="#172554" radius={[2, 2, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </PosSectionCard>
                    </div>

                    <PosSectionCard
                      title="Cashier performance"
                      subtitle="Completed sales, discounts and refunds per cashier"
                      icon={Users}
                    >
                      {posCashiers.length === 0 ? (
                        <PosEmptyState icon={Users} title="No cashier activity." />
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-[13px] min-w-[720px]">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                <th className="p-2 font-medium">Cashier</th>
                                <th className="p-2 font-medium text-right">Transactions</th>
                                <th className="p-2 font-medium text-right">Revenue</th>
                                <th className="p-2 font-medium text-right">Avg. value</th>
                                <th className="p-2 font-medium text-right">Products sold</th>
                                <th className="p-2 font-medium text-right">Discounts</th>
                                <th className="p-2 font-medium text-right">Refunds</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {posCashiers.map((c) => (
                                <tr key={c.id} className="hover:bg-slate-50">
                                  <td className="p-2">
                                    <div className="flex items-center gap-2">
                                      <span className="w-6 h-6 rounded bg-slate-50 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                                        <User className="w-3 h-3" />
                                      </span>
                                      <span className="truncate text-slate-900 max-w-[160px]">{c.name}</span>
                                    </div>
                                  </td>
                                  <td className="p-2 text-right font-mono text-slate-700">
                                    {formatNum(c.transactions)}
                                  </td>
                                  <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                    {formatKES(c.revenue)}
                                  </td>
                                  <td className="p-2 text-right font-mono text-slate-700">
                                    {formatKES(c.avgValue)}
                                  </td>
                                  <td className="p-2 text-right font-mono text-slate-700">
                                    {formatNum(c.productsSold)}
                                  </td>
                                  <td className="p-2 text-right font-mono text-rose-600">
                                    {formatKES(c.discounts)}
                                  </td>
                                  <td className="p-2 text-right font-mono text-slate-700">
                                    {formatKES(c.refunds)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </PosSectionCard>

                    <PosSectionCard
                      title="Profitability"
                      subtitle="Cost of goods sold, gross profit and margin"
                      icon={Percent}
                      action={
                        <span
                          className={`inline-flex items-center gap-2 text-[11px] font-medium p-2 rounded border ${posProfitability.available
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                              : 'bg-amber-50 text-amber-700 border-amber-100'
                            }`}
                        >
                          {posProfitability.available ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertCircle className="w-3 h-3" />
                          )}
                          <span>
                            {posProfitability.available ? 'Cost data available' : 'Cost data incomplete'}
                          </span>
                        </span>
                      }
                    >
                      {!posProfitability.available ? (
                        <PosBanner
                          kind="info"
                          message={
                            posProfitability.note ||
                            'Product cost information is incomplete. Profit is not shown because it would rely on selling price alone.'
                          }
                        />
                      ) : (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <PosKpiCard
                              label="Cost of goods sold"
                              value={formatKES(posProfitability.cogs)}
                              icon={Box}
                            />
                            <PosKpiCard
                              label="Gross profit"
                              value={formatKES(posProfitability.grossProfit)}
                              icon={TrendingUp}
                            />
                            <PosKpiCard
                              label="Gross margin"
                              value={formatPct(posProfitability.grossMargin)}
                              icon={Percent}
                            />
                            <PosKpiCard
                              label="Net sales"
                              value={formatKES(posOverview.netSales)}
                              icon={DollarSign}
                            />
                          </div>

                          {posProfitability.byProduct.length > 0 && (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse text-[13px] min-w-[640px]">
                                <thead>
                                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                    <th className="p-2 font-medium">Product</th>
                                    <th className="p-2 font-medium text-right">Revenue</th>
                                    <th className="p-2 font-medium text-right">COGS</th>
                                    <th className="p-2 font-medium text-right">Profit</th>
                                    <th className="p-2 font-medium text-right">Margin</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {posProfitability.byProduct.map((p) => (
                                    <tr key={p.productId} className="hover:bg-slate-50">
                                      <td className="p-2 text-slate-900 truncate max-w-[220px]">{p.name}</td>
                                      <td className="p-2 text-right font-mono text-slate-900">
                                        {formatKES(p.revenue)}
                                      </td>
                                      <td className="p-2 text-right font-mono text-slate-700">
                                        {formatKES(p.cogs)}
                                      </td>
                                      <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                        {formatKES(p.profit)}
                                      </td>
                                      <td className="p-2 text-right font-mono text-slate-700">
                                        {formatPct(p.margin)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {posProfitability.byCategory.length > 0 && (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse text-[13px] min-w-[640px]">
                                <thead>
                                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                    <th className="p-2 font-medium">Category</th>
                                    <th className="p-2 font-medium text-right">Revenue</th>
                                    <th className="p-2 font-medium text-right">COGS</th>
                                    <th className="p-2 font-medium text-right">Profit</th>
                                    <th className="p-2 font-medium text-right">Margin</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {posProfitability.byCategory.map((c) => (
                                    <tr key={c.categoryId} className="hover:bg-slate-50">
                                      <td className="p-2 text-slate-900 truncate max-w-[220px]">{c.name}</td>
                                      <td className="p-2 text-right font-mono text-slate-900">
                                        {formatKES(c.revenue)}
                                      </td>
                                      <td className="p-2 text-right font-mono text-slate-700">
                                        {formatKES(c.cogs)}
                                      </td>
                                      <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                        {formatKES(c.profit)}
                                      </td>
                                      <td className="p-2 text-right font-mono text-slate-700">
                                        {formatPct(c.margin)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </PosSectionCard>

                    <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-blue-950 shrink-0" />
                        <div className="min-w-0 space-y-2">
                          <p className="text-[13px] font-medium text-slate-800">
                            Reports & supporting records
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            Export a summary or open the POS transactions list for detailed records.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={handleExportCsv}
                          disabled={!posData}
                          className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>PDF / Print</span>
                        </button>
                        <Link
                          href="/admin/pos/transactions"
                          className="inline-flex items-center gap-2 p-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>Transactions</span>
                        </Link>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-white border border-slate-200 rounded p-2">
                    <PosEmptyState
                      icon={BarChart2}
                      title="No POS analytics available for this period."
                      hint="Try a different date range."
                    />
                  </div>
                )}
              </div>
            )}

            {/* ══════════════════ SOCIAL TAB ══════════════════ */}
            {activeTab === 'social' && (
              <div className="space-y-2">
                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    <SelectField
                      label="Platform"
                      value={socialPlatform}
                      onChange={(v) => {
                        setSocialPlatform(v as 'all' | SocialPlatformId);
                        setSocialAccount('all');
                        setSocialCampaign('all');
                      }}
                    >
                      <option value="all">All platforms</option>
                      {SOCIAL_PLATFORMS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </SelectField>

                    <SelectField label="Account" value={socialAccount} onChange={setSocialAccount}>
                      <option value="all">All accounts</option>
                      {socialAccountOptions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {SOCIAL_PLATFORM_LABEL[a.platform]} · {a.handle}
                        </option>
                      ))}
                    </SelectField>

                    <SelectField label="Campaign" value={socialCampaign} onChange={setSocialCampaign}>
                      <option value="all">All campaigns</option>
                      {socialCampaignOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </SelectField>

                    <SelectField
                      label="Content type"
                      value={socialContentType}
                      onChange={(v) => setSocialContentType(v as SocialContentType)}
                    >
                      {SOCIAL_CONTENT_TYPES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </SelectField>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-600">
                        Compare period
                      </label>
                      <label className="inline-flex items-center gap-2 w-full bg-white border border-slate-200 rounded p-2 text-[12px] text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={socialCompare}
                          onChange={(e) => setSocialCompare(e.target.checked)}
                          className="accent-blue-950"
                        />
                        Previous period
                      </label>
                    </div>
                  </div>

                  {socialDateRange === 'custom' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-slate-600">
                          Custom start
                        </label>
                        <input
                          type="date"
                          value={socialCustomStart}
                          onChange={(e) => setSocialCustomStart(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded p-2 text-[12px] text-slate-900"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-slate-600">
                          Custom end
                        </label>
                        <input
                          type="date"
                          value={socialCustomEnd}
                          onChange={(e) => setSocialCustomEnd(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded p-2 text-[12px] text-slate-900"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-100">
                    {SOCIAL_SUBTABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSocialSubTab(t.id)}
                        className={`px-2.5 py-1.5 text-[12px] font-medium rounded transition ${socialSubTab === t.id
                            ? 'bg-blue-950 text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                          }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {socialLoading && !socialData ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                      {Array.from({ length: 9 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-24 bg-white border border-slate-200 rounded animate-pulse"
                        />
                      ))}
                    </div>
                  </div>
                ) : !socialData ? (
                  <div className="bg-white border border-slate-200 rounded p-6 text-[13px] text-slate-500 text-center">
                    No social analytics data is available for this selection.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                      <SocialStatCard
                        label="Followers / subscribers"
                        value={formatCompactNum(socialTotals.followers)}
                        rawValue={socialTotals.followers}
                        previous={socialCompare ? socialTotals.followersPrev : undefined}
                        available={socialTotals.followers !== null}
                        tooltip="Combined followers and subscribers across authorised accounts."
                        icon={<Users className="w-3.5 h-3.5" />}
                      />
                      <SocialStatCard
                        label="Reach"
                        value={formatCompactNum(socialTotals.reach)}
                        rawValue={socialTotals.reach}
                        previous={socialCompare ? socialTotals.reachPrev : undefined}
                        available={socialTotals.reach !== null}
                        tooltip="Unique accounts reached across platforms that expose reach."
                      />
                      <SocialStatCard
                        label="Impressions"
                        value={formatCompactNum(socialTotals.impressions)}
                        rawValue={socialTotals.impressions}
                        previous={socialCompare ? socialTotals.impressionsPrev : undefined}
                        available={socialTotals.impressions !== null}
                      />
                      <SocialStatCard
                        label="Views"
                        value={formatCompactNum(socialTotals.views)}
                        rawValue={socialTotals.views}
                        previous={socialCompare ? socialTotals.viewsPrev : undefined}
                        available={socialTotals.views !== null}
                      />
                      <SocialStatCard
                        label="Engagement"
                        value={formatCompactNum(socialTotals.engagement)}
                        rawValue={socialTotals.engagement}
                        previous={socialCompare ? socialTotals.engagementPrev : undefined}
                        available={socialTotals.engagement !== null}
                      />
                      <SocialStatCard
                        label="Engagement rate"
                        value={formatPercentRaw(socialTotals.engagement_rate)}
                        rawValue={socialTotals.engagement_rate}
                        previous={socialCompare ? socialTotals.engagement_ratePrev : undefined}
                        available={socialTotals.engagement_rate !== null}
                      />
                      <SocialStatCard
                        label="Link clicks"
                        value={formatCompactNum(socialTotals.link_clicks)}
                        rawValue={socialTotals.link_clicks}
                        previous={socialCompare ? socialTotals.link_clicksPrev : undefined}
                        available={socialTotals.link_clicks !== null}
                      />
                      <SocialStatCard
                        label="Profile visits"
                        value={formatCompactNum(socialTotals.profile_visits)}
                        rawValue={socialTotals.profile_visits}
                        previous={socialCompare ? socialTotals.profile_visitsPrev : undefined}
                        available={socialTotals.profile_visits !== null}
                      />
                      <SocialStatCard
                        label="Published content"
                        value={formatCompactNum(socialTotals.published)}
                        rawValue={socialTotals.published}
                        previous={socialCompare ? socialTotals.publishedPrev : undefined}
                        available={socialTotals.published !== null}
                      />
                    </div>

                    {socialSubTab === 'overview' && (
                      <div className="space-y-2">
                        <PosSectionCard
                          title="Platform performance comparison"
                          subtitle="Metrics are reported per platform. Unavailable metrics are marked, not inferred."
                        >
                          <div className="overflow-x-auto">
                            <table className="w-full text-[12px] border-collapse">
                              <thead>
                                <tr className="text-left text-slate-500 border-b border-slate-200 bg-slate-50">
                                  <th className="p-2 font-medium">Platform</th>
                                  <th className="p-2 font-medium text-right">Followers</th>
                                  <th className="p-2 font-medium text-right">Reach</th>
                                  <th className="p-2 font-medium text-right">Impressions</th>
                                  <th className="p-2 font-medium text-right">Views</th>
                                  <th className="p-2 font-medium text-right">Engagement</th>
                                  <th className="p-2 font-medium text-right">Eng. rate</th>
                                  <th className="p-2 font-medium text-right">Link clicks</th>
                                  <th className="p-2 font-medium text-right">Profile visits</th>
                                  <th className="p-2 font-medium text-right">Published</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {socialVisibleSummaries.map((s) => (
                                  <tr key={s.platform} className="hover:bg-slate-50">
                                    <td className="p-2">
                                      <SocialPlatformBadge platform={s.platform} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.followers} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.reach} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.impressions} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.views} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.engagement} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell
                                        m={s.engagement_rate}
                                        formatter={(n) => formatPercentRaw(n)}
                                      />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.link_clicks} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.profile_visits} />
                                    </td>
                                    <td className="p-2 text-right font-mono">
                                      <SocialMetricCell m={s.published_content} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {socialVisibleSummaries.some((s) => s.unavailable.length > 0) && (
                            <div className="mt-2 space-y-1">
                              {socialVisibleSummaries
                                .filter((s) => s.unavailable.length > 0)
                                .map((s) => (
                                  <p key={s.platform} className="text-[11px] text-slate-500">
                                    <span className="font-medium text-slate-700">
                                      {SOCIAL_PLATFORM_LABEL[s.platform]}:
                                    </span>{' '}
                                    {s.unavailable.join(', ')} unavailable for the connected account.
                                  </p>
                                ))}
                            </div>
                          )}
                        </PosSectionCard>

                        <PosSectionCard
                          title="Per-platform detail"
                          subtitle="Metric definitions differ across platforms."
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                            {socialVisibleSummaries.map((s) => (
                              <div
                                key={s.platform}
                                className="border border-slate-200 rounded p-2 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <SocialPlatformBadge platform={s.platform} />
                                  <span className="text-[11px] text-slate-400 truncate">
                                    {s.accounts.map((a) => a.handle).join(', ') ||
                                      'No connected account'}
                                  </span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-[12px]">
                                  <div>
                                    <p className="text-slate-500">Followers</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.followers} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Growth</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.follower_growth} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Views</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.views} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Reach</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.reach} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Impressions</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.impressions} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Engagement</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.engagement} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Eng. rate</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell
                                        m={s.engagement_rate}
                                        formatter={(n) => formatPercentRaw(n)}
                                      />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Link clicks</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.link_clicks} />
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500">Profile visits</p>
                                    <p className="font-semibold text-slate-900">
                                      <SocialMetricCell m={s.profile_visits} />
                                    </p>
                                  </div>
                                </div>
                                {s.unavailable.length > 0 && (
                                  <div className="flex items-start gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                                    <span>Not available: {s.unavailable.join(', ')}.</span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </PosSectionCard>
                      </div>
                    )}

                    {socialSubTab === 'audience' && (
                      <PosSectionCard
                        title="Audience growth"
                        subtitle="Follower snapshots per platform for the selected period."
                      >
                        {!socialData.audience_growth?.length ? (
                          <div className="text-center text-[12px] text-slate-500 py-10">
                            No audience growth data available for this period.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="h-60 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                  data={socialData.audience_growth}
                                  margin={{ top: 4, right: 8, left: -12, bottom: 0 }}
                                >
                                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                  <XAxis
                                    dataKey="date"
                                    stroke="#94a3b8"
                                    fontSize={11}
                                    tickLine={false}
                                    interval="preserveStartEnd"
                                    minTickGap={16}
                                  />
                                  <YAxis
                                    stroke="#172554"
                                    fontSize={11}
                                    tickLine={false}
                                    width={44}
                                    tickFormatter={(v) => formatCompactNum(Number(v))}
                                  />
                                  <Tooltip
                                    contentStyle={{
                                      fontSize: 12,
                                      borderRadius: 4,
                                      border: '1px solid #e2e8f0',
                                    }}
                                  />
                                  {SOCIAL_PLATFORMS.map((p) => (
                                    <Line
                                      key={p.id}
                                      type="monotone"
                                      dataKey={p.id}
                                      name={p.label}
                                      stroke={p.color}
                                      strokeWidth={2}
                                      dot={false}
                                      connectNulls
                                    />
                                  ))}
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                              {SOCIAL_PLATFORMS.map((p) => (
                                <span
                                  key={p.id}
                                  className="inline-flex items-center gap-1.5 text-[11px] text-slate-600"
                                >
                                  <span className="w-3 h-0.5 rounded" style={{ background: p.color }} />
                                  {p.label}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </PosSectionCard>
                    )}

                    {socialSubTab === 'content' && (
                      <PosSectionCard
                        title="Content performance"
                        subtitle="Every tracked piece of content. Click column headers to sort."
                        action={
                          <button
                            type="button"
                            onClick={() => handleSocialExport('content_performance')}
                            className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1 rounded text-[11px]"
                          >
                            <Download className="w-3 h-3" /> Export
                          </button>
                        }
                      >
                        <div className="overflow-x-auto">
                          <table className="w-full text-[12px] border-collapse">
                            <thead>
                              <tr className="text-left text-slate-500 border-b border-slate-200 bg-slate-50">
                                <th className="p-2 font-medium">Content</th>
                                <th className="p-2 font-medium">Platform</th>
                                <th className="p-2 font-medium">Type</th>
                                <th className="p-2 font-medium">Published</th>
                                {(
                                  [
                                    ['views', 'Views'],
                                    ['reach', 'Reach'],
                                    ['impressions', 'Impr.'],
                                    ['likes', 'Likes'],
                                    ['comments', 'Comments'],
                                    ['shares', 'Shares'],
                                    ['saves', 'Saves'],
                                    ['engagement_rate', 'Eng. rate'],
                                    ['link_clicks', 'Clicks'],
                                    ['attributed_orders', 'Orders'],
                                    ['attributed_revenue', 'Revenue'],
                                  ] as [keyof SocialContentRow, string][]
                                ).map(([key, label]) => (
                                  <th
                                    key={key}
                                    className="p-2 font-medium text-right cursor-pointer select-none whitespace-nowrap"
                                    onClick={() => toggleSocialSort(key)}
                                  >
                                    {label}
                                    {socialSortCol === key && (socialSortDir === 'asc' ? ' ↑' : ' ↓')}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {socialFilteredContent.map((r) => (
                                <tr key={r.id} className="hover:bg-slate-50">
                                  <td className="p-2">
                                    <div className="flex items-center gap-2">
                                      {r.thumbnail_url ? (
                                        <img
                                          src={r.thumbnail_url}
                                          alt=""
                                          className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 shrink-0" />
                                      )}
                                      <div className="min-w-0">
                                        <p className="font-medium text-slate-900 truncate max-w-[200px]">
                                          {r.title}
                                        </p>
                                        <p className="text-[11px] text-slate-500">{r.account_handle}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-2">
                                    <SocialPlatformBadge platform={r.platform} />
                                  </td>
                                  <td className="p-2 capitalize">{r.content_type}</td>
                                  <td className="p-2">{formatDateShort(r.published_at)}</td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.views} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.reach} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.impressions} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.likes} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.comments} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.shares} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.saves} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell
                                      m={r.engagement_rate}
                                      formatter={(n) => formatPercentRaw(n)}
                                    />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.link_clicks} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={r.attributed_orders} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell
                                      m={r.attributed_revenue}
                                      formatter={(n) =>
                                        formatKES(n, socialData.audit?.currency || 'KES')
                                      }
                                    />
                                  </td>
                                </tr>
                              ))}
                              {!socialFilteredContent.length && (
                                <tr>
                                  <td colSpan={15} className="p-4 text-center text-slate-500">
                                    No content matches the current filters.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </PosSectionCard>
                    )}

                    {socialSubTab === 'commerce' && (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                        <PosSectionCard
                          title="Social conversion funnel"
                          subtitle="Uses tracked website events from social referrals."
                        >
                          {!socialData.funnel?.length ? (
                            <div className="text-center text-[12px] text-slate-500 py-6">
                              No funnel events recorded for this period.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {socialData.funnel.map((s) => {
                                const max = Math.max(...socialData.funnel.map((f) => f.value), 1);
                                const pct = (s.value / max) * 100;
                                return (
                                  <div key={s.key} className="space-y-1" title={s.definition}>
                                    <div className="flex items-center justify-between text-[12px]">
                                      <span className="text-slate-700 font-medium">{s.label}</span>
                                      <span className="text-slate-900 font-semibold font-mono">
                                        {formatCompactNum(s.value)}
                                      </span>
                                    </div>
                                    <div className="h-2 w-full bg-slate-100 rounded">
                                      <div
                                        className="h-2 rounded bg-blue-950"
                                        style={{ width: `${Math.max(2, pct)}%` }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          <p className="text-[11px] text-slate-500 mt-2">
                            Attribution model:{' '}
                            <span className="font-medium text-slate-700">
                              {socialData.audit.attribution_model}
                            </span>
                            . Window:{' '}
                            <span className="font-medium text-slate-700">
                              {socialData.audit.reporting_window_days} days
                            </span>
                            .
                          </p>
                        </PosSectionCard>

                        <PosSectionCard
                          title="Social commerce summary"
                          subtitle="Derived from tracked attribution events and verified paid orders."
                        >
                          <div className="grid grid-cols-2 gap-2 text-[12px]">
                            {(socialData.funnel || []).map((s) => (
                              <div key={s.key} className="border border-slate-200 rounded p-2">
                                <p className="text-slate-500">{s.label}</p>
                                <p className="text-[15px] font-semibold text-slate-900">
                                  {formatCompactNum(s.value)}
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">{s.definition}</p>
                              </div>
                            ))}
                          </div>
                        </PosSectionCard>
                      </div>
                    )}

                    {socialSubTab === 'revenue' && (
                      <PosSectionCard
                        title="Revenue attribution"
                        subtitle={`Verified paid orders. Model: ${socialData.audit.attribution_model}, window: ${socialData.audit.reporting_window_days} days.`}
                      >
                        <div className="overflow-x-auto">
                          <table className="w-full text-[12px] border-collapse">
                            <thead>
                              <tr className="text-left text-slate-500 border-b border-slate-200 bg-slate-50">
                                <th className="p-2 font-medium">Segment</th>
                                <th className="p-2 font-medium text-right">Visits</th>
                                <th className="p-2 font-medium text-right">Assisted orders</th>
                                <th className="p-2 font-medium text-right">Attributed orders</th>
                                <th className="p-2 font-medium text-right">Attributed revenue</th>
                                <th className="p-2 font-medium text-right">Direct orders</th>
                                <th className="p-2 font-medium text-right">Unattributed</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {(socialData.revenue_breakdown || []).map((r) => (
                                <tr key={r.key} className="hover:bg-slate-50">
                                  <td className="p-2 font-medium text-slate-800">{r.label}</td>
                                  <td className="p-2 text-right font-mono">{formatCompactNum(r.visits)}</td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(r.assisted_orders)}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(r.attributed_orders)}
                                  </td>
                                  <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                    {formatKES(
                                      r.attributed_revenue,
                                      socialData.audit?.currency || 'KES',
                                    )}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(r.direct_orders)}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(r.unattributed_orders)}
                                  </td>
                                </tr>
                              ))}
                              {!socialData.revenue_breakdown?.length && (
                                <tr>
                                  <td colSpan={7} className="p-4 text-center text-slate-500">
                                    No attribution data available for this period.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </PosSectionCard>
                    )}

                    {socialSubTab === 'campaigns' && (
                      <PosSectionCard
                        title="Campaign performance"
                        subtitle="Organic and paid campaigns. ROAS is calculated when spend and attributed revenue exist."
                      >
                        <div className="overflow-x-auto">
                          <table className="w-full text-[12px] border-collapse">
                            <thead>
                              <tr className="text-left text-slate-500 border-b border-slate-200 bg-slate-50">
                                <th className="p-2 font-medium">Campaign</th>
                                <th className="p-2 font-medium">Platform</th>
                                <th className="p-2 font-medium">Type</th>
                                <th className="p-2 font-medium text-right">Reach</th>
                                <th className="p-2 font-medium text-right">Impr.</th>
                                <th className="p-2 font-medium text-right">Views</th>
                                <th className="p-2 font-medium text-right">Engagement</th>
                                <th className="p-2 font-medium text-right">Clicks</th>
                                <th className="p-2 font-medium text-right">Visits</th>
                                <th className="p-2 font-medium text-right">Orders</th>
                                <th className="p-2 font-medium text-right">Revenue</th>
                                <th className="p-2 font-medium text-right">Spend</th>
                                <th className="p-2 font-medium text-right">ROAS</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {(socialData.campaigns || []).map((c) => (
                                <tr key={c.id} className="hover:bg-slate-50">
                                  <td className="p-2 font-medium text-slate-800">{c.name}</td>
                                  <td className="p-2">
                                    <SocialPlatformBadge platform={c.platform} />
                                  </td>
                                  <td className="p-2 capitalize">
                                    <span
                                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${c.type === 'paid'
                                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                          : 'bg-slate-50 text-slate-600 border border-slate-200'
                                        }`}
                                    >
                                      {c.type}
                                    </span>
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.reach} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.impressions} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.views} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.engagement} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.clicks} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.website_visits} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell m={c.orders} />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    <SocialMetricCell
                                      m={c.attributed_revenue}
                                      formatter={(n) =>
                                        formatKES(n, socialData.audit?.currency || 'KES')
                                      }
                                    />
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {c.spend === null
                                      ? '—'
                                      : formatKES(c.spend, socialData.audit?.currency || 'KES')}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {c.roas === null ? '—' : `${c.roas.toFixed(2)}×`}
                                  </td>
                                </tr>
                              ))}
                              {!socialData.campaigns?.length && (
                                <tr>
                                  <td colSpan={13} className="p-4 text-center text-slate-500">
                                    No campaigns match the current filters.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </PosSectionCard>
                    )}

                    {socialSubTab === 'products' && (
                      <PosSectionCard
                        title="Products receiving social traffic"
                        subtitle="Catalog products combined with social attribution events."
                        action={
                          <div className="flex items-center gap-1 flex-wrap">
                            {(['views', 'orders', 'revenue'] as const).map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setSocialProductSort(s)}
                                className={`px-2 py-1 rounded text-[11px] font-medium border transition ${socialProductSort === s
                                    ? 'bg-blue-950 text-white border-blue-950'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                  }`}
                              >
                                Sort: {s === 'views' ? 'Views' : s === 'orders' ? 'Orders' : 'Revenue'}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => handleSocialExport('product_performance')}
                              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2 py-1 rounded text-[11px]"
                            >
                              <Download className="w-3 h-3" /> Export
                            </button>
                          </div>
                        }
                      >
                        <div className="overflow-x-auto">
                          <table className="w-full text-[12px] border-collapse">
                            <thead>
                              <tr className="text-left text-slate-500 border-b border-slate-200 bg-slate-50">
                                <th className="p-2 font-medium">Product</th>
                                <th className="p-2 font-medium text-right">Views</th>
                                <th className="p-2 font-medium text-right">Clicks</th>
                                <th className="p-2 font-medium text-right">Add to cart</th>
                                <th className="p-2 font-medium text-right">Orders</th>
                                <th className="p-2 font-medium text-right">Units</th>
                                <th className="p-2 font-medium text-right">Revenue</th>
                                <th className="p-2 font-medium text-right">Conv. rate</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {socialSortedProducts.map((p) => (
                                <tr key={p.id} className="hover:bg-slate-50">
                                  <td className="p-2">
                                    <div className="flex items-center gap-2">
                                      {p.image_url ? (
                                        <img
                                          src={p.image_url}
                                          alt=""
                                          className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                          <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <p className="font-medium text-slate-900 truncate max-w-[220px]">
                                          {p.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500">{p.sku}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(p.product_views)}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(p.clicks)}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(p.add_to_cart)}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(p.orders)}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatCompactNum(p.units_sold)}
                                  </td>
                                  <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                    {formatKES(
                                      p.attributed_revenue,
                                      socialData.audit?.currency || 'KES',
                                    )}
                                  </td>
                                  <td className="p-2 text-right font-mono">
                                    {formatPercentRaw(p.conversion_rate, 2)}
                                  </td>
                                </tr>
                              ))}
                              {!socialSortedProducts.length && (
                                <tr>
                                  <td colSpan={8} className="p-4 text-center text-slate-500">
                                    No products received social traffic in this period.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </PosSectionCard>
                    )}

                    {socialSubTab === 'reports' && (
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                        <div className="lg:col-span-2">
                          <PosSectionCard
                            title="Predefined reports"
                            subtitle="Exports respect the selected filters and use recorded data only."
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {SOCIAL_REPORT_DEFINITIONS.map((r) => (
                                <div
                                  key={r.id}
                                  className="border border-slate-200 rounded p-2 flex flex-col gap-1.5"
                                >
                                  <div>
                                    <p className="text-[13px] font-medium text-slate-900">{r.title}</p>
                                    <p className="text-[11px] text-slate-500">{r.description}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleSocialExport(r.id)}
                                    className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1 rounded text-[11px] self-start"
                                  >
                                    <Download className="w-3 h-3" /> Export CSV
                                  </button>
                                </div>
                              ))}
                            </div>
                          </PosSectionCard>
                        </div>

                        <div className="space-y-2">
                          <PosSectionCard
                            title="Data synchronization"
                            subtitle="Last sync, coverage and missing metrics per platform."
                          >
                            <ul className="space-y-2">
                              {(socialData.accounts || []).map((a) => (
                                <li key={a.id} className="border border-slate-200 rounded p-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <SocialPlatformBadge platform={a.platform} />
                                    <span className="text-[11px] text-slate-500">{a.handle}</span>
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-600 space-y-0.5">
                                    <p>Last synced: {formatDateTime(a.last_synced_at)}</p>
                                    <p>
                                      Coverage: {formatDateShort(a.coverage_start)} –{' '}
                                      {formatDateShort(a.coverage_end)}
                                    </p>
                                    <p>
                                      Status:{' '}
                                      <span
                                        className={
                                          a.sync_status === 'ok'
                                            ? 'text-emerald-600 font-medium'
                                            : a.sync_status === 'failed'
                                              ? 'text-rose-600 font-medium'
                                              : a.sync_status === 'pending'
                                                ? 'text-amber-600 font-medium'
                                                : 'text-slate-500 font-medium'
                                        }
                                      >
                                        {a.sync_status}
                                      </span>
                                    </p>
                                    {a.missing_metrics.length > 0 && (
                                      <p className="text-amber-700">
                                        Missing: {a.missing_metrics.join(', ')}
                                      </p>
                                    )}
                                  </div>
                                </li>
                              ))}
                              {!(socialData.accounts || []).length && (
                                <li className="text-[12px] text-slate-500">
                                  No social accounts are connected.
                                </li>
                              )}
                            </ul>
                          </PosSectionCard>

                          <PosSectionCard
                            title="Report metadata"
                            subtitle="Transparency about how numbers are produced."
                          >
                            <dl className="text-[12px] text-slate-700 space-y-1">
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">Attribution model</dt>
                                <dd className="font-medium">{socialData.audit.attribution_model}</dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">Reporting window</dt>
                                <dd className="font-medium">
                                  {socialData.audit.reporting_window_days} days
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">Currency</dt>
                                <dd className="font-medium">{socialData.audit.currency || 'KES'}</dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">Generated</dt>
                                <dd className="font-medium">
                                  {formatDateTime(socialData.audit.generated_at)}
                                </dd>
                              </div>
                            </dl>
                          </PosSectionCard>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ══════════════════ WHATSAPP TAB ══════════════════ */}
            {activeTab === 'whatsapp' && (
              <div className="space-y-2">
                <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 overflow-x-auto">
                    {WA_SUBTABS.map((t) => {
                      const Icon = t.icon;
                      const active = waSubTab === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setWaSubTab(t.key)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium rounded transition whitespace-nowrap ${active
                              ? 'bg-blue-950 text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                            }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {waSubTab === 'analytics' && waPeriod === 'custom' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={waCustomFrom}
                        onChange={(e) => setWaCustomFrom(e.target.value)}
                        className="bg-white border border-slate-200 rounded p-1.5 text-[12px] text-slate-900"
                      />
                      <span className="text-slate-400 text-[12px]">to</span>
                      <input
                        type="date"
                        value={waCustomTo}
                        onChange={(e) => setWaCustomTo(e.target.value)}
                        className="bg-white border border-slate-200 rounded p-1.5 text-[12px] text-slate-900"
                      />
                    </div>
                  )}
                </div>

                {waSubTab === 'analytics' && (
                  <>
                    {waLoading && !waData ? (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {Array.from({ length: 10 }).map((_, i) => (
                          <div
                            key={i}
                            className="h-[88px] bg-white border border-slate-200 rounded animate-pulse"
                          />
                        ))}
                      </div>
                    ) : waData ? (
                      <>
                        <WaSectionHeader
                          icon={FiMessageSquare}
                          title="Messaging"
                          description="API acceptance, delivery and engagement metrics."
                        />
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          <WaKpiCard
                            label="Messages sent"
                            icon={FiSend}
                            metric={waData.overview.sent}
                            hint="API accepted"
                          />
                          <WaKpiCard
                            label="Delivered"
                            icon={FiCheckCircle}
                            metric={waData.overview.delivered}
                            hint="Confirmed by WhatsApp"
                          />
                          <WaKpiCard label="Read" icon={FiEye} metric={waData.overview.read} />
                          <WaKpiCard label="Failed" icon={FiXCircle} metric={waData.overview.failed} />
                          <WaKpiCard label="Incoming" icon={FiInbox} metric={waData.overview.incoming} />
                          <WaKpiCard
                            label="Outgoing"
                            icon={FiMessageSquare}
                            metric={waData.overview.outgoing}
                          />
                          <WaKpiCard
                            label="Active conversations"
                            icon={FiUsers}
                            metric={waData.overview.activeConversations}
                          />
                          <WaKpiCard
                            label="Unanswered"
                            icon={FiClock}
                            metric={waData.overview.unanswered}
                          />
                          <WaKpiCard
                            label="New contacts"
                            icon={FiUserPlus}
                            metric={waData.overview.newContacts}
                          />
                          <WaKpiCard
                            label="Avg response time"
                            icon={FiClock}
                            metric={waData.overview.avgResponseTimeSeconds}
                            format="duration"
                          />
                        </div>

                        <div className="bg-white border border-slate-200 rounded p-2">
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="text-[13px] font-semibold text-slate-800">
                              Messaging over time
                            </h3>
                            <span className="text-[13px] text-slate-500">{waPeriodLabel}</span>
                          </div>
                          <WaMessagingChart series={waData.messaging.series} loading={waLoading} />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                          <div className="bg-white border border-slate-200 rounded">
                            <div className="px-2 py-2 border-b border-slate-100">
                              <h3 className="text-[13px] font-semibold text-slate-800">
                                Performance by template
                              </h3>
                            </div>
                            <div className="p-2">
                              {waData.messaging.byTemplate.length === 0 ? (
                                <p className="text-[13px] text-slate-500">No template activity.</p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full">
                                    <thead>
                                      <tr className="text-[12px] uppercase text-slate-500 border-b border-slate-100">
                                        <th className="text-left font-medium py-2">Template</th>
                                        <th className="text-right font-medium py-2">Sent</th>
                                        <th className="text-right font-medium py-2">Deliv.</th>
                                        <th className="text-right font-medium py-2">Read</th>
                                        <th className="text-right font-medium py-2">Failed</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {waData.messaging.byTemplate.map((t) => (
                                        <tr key={`${t.templateName}-${t.category}`}>
                                          <td className="py-2 text-[13px] text-slate-800 truncate max-w-[160px]">
                                            {t.templateName}
                                          </td>
                                          <td className="py-2 text-[13px] text-slate-700 text-right font-mono">
                                            {t.sent}
                                          </td>
                                          <td className="py-2 text-[13px] text-emerald-700 text-right font-mono">
                                            {t.delivered}
                                          </td>
                                          <td className="py-2 text-[13px] text-indigo-700 text-right font-mono">
                                            {t.read}
                                          </td>
                                          <td className="py-2 text-[13px] text-rose-600 text-right font-mono">
                                            {t.failed}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="bg-white border border-slate-200 rounded">
                            <div className="px-2 py-2 border-b border-slate-100">
                              <h3 className="text-[13px] font-semibold text-slate-800">
                                Failure reasons
                              </h3>
                            </div>
                            <div className="p-2">
                              {waData.messaging.failures.length === 0 ? (
                                <p className="text-[13px] text-slate-500">
                                  No failures in this period.
                                </p>
                              ) : (<ul className="space-y-2">
                                {waData.messaging.failures.map((f) => (
                                  <li
                                    key={f.reason}
                                    className="flex items-center gap-2 text-[13px]"
                                  >
                                    <span className="truncate text-slate-700">{f.reason}</span>
                                    <span className="flex-1" />
                                    <span className="font-medium font-mono text-rose-600">
                                      {f.count}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              )}
                            </div>
                          </div>
                        </div>

                        <WaSectionHeader
                          icon={FiUsers}
                          title="Customers"
                          description="Consent-aware engagement metrics."
                        />
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                          <WaKpiCard
                            label="New contacts"
                            icon={FiUserPlus}
                            metric={waData.customers.newContacts}
                          />
                          <WaKpiCard
                            label="Returning"
                            icon={FiUserCheck}
                            metric={waData.customers.returningCustomers}
                          />
                          <WaKpiCard
                            label="Started conversations"
                            icon={FiMessageSquare}
                            metric={waData.customers.startedConversations}
                          />
                          <WaKpiCard
                            label="Enquiries"
                            icon={FiInbox}
                            metric={waData.customers.enquiries}
                          />
                          <WaKpiCard
                            label="Opt-ins"
                            icon={FiCheckCircle}
                            metric={waData.customers.optIns}
                          />
                          <WaKpiCard
                            label="Opt-outs"
                            icon={FiXCircle}
                            metric={waData.customers.optOuts}
                          />
                          <WaKpiCard
                            label="Response rate"
                            icon={FiTrendingUp}
                            metric={waData.customers.responseRate}
                            format="percent"
                          />
                          <WaKpiCard
                            label="Repeat purchases"
                            icon={FiShoppingBag}
                            metric={waData.customers.repeatPurchases}
                          />
                        </div>

                        <WaSectionHeader
                          icon={FiShoppingBag}
                          title="Commerce & attribution"
                          description="Measurable WhatsApp-assisted outcomes."
                        />
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                          <WaKpiCard
                            label="Referred visits"
                            icon={FiMousePointer}
                            metric={waData.commerce.referredVisits}
                          />
                          <WaKpiCard
                            label="Product page visits"
                            icon={FiEye}
                            metric={waData.commerce.productPageVisits}
                          />
                          <WaKpiCard
                            label="Enquiries"
                            icon={FiInbox}
                            metric={waData.commerce.enquiries}
                          />
                          <WaKpiCard
                            label="Attributed orders"
                            icon={FiShoppingBag}
                            metric={waData.commerce.attributedOrders}
                          />
                          <WaKpiCard
                            label="Attributed revenue"
                            icon={FiDollarSign}
                            metric={waData.commerce.attributedRevenue}
                            format="currency"
                          />
                          <WaKpiCard
                            label="Conversion rate"
                            icon={FiTrendingUp}
                            metric={waData.commerce.conversionRate}
                            format="percent"
                          />
                          <WaKpiCard
                            label="Average order value"
                            icon={FiDollarSign}
                            metric={waData.commerce.averageOrderValue}
                            format="currency"
                          />
                        </div>

                        <WaSectionHeader
                          icon={FiVolume2}
                          title="Campaign performance"
                          description="Platform-reported vs website-tracked metrics."
                        />
                        {waData.campaigns.length === 0 ? (
                          <div className="bg-white border border-slate-200 rounded p-2 text-center text-[13px] text-slate-500">
                            No campaign data in this period.
                          </div>
                        ) : (
                          <div className="bg-white border border-slate-200 rounded overflow-x-auto">
                            <table className="w-full border-collapse">
                              <thead>
                                <tr className="text-[12px] uppercase text-slate-500 border-b border-slate-100 bg-slate-50">
                                  <th className="text-left font-medium p-2">Campaign</th>
                                  <th className="text-right font-medium p-2">Submitted</th>
                                  <th className="text-right font-medium p-2">Delivered</th>
                                  <th className="text-right font-medium p-2">Read</th>
                                  <th className="text-right font-medium p-2">Failed</th>
                                  <th className="text-right font-medium p-2">Clicks</th>
                                  <th className="text-right font-medium p-2">Visits</th>
                                  <th className="text-right font-medium p-2">Orders</th>
                                  <th className="text-right font-medium p-2">Revenue</th>
                                  <th className="text-right font-medium p-2">Cost</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {waData.campaigns.map((c) => (
                                  <tr key={c.id} className="hover:bg-slate-50">
                                    <td className="p-2">
                                      <p className="text-[13px] text-slate-800 truncate max-w-[180px]">
                                        {c.name}
                                      </p>
                                      <p className="text-[11px] text-slate-500">{c.category}</p>
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-slate-700">
                                      {c.submitted}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-emerald-700">
                                      {c.delivered}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-indigo-700">
                                      {c.read}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-rose-600">
                                      {c.failed}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-slate-700">
                                      {c.clicks}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-slate-700">
                                      {c.visits}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-slate-700">
                                      {c.orders}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-slate-700">
                                      {formatCurrencyDecimals(c.revenue, c.currency)}
                                    </td>
                                    <td className="p-2 text-right font-mono text-[13px] text-slate-700">
                                      {formatCurrencyDecimals(c.cost, c.currency)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        <WaSectionHeader
                          icon={FiDollarSign}
                          title="Messaging costs"
                          description="Billing reported by Meta. Does not include e-commerce revenue."
                        />
                        {!waData.costs.available ? (
                          <div className="bg-white border border-slate-200 rounded p-2 text-center text-[13px] text-slate-500">
                            {waData.costs.note ?? 'Messaging cost data is not available yet.'}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div className="bg-white border border-slate-200 rounded p-2">
                              <p className="text-[13px] text-slate-500">Total cost</p>
                              <p className="text-[16px] font-semibold text-slate-900">
                                {formatCurrencyDecimals(
                                  waData.costs.total,
                                  waData.costs.currency ?? 'KES',
                                )}
                              </p>
                            </div>
                            <div className="bg-white border border-slate-200 rounded p-2">
                              <p className="text-[13px] text-slate-500">Campaign cost</p>
                              <p className="text-[16px] font-semibold text-slate-900">
                                {formatCurrencyDecimals(
                                  waData.costs.campaignCost,
                                  waData.costs.currency ?? 'KES',
                                )}
                              </p>
                            </div>
                            <div className="bg-white border border-slate-200 rounded p-2">
                              <p className="text-[13px] text-slate-500 mb-1">By category</p>
                              <ul className="space-y-1">
                                {waData.costs.byCategory?.map((c) => (
                                  <li key={c.category} className="flex items-center text-[13px]">
                                    <span className="text-slate-600">{c.category}</span>
                                    <span className="flex-1" />
                                    <span className="text-slate-800 font-medium font-mono">
                                      {formatCurrencyDecimals(
                                        c.cost,
                                        waData.costs.currency ?? 'KES',
                                      )}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </>
                    ) : null}
                  </>
                )}

                {waSubTab === 'connection' && (
                  <>
                    {waLoading && !waConn ? (
                      <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] text-slate-500">
                        <FiLoader className="w-4 h-4 animate-spin" />
                        Loading connection…
                      </div>
                    ) : waConn ? (
                      <div className="space-y-2">
                        <WaSectionHeader
                          icon={FiSettings}
                          title="WhatsApp Business connection"
                          description="Managed server-side using Meta's official onboarding flow."
                        />

                        <div className="bg-white border border-slate-200 rounded p-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <WaConnectionStatusPill state={waConn.state} />
                            {waConn.requiredAction && (
                              <span className="text-[13px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
                                {waConn.requiredAction}
                              </span>
                            )}
                            <span className="flex-1" />
                            {waConn.state !== 'connected' && (
                              <button
                                type="button"
                                onClick={handleWaConnect}
                                disabled={waConnecting}
                                className="inline-flex items-center gap-2 bg-blue-950 hover:bg-blue-900 text-white font-medium p-2 rounded text-[13px] transition disabled:opacity-50"
                              >
                                {waConnecting ? (
                                  <FiLoader className="w-4 h-4 animate-spin" />
                                ) : (
                                  <FiPower className="w-4 h-4" />
                                )}
                                Connect WhatsApp Business
                              </button>
                            )}
                            {(waConn.state === 'expired' || waConn.state === 'action_required') && (
                              <button
                                type="button"
                                onClick={handleWaReauth}
                                disabled={waReauthing}
                                className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-medium p-2 rounded text-[13px] transition disabled:opacity-50"
                              >
                                {waReauthing ? (
                                  <FiLoader className="w-4 h-4 animate-spin" />
                                ) : (
                                  <FiAlertTriangle className="w-4 h-4" />
                                )}
                                Reauthorize
                              </button>
                            )}
                            {waConn.state === 'connected' && (
                              <button
                                type="button"
                                onClick={handleWaDisconnect}
                                disabled={waDisconnecting}
                                className="inline-flex items-center gap-2 bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 font-medium p-2 rounded text-[13px] transition disabled:opacity-50"
                              >
                                {waDisconnecting ? (
                                  <FiLoader className="w-4 h-4 animate-spin" />
                                ) : (
                                  <FiPower className="w-4 h-4" />
                                )}
                                Disconnect
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="bg-white border border-slate-200 rounded">
                            <div className="px-2 py-2 border-b border-slate-100">
                              <h3 className="text-[13px] font-semibold text-slate-800">
                                Business information
                              </h3>
                            </div>
                            <div className="p-2 space-y-2 text-[13px]">
                              <WaField
                                icon={FiHome}
                                label="Meta portfolio"
                                value={waConn.metaBusinessPortfolio}
                              />
                              <WaField
                                icon={FiMessageSquare}
                                label="WABA"
                                value={waConn.wabaName}
                                mono={waConn.wabaId}
                              />
                              <WaField
                                icon={FiPhone}
                                label="Phone number"
                                value={waConn.phoneNumber}
                              />
                              <WaField
                                icon={FiGlobe}
                                label="Display name"
                                value={waConn.displayName}
                              />
                              <div className="flex items-center gap-2">
                                <span className="text-slate-500 w-32 shrink-0">Phone verified</span>
                                {waConn.phoneVerified ? (
                                  <span className="inline-flex items-center gap-1 text-[13px] text-emerald-700">
                                    <FiCheckCircle className="w-3.5 h-3.5" />
                                    Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[13px] text-amber-700">
                                    <FiAlertCircle className="w-3.5 h-3.5" />
                                    Not verified
                                  </span>
                                )}
                              </div>
                              <WaField
                                icon={FaStore}
                                label="Catalogue"
                                value={waConn.catalogueName}
                                mono={waConn.catalogueId}
                              />
                              <WaField
                                icon={FiClock}
                                label="Last sync"
                                value={formatRelative(waConn.lastSyncedAt)}
                              />
                            </div>
                          </div>

                          <div className="bg-white border border-slate-200 rounded">
                            <div className="px-2 py-2 border-b border-slate-100">
                              <h3 className="text-[13px] font-semibold text-slate-800">
                                Business profile
                              </h3>
                            </div>
                            <div className="p-2 space-y-2 text-[13px]">
                              {waConn.businessProfile ? (
                                <>
                                  <div>
                                    <p className="text-[12px] text-slate-500 uppercase">About</p>
                                    <p className="text-[13px] text-slate-700">
                                      {waConn.businessProfile.about ?? '—'}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[12px] text-slate-500 uppercase">Address</p>
                                    <p className="text-[13px] text-slate-700">
                                      {waConn.businessProfile.address ?? '—'}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[12px] text-slate-500 uppercase">Website</p>
                                    {waConn.businessProfile.website ? (
                                      <a
                                        href={waConn.businessProfile.website}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[13px] text-blue-950 hover:underline inline-flex items-center gap-1"
                                      >
                                        {waConn.businessProfile.website}
                                        <FiExternalLink className="w-3 h-3" />
                                      </a>
                                    ) : (
                                      <p className="text-[13px] text-slate-700">—</p>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-[12px] text-slate-500 uppercase">Vertical</p>
                                    <p className="text-[13px] text-slate-700">
                                      {waConn.businessProfile.vertical ?? '—'}
                                    </p>
                                  </div>
                                </>
                              ) : (
                                <p className="text-[13px] text-slate-500">
                                  Business profile information not available.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded">
                          <div className="px-2 py-2 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-[13px] font-semibold text-slate-800">Permissions</h3>
                            <span className="text-[13px] text-slate-500">
                              {waConn.permissions.filter((p) => p.granted).length}/
                              {waConn.permissions.length} granted
                            </span>
                          </div>
                          <div className="p-2">
                            {waConn.permissions.length === 0 ? (
                              <p className="text-[13px] text-slate-500">No permission data.</p>
                            ) : (
                              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {waConn.permissions.map((p) => (
                                  <li
                                    key={p.name}
                                    className="flex items-center gap-2 text-[13px]"
                                  >
                                    {p.granted ? (
                                      <FiCheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                    ) : (
                                      <FiLock className="w-3.5 h-3.5 text-rose-500" />
                                    )}
                                    <span
                                      className={p.granted ? 'text-slate-700' : 'text-slate-500'}
                                    >
                                      {p.name}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </>
                )}

                {waSubTab === 'health' && (
                  <>
                    {waLoading && !waHealth ? (
                      <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] text-slate-500">
                        <FiLoader className="w-4 h-4 animate-spin" />
                        Checking integration health…
                      </div>
                    ) : waHealth ? (
                      <div className="space-y-2">
                        <WaSectionHeader
                          icon={FiActivity}
                          title="API & webhook health"
                          description="Live status of the Meta integration."
                          action={
                            <button
                              type="button"
                              onClick={() => setRefreshTick((t) => t + 1)}
                              className="inline-flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-[13px] text-slate-700 hover:bg-slate-50"
                            >
                              <FiRefreshCw className="w-3.5 h-3.5" />
                              Refresh
                            </button>
                          }
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="bg-white border border-slate-200 rounded p-2">
                            <div className="flex items-center gap-2">
                              <WaHealthDot status={waHealth.api.status} />
                              <p className="text-[13px] font-medium text-slate-700">API</p>
                              <span className="flex-1" />
                              <span className="text-[13px] text-slate-500">
                                {waHealth.api.status}
                              </span>
                            </div>
                            <p className="text-[13px] text-slate-500 mt-1">
                              Last request: {formatRelative(waHealth.api.lastRequestAt)}
                            </p>
                            <p
                              className={`text-[13px] mt-0.5 ${waHealth.api.failedRequests24h > 0
                                  ? 'text-rose-600'
                                  : 'text-slate-500'
                                }`}
                            >
                              Failed (24h): {waHealth.api.failedRequests24h}
                            </p>
                          </div>

                          <div className="bg-white border border-slate-200 rounded p-2">
                            <div className="flex items-center gap-2">
                              <WaHealthDot status={waHealth.webhook.status} />
                              <p className="text-[13px] font-medium text-slate-700">Webhook</p>
                              <span className="flex-1" />
                              <span className="text-[13px] text-slate-500">
                                {waHealth.webhook.status}
                              </span>
                            </div>
                            <p className="text-[13px] text-slate-500 mt-1">
                              Last event: {formatRelative(waHealth.webhook.lastEventAt)}
                            </p>
                            <p
                              className={`text-[13px] mt-0.5 ${waHealth.webhook.verified ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                            >
                              {waHealth.webhook.verified ? 'Verified' : 'Not verified'}
                            </p>
                          </div>

                          <div className="bg-white border border-slate-200 rounded p-2">
                            <div className="flex items-center gap-2">
                              <WaHealthDot status={waHealth.token.status} />
                              <p className="text-[13px] font-medium text-slate-700">Token</p>
                              <span className="flex-1" />
                              <span className="text-[13px] text-slate-500">
                                {waHealth.token.status}
                              </span>
                            </div>
                            <p className="text-[13px] text-slate-500 mt-1">
                              Expires:{' '}
                              {waHealth.token.expiresAt
                                ? formatRelative(waHealth.token.expiresAt)
                                : '—'}
                            </p>
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded">
                          <div className="px-2 py-2 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-[13px] font-semibold text-slate-800">
                              Recent integration errors
                            </h3>
                            <span className="text-[13px] text-slate-500">
                              {waHealth.errors.length} item
                              {waHealth.errors.length === 1 ? '' : 's'}
                            </span>
                          </div>
                          <div className="p-2">
                            {waHealth.errors.length === 0 ? (
                              <div className="py-4 text-center text-[13px] text-slate-500 inline-flex w-full items-center justify-center gap-2">
                                <FiCheckCircle className="w-4 h-4 text-emerald-500" />
                                No recent errors.
                              </div>
                            ) : (
                              <ul className="space-y-2">
                                {waHealth.errors.map((e) => {
                                  const Icon =
                                    e.kind === 'webhook'
                                      ? FiLink
                                      : e.kind === 'rate_limit'
                                        ? FiClock
                                        : e.kind === 'permission'
                                          ? FiAlertTriangle
                                          : e.kind === 'sync'
                                            ? FiRotateCw
                                            : FiAlertCircle;
                                  return (
                                    <li
                                      key={e.id}
                                      className="flex items-start gap-2 bg-rose-50/60 border border-rose-200 rounded p-2"
                                    >
                                      <Icon className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[13px] text-rose-800">{e.message}</p>
                                        <p className="text-[13px] text-rose-600">
                                          {e.kind} · {formatRelative(e.at)}
                                        </p>
                                      </div>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )}

            {/* ══════════════════ DIRECT ORDERS TAB ══════════════════ */}
            {activeTab === 'direct_orders' && (
              <div className="space-y-2">
                {doLoading && !doSummary ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-24 bg-white border border-slate-200 rounded animate-pulse"
                        />
                      ))}
                    </div>
                    <div className="bg-white border border-slate-200 rounded p-2">
                      <PosLoadingBlock rows={1} height={200} />
                    </div>
                  </div>
                ) : doSummary ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                      <PosKpiCard
                        label="Month orders"
                        value={formatNum(doSummary.monthOrders)}
                        hint="Current month"
                        icon={ShoppingBag}
                      />
                      <PosKpiCard
                        label="Month revenue"
                        value={formatKES(doSummary.monthRevenue)}
                        hint="Current month"
                        icon={DollarSign}
                      />
                      <PosKpiCard
                        label="Pending shipment"
                        value={formatNum(doSummary.pendingShipment)}
                        hint="Paid / awaiting dispatch"
                        icon={Package}
                      />
                      <PosKpiCard
                        label="Active creators"
                        value={formatNum(doSummary.activeCreators)}
                        hint="Partnered creators"
                        icon={Users}
                      />
                      <PosKpiCard
                        label="Lead conversion"
                        value={`${Number(doSummary.conversionRate || 0).toFixed(1)}%`}
                        hint="Converted leads / orders"
                        icon={Target}
                      />
                      <PosKpiCard
                        label="Marketing ROAS"
                        value={`${Number(doSummary.marketing?.roas || 0).toFixed(2)}×`}
                        hint={`Spend ${formatKES(doSummary.marketing?.adSpend)}`}
                        icon={TrendingUp}
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                      <div className="lg:col-span-8">
                        <PosSectionCard
                          title="Direct orders — last 7 days"
                          subtitle="Daily direct order count and revenue"
                          icon={BarChart2}
                        >
                          {!doSummary.daily?.length ? (
                            <PosEmptyState icon={BarChart2} title="No direct order data yet." />
                          ) : (
                            <div className="h-56 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                  data={doSummary.daily.map((d) => ({
                                    ...d,
                                    revenueNum: Number(d.revenue || 0),
                                  }))}
                                  margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                                  barGap={2}
                                  barCategoryGap="15%"
                                >
                                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                  <XAxis
                                    dataKey="day"
                                    stroke="#94a3b8"
                                    fontSize={11}
                                    tickLine={false}
                                  />
                                  <YAxis
                                    yAxisId="left"
                                    stroke="#172554"
                                    fontSize={11}
                                    tickLine={false}
                                    width={40}
                                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                                  />
                                  <YAxis
                                    yAxisId="right"
                                    orientation="right"
                                    stroke="#10b981"
                                    fontSize={11}
                                    tickLine={false}
                                    width={32}
                                  />
                                  <Tooltip
                                    cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                    contentStyle={{
                                      fontSize: 12,
                                      borderRadius: 4,
                                      border: '1px solid #e2e8f0',
                                    }}
                                    formatter={(v: unknown, name: unknown) =>
                                      name === 'Revenue'
                                        ? [formatKES(Number(v)), 'Revenue']
                                        : [formatNum(Number(v)), 'Orders']
                                    }
                                  />
                                  <Bar
                                    yAxisId="left"
                                    dataKey="revenueNum"
                                    name="Revenue"
                                    fill="#172554"
                                    radius={[2, 2, 0, 0]}
                                  />
                                  <Bar
                                    yAxisId="right"
                                    dataKey="orders"
                                    name="Orders"
                                    fill="#10b981"
                                    radius={[2, 2, 0, 0]}
                                  />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          )}
                        </PosSectionCard>
                      </div>

                      <div className="lg:col-span-4 space-y-2">
                        <PosSectionCard
                          title="Customers & marketing"
                          subtitle="Direct-order buyer cohort & ad attribution"
                          icon={Users}
                        >
                          <div className="grid grid-cols-2 gap-2 text-[13px]">
                            <Stat
                              label="Total customers"
                              value={formatNum(doSummary.customers?.total)}
                            />
                            <Stat
                              label="New (30d)"
                              value={formatNum(doSummary.customers?.new30d)}
                            />
                            <Stat
                              label="Returning"
                              value={formatNum(doSummary.customers?.returning)}
                            />
                            <Stat
                              label="Ad attributed rev"
                              value={formatKES(doSummary.marketing?.attributedRevenue)}
                            />
                          </div>
                        </PosSectionCard>

                        <PosSectionCard
                          title="Fulfillment"
                          subtitle="Order delivery outcomes"
                          icon={CheckCircle2}
                        >
                          <div className="grid grid-cols-2 gap-2 text-[13px]">
                            <Stat
                              label="Delivered"
                              value={formatNum(doSummary.fulfillment?.delivered)}
                            />
                            <Stat
                              label="Shipped"
                              value={formatNum(doSummary.fulfillment?.shipped)}
                            />
                            <Stat
                              label="Cancelled"
                              value={formatNum(doSummary.fulfillment?.cancelled)}
                            />
                            <Stat
                              label="Returned"
                              value={formatNum(doSummary.fulfillment?.returned)}
                            />
                          </div>
                        </PosSectionCard>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                      <PosSectionCard
                        title="Orders by source"
                        subtitle="Channel breakdown across TikTok, WhatsApp, live & phone"
                        icon={Target}
                      >
                        {!doSummary.bySource?.length ? (
                          <PosEmptyState icon={Target} title="No source data yet." />
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-[13px]">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                  <th className="p-2 font-medium">Source</th>
                                  <th className="p-2 font-medium text-right">Orders</th>
                                  <th className="p-2 font-medium text-right">Revenue</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {doSummary.bySource.map((s) => (
                                  <tr key={s.source} className="hover:bg-slate-50">
                                    <td className="p-2 capitalize text-slate-900">
                                      {(s.source || 'other').replace(/_/g, ' ')}
                                    </td>
                                    <td className="p-2 text-right font-mono text-slate-700">
                                      {formatNum(s.count)}
                                    </td>
                                    <td className="p-2 text-right font-mono font-semibold text-slate-900">
                                      {formatKES(s.revenue || 0)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </PosSectionCard>

                      <PosSectionCard
                        title="Orders by status"
                        subtitle="Current lifecycle distribution"
                        icon={Activity}
                      >
                        {!doSummary.byStatus?.length ? (
                          <PosEmptyState icon={Activity} title="No status data yet." />
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {doSummary.byStatus.map((st) => (
                              <Stat
                                key={st.status}
                                label={st.status}
                                value={formatNum(st.count)}
                              />
                            ))}
                          </div>
                        )}
                      </PosSectionCard>
                    </div>

                    {doFinance && (
                      <PosSectionCard
                        title="Direct orders finance summary"
                        subtitle="Gross revenue net of refunds, creator commissions, tax, expenses & ad spend"
                        icon={Wallet}
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                          <PosKpiCard
                            label="Gross revenue"
                            value={formatKES(doFinance.grossRevenue)}
                            icon={DollarSign}
                          />
                          <PosKpiCard
                            label="Refunds"
                            value={formatKES(doFinance.refunds)}
                            icon={RotateCcw}
                          />
                          <PosKpiCard
                            label="Commissions"
                            value={formatKES(doFinance.creatorCommissions)}
                            icon={Users}
                          />
                          <PosKpiCard
                            label="Withholding tax"
                            value={formatKES(doFinance.withholdingTax)}
                            icon={Percent}
                          />
                          <PosKpiCard
                            label="Expenses"
                            value={formatKES(doFinance.expenses)}
                            icon={CreditCard}
                          />
                          <PosKpiCard
                            label="Ad spend"
                            value={formatKES(doFinance.advertisingSpend)}
                            icon={TrendingUp}
                          />
                          <PosKpiCard
                            label="Net revenue"
                            value={formatKES(doFinance.netRevenue)}
                            icon={Award}
                          />
                        </div>
                      </PosSectionCard>
                    )}

                    {doHealth && (
                      <PosSectionCard
                        title="Direct orders integration health"
                        subtitle="Sync state and error monitoring for connected sales channels"
                        icon={Activity}
                      >
                        {!doHealth.integrations?.length ? (
                          <PosEmptyState
                            icon={Activity}
                            title="No direct-order integrations configured."
                          />
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-[13px] min-w-[600px]">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                  <th className="p-2 font-medium">Integration</th>
                                  <th className="p-2 font-medium">Account</th>
                                  <th className="p-2 font-medium">Status</th>
                                  <th className="p-2 font-medium">Last sync</th>
                                  <th className="p-2 font-medium text-right">Warnings</th>
                                  <th className="p-2 font-medium">Error</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {doHealth.integrations.map((integ) => (
                                  <tr key={integ.key} className="hover:bg-slate-50">
                                    <td className="p-2 font-medium text-slate-900">
                                      {integ.name}
                                    </td>
                                    <td className="p-2 text-slate-600">
                                      {integ.accountName || '—'}
                                    </td>
                                    <td className="p-2">
                                      <span
                                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${integ.status === 'connected' || integ.status === 'ok'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : integ.status === 'error'
                                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                                              : 'bg-slate-50 text-slate-600 border-slate-200'
                                          }`}
                                      >
                                        {integ.status}
                                      </span>
                                    </td>
                                    <td className="p-2 text-slate-600">
                                      {formatRelative(integ.lastSyncAt)}
                                    </td>
                                    <td className="p-2 text-right font-mono text-slate-700">
                                      {integ.warnings}
                                    </td>
                                    <td className="p-2 text-rose-600 truncate max-w-[220px]">
                                      {integ.error || '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </PosSectionCard>
                    )}
                  </>
                ) : (
                  <div className="bg-white border border-slate-200 rounded p-2">
                    <PosEmptyState
                      icon={ShoppingBag}
                      title="No Direct Orders analytics available."
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ── Shared Helper Components ─────────────────────────────────────────────────
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded p-2 space-y-2 min-w-0">
      <p className="text-[13px] font-medium text-slate-500">{label}</p>
      <p className="text-[13px] font-semibold text-slate-900 truncate">{value}</p>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  disabled,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-medium text-slate-600">{label}</label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full bg-white border border-slate-200 rounded px-2.5 pr-7 py-2 text-[12px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-950/20 focus:border-blue-950/40 disabled:bg-slate-100 disabled:text-slate-500 appearance-none"
        >
          {children}
        </select>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    </div>
  );
}

function SocialStatCard({
  label,
  value,
  rawValue,
  previous,
  available = true,
  tooltip,
  icon,
}: {
  label: string;
  value: string;
  rawValue?: number | null;
  previous?: number | null;
  available?: boolean;
  tooltip?: string;
  icon?: React.ReactNode;
}) {
  const prevVal = previous ?? null;
  const d = calcDelta(rawValue ?? null, prevVal);
  return (
    <div className="bg-white border border-slate-200 rounded p-2 space-y-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <span
          className="text-[12px] font-medium text-slate-500 flex items-center gap-1 truncate"
          title={tooltip}
        >
          {label}
          {tooltip && <Info className="w-3 h-3 text-slate-400 shrink-0" />}
        </span>
        {icon && <span className="text-slate-400 shrink-0">{icon}</span>}
      </div>
      <div className="text-[16px] font-semibold text-slate-900 leading-tight truncate">
        {available ? value : '—'}
      </div>
      {previous !== undefined && (
        <div className="text-[11px]">
          {!available ? (
            <span className="text-slate-400">Not exposed by platform</span>
          ) : d === null ? (
            <span className="text-slate-400">No previous-period data</span>
          ) : (
            <span
              className={`inline-flex items-center gap-0.5 ${d >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
            >
              {d >= 0 ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {Math.abs(d).toFixed(1)}% vs previous
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function SocialMetricCell({
  m,
  formatter,
}: {
  m: SocialMetric;
  formatter?: (n: number) => string;
}) {
  if (!m.available) {
    return (
      <span className="text-slate-400" title="Not exposed by this platform">
        —
      </span>
    );
  }
  if (m.value === null) return <span className="text-slate-400">—</span>;
  return <span>{formatter ? formatter(m.value) : formatCompactNum(m.value)}</span>;
}

function SocialPlatformBadge({ platform }: { platform: SocialPlatformId }) {
  const meta = SOCIAL_PLATFORM_META[platform];
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
      <span>{SOCIAL_PLATFORM_LABEL[platform]}</span>
    </span>
  );
}

function WaDeltaBadge({
  current,
  previous,
}: {
  current: number | null;
  previous: number | null;
}) {
  if (current === null || previous === null || previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 0.5) {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] text-slate-500">
        <FiMinus className="w-3 h-3" />
        0%
      </span>
    );
  }
  const up = pct > 0;
  const Icon = up ? FiTrendingUp : FiTrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[12px] font-medium ${up ? 'text-emerald-600' : 'text-rose-600'
        }`}
    >
      <Icon className="w-3 h-3" />
      {up ? '+' : ''}
      {pct.toFixed(1)}%
    </span>
  );
}

function WaKpiCard({
  label,
  icon: Icon,
  metric,
  hint,
  format = 'number',
}: {
  label: string;
  icon: IconType;
  metric: WaMetricValue;
  hint?: string;
  format?: 'number' | 'currency' | 'percent' | 'duration';
}) {
  const formatted =
    format === 'currency'
      ? formatCurrencyDecimals(metric.value)
      : format === 'percent'
        ? formatPercentRaw(metric.value)
        : format === 'duration'
          ? formatDuration(metric.value)
          : formatNum(metric.value);
  const showDelta =
    metric.available && metric.previous !== null && metric.previous !== 0;
  return (
    <div className="bg-white border border-slate-200 rounded p-2">
      <div className="flex items-center justify-between gap-1 min-h-[24px]">
        <div className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </div>
        {showDelta && <WaDeltaBadge current={metric.value} previous={metric.previous} />}
      </div>
      <p className="mt-1 text-[12px] text-slate-500 truncate">{label}</p>
      <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">
        {metric.available ? formatted : <span className="text-slate-300">—</span>}
      </p>
      {hint && <p className="text-[11px] text-slate-400 truncate">{hint}</p>}
    </div>
  );
}

function WaSectionHeader({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: IconType;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 pt-1">
      <div className="w-7 h-7 rounded bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[13px] font-semibold text-slate-900">{title}</h2>
        {description && <p className="text-[12px] text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function WaMessagingChart({
  series,
  loading,
}: {
  series: WaMessagingSeriesPoint[];
  loading: boolean;
}) {
  if (loading && series.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-[13px] text-slate-500">
        <FiLoader className="w-4 h-4 animate-spin mr-2" />
        Loading activity…
      </div>
    );
  }
  if (series.length === 0) {
    return (
      <div className="h-44 flex flex-col items-center justify-center text-[13px] text-slate-500">
        <FiMessageSquare className="w-5 h-5 text-slate-300 mb-1" />
        No messaging activity in this period.
      </div>
    );
  }

  const data = series.map((p) => ({
    ...p,
    shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date,
  }));

  return (
    <div>
      <div className="flex items-center gap-3 flex-wrap mb-2">
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-[#172554]" />
          Sent
        </span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-emerald-500" />
          Delivered
        </span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-indigo-500" />
          Read
        </span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-rose-500" />
          Failed
        </span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-amber-500" />
          Incoming
        </span>
      </div>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
            barGap={1}
            barCategoryGap="8%"
          >
            <XAxis
              dataKey="shortDate"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
              interval="preserveStartEnd"
              minTickGap={20}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
              contentStyle={{ fontSize: 12, borderRadius: 6, border: '1px solid #e2e8f0' }}
              labelStyle={{ color: '#0f172a', fontWeight: 600 }}
            />
            <Bar dataKey="sent" fill="#172554" radius={0} />
            <Bar dataKey="delivered" fill="#10b981" radius={0} />
            <Bar dataKey="read" fill="#6366f1" radius={0} />
            <Bar dataKey="failed" fill="#f43f5e" radius={0} />
            <Bar dataKey="incoming" fill="#f59e0b" radius={0} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function WaConnectionStatusPill({ state }: { state: WaConnectionInfo['state'] }) {
  const map = {
    connected: {
      label: 'Connected',
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      text: 'text-emerald-700',
      dot: 'bg-emerald-500',
    },
    connecting: {
      label: 'Connecting',
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      text: 'text-amber-700',
      dot: 'bg-amber-500',
    },
    disconnected: {
      label: 'Disconnected',
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      text: 'text-slate-600',
      dot: 'bg-slate-400',
    },
    expired: {
      label: 'Connection expired',
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      text: 'text-orange-700',
      dot: 'bg-orange-500',
    },
    action_required: {
      label: 'Action required',
      bg: 'bg-rose-50',
      border: 'border-rose-200',
      text: 'text-rose-700',
      dot: 'bg-rose-500',
    },
    error: {
      label: 'Error',
      bg: 'bg-rose-50',
      border: 'border-rose-200',
      text: 'text-rose-700',
      dot: 'bg-rose-500',
    },
  } as const;
  const m = map[state] ?? map.disconnected;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[13px] font-medium ${m.bg} ${m.border} ${m.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

function WaHealthDot({
  status,
}: {
  status: 'ok' | 'degraded' | 'down' | 'expiring' | 'expired';
}) {
  const color =
    status === 'ok'
      ? 'bg-emerald-500'
      : status === 'degraded' || status === 'expiring'
        ? 'bg-amber-500'
        : 'bg-rose-500';
  return <span className={`w-2 h-2 rounded-full ${color}`} />;
}

function WaField({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: IconType;
  label: string;
  value: string | null;
  mono?: string | null;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
      <span className="text-slate-500 w-28 shrink-0">{label}</span>
      <div className="min-w-0 flex-1">
        <p className="text-slate-800 truncate">{value ?? '—'}</p>
        {mono && <p className="text-[12px] text-slate-400 font-mono truncate">{mono}</p>}
      </div>
    </div>
  );
}

function PosKpiCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>
      <p className="text-[12px] text-slate-500 truncate">{label}</p>
      <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">{value}</p>
      {hint && <p className="text-[11px] text-slate-400 truncate">{hint}</p>}
    </div>
  );
}

function PosBanner({ kind, message }: { kind: 'error' | 'success' | 'info'; message: string }) {
  const palette =
    kind === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-700'
      : kind === 'success'
        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
        : 'bg-slate-50 border-slate-200 text-slate-700';
  const Icon = kind === 'error' ? AlertCircle : kind === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`${palette} border rounded p-2 text-[13px] flex items-center gap-2`}>
      <Icon className="w-4 h-4 shrink-0" />
      <span className="flex-1 min-w-0">{message}</span>
    </div>
  );
}

function PosSectionCard({
  title,
  subtitle,
  icon: Icon,
  action,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && (
            <span className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
              <Icon className="w-3.5 h-3.5" />
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <h3 className="text-[13px] font-semibold text-slate-800 truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function PosEmptyState({
  icon: Icon,
  title,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-2 gap-2 text-[13px] text-slate-500">
      <Icon className="w-5 h-5 text-slate-300" />
      <p className="font-medium text-slate-600">{title}</p>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

function PosLoadingBlock({ rows = 3, height = 96 }: { rows?: number; height?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-slate-100 rounded animate-pulse" style={{ height }} />
      ))}
    </div>
  );
}