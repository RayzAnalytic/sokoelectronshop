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
import { FaFacebook, FaGlobe, FaInstagram, FaTiktok, FaWhatsapp } from 'react-icons/fa';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { adminApi } from '@/lib/admin-api';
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
type PageTab = AnalyticsTab | 'pos';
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

interface AnalyticsDataMap {
  traffic?: AnalyticsTrafficResponse;
  sales?: AnalyticsSalesResponse;
  customers?: AnalyticsCustomersResponse;
  products?: AnalyticsProductsResponse;
  channels?: AnalyticsChannelsResponse;
}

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
  shifts?: Array<{ id: string; label: string; revenue: number; transactions: number }>;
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

const VALID_TABS: PageTab[] = ['traffic', 'sales', 'customers', 'products', 'channels', 'pos'];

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
  Other: Target,
};

const formatKES = (val: number | null | undefined) => {
  if (val == null) return '—';
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(val);
};

const formatNum = (val: number | null | undefined) => {
  if (val == null) return '—';
  return new Intl.NumberFormat('en-KE').format(val);
};

const formatPct = (val: number | null | undefined) => {
  if (val == null) return '—';
  return `${(val * 100).toFixed(1)}%`;
};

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
  const initialTabParam = searchParams.get('tab') as PageTab | null;
  const initialTab: PageTab =
    initialTabParam && VALID_TABS.includes(initialTabParam) ? initialTabParam : 'traffic';

  const [refreshTick, setRefreshTick] = useState(0);
  const [dateRange, setDateRange] = useState<AnalyticsRange>('7days');
  const [areaMetric, setAreaMetric] = useState<AreaMetric>('sessions');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PageTab>(initialTab);

  const [reportData, setReportData] = useState<AnalyticsDataMap>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCartDay, setSelectedCartDay] = useState<string | null>(null);
  const [cartModalOpen, setCartModalOpen] = useState(false);
  const [selectedProductPerf, setSelectedProductPerf] = useState<AnalyticsProductPerfRow | null>(null);

  // POS Analytics state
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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  }, []);

  // Load Store / Admin Analytics tabs (traffic, sales, customers, products, channels)
  useEffect(() => {
    if (activeTab === 'pos') return;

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

  // Load POS Analytics tab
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

  const handleGlobalRangeChange = (next: AnalyticsRange) => {
    setDateRange(next);
    const mapped = mapGlobalToPosRange(next);
    const bounds = computePosRange(mapped);
    setPosFilters((f) => ({ ...f, range: mapped, from: bounds.from, to: bounds.to }));
    setCustomFrom(bounds.from);
    setCustomTo(bounds.to);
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
    if (activeTab === 'pos') {
      setRefreshTick((t) => t + 1);
      showToast('Refreshed POS analytics');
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

  const handleExportCsv = () => {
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
          [esc(r.name), esc(r.sku), esc(r.views), esc(r.purchases), esc(r.revenue), esc(r.stock), esc(r.conversion)].join(',')
        );
      }
    } else if (activeTab === 'channels' && reportData.channels) {
      rows.push('Channel,Share %,Visitors,Orders,Revenue,Conversion');
      for (const ch of reportData.channels.channels ?? []) {
        rows.push(
          [esc(ch.name), esc(ch.share), esc(ch.visitors), esc(ch.orders), esc(ch.revenue), esc(ch.convRate)].join(',')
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

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      activeTab === 'pos'
        ? `pos-analytics-${posFilters.from}-${posFilters.to}.csv`
        : `analytics-${activeTab}-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${activeTab.toUpperCase()} CSV`);
  };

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

  // POS memos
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

  const activeLoading = activeTab === 'pos' ? posLoading : isLoading;
  const activeError = activeTab === 'pos' ? posError : error;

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

            {activeTab !== 'pos' ? (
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
            ) : (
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
                      <div className="space-y-2">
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
                          <div className="space-y-2">
                            <label className="block text-[12px] font-medium text-slate-600">From</label>
                            <input
                              type="date"
                              value={customFrom}
                              onChange={(e) => setCustomFrom(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded p-2 text-[13px] text-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="block text-[12px] font-medium text-slate-600">To</label>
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
            )}

            {activeTab === 'pos' && (
              <>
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

      <main className="max-w-[1700px] mx-auto p-2 space-y-2">
        {activeError && !activeLoading && (
          <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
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

        {activeTab !== 'pos' && isLoading ? (
          <div className="space-y-2">
            <div className="h-20 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-64 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-56 bg-slate-100 rounded w-full animate-pulse" />
          </div>
        ) : (
          <>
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
                      delta: sales.summary.deltas?.revenueGrowth?.delta ?? `${sales.summary.revenueGrowth}%`,
                      positive:
                        sales.summary.deltas?.revenueGrowth?.positive ?? sales.summary.revenueGrowth >= 0,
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
                          className="inline-flex items-center gap-2 p-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[15px] font-medium"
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
          </>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded p-2 space-y-2 min-w-0">
      <p className="text-[13px] font-medium text-slate-500">{label}</p>
      <p className="text-[13px] font-semibold text-slate-900 truncate">{value}</p>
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
          <div className="min-w-0 space-y-2">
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