'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  TrendingUp,
  TrendingDown,
  Download,
  AlertTriangle,
  X,
  ShoppingCart,
  Clock,
  CheckCircle2,
  Users,
  Package,
  RotateCcw,
  CreditCard,
  DollarSign,
  Calendar,
  UserPlus,
  RefreshCw,
  AlertCircle,
  Loader2,
  ArrowUpRight,
  Store,
  LayoutDashboard,
} from 'lucide-react';
import {
  FiDollarSign,
  FiShoppingCart,
  FiPackage,
  FiTrendingUp,
  FiCreditCard,
  FiPhone,
  FiClock,
  FiRotateCcw,
  FiActivity,
  FiCheckCircle,
  FiXCircle,
  FiPlus,
  FiMonitor,
  FiBarChart2,
  FiShoppingBag,
  FiArrowRight,
  FiTrendingDown,
  FiMinus,
  FiEye,
  FiUser,
  FiUsers,
  FiCalendar,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';

import { adminApi } from '@/lib/admin-api';
import type {
  OverviewQuery,
  OverviewRange,
  OverviewResponse,
  OverviewKpi,
  OverviewTopProduct,
  OverviewLowStockRow,
  OverviewModuleSummary,
} from '@/lib/admin-types';

type UiDateRange = 'Today' | '7d' | '30d' | '90d' | 'Custom';
type OverviewTab = 'store' | 'pos';

const BLUE = '#172554';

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
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:')) {
    return s;
  }
  const clean = s.startsWith('/') ? s : `/${s}`;
  return `${BACKEND_URL}${clean}`;
}

const UI_TO_API_RANGE: Record<UiDateRange, OverviewRange> = {
  Today: 'today',
  '7d': '7d',
  '30d': '30d',
  '90d': '90d',
  Custom: 'custom',
};

const KPI_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  DollarSign,
  Calendar,
  ShoppingCart,
  Clock,
  CheckCircle2,
  Users,
  Package,
  AlertTriangle,
  RotateCcw,
  CreditCard,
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

/* -------------------------------------------------------------------------- */
/*  POS Overview Types & Helpers                                              */
/* -------------------------------------------------------------------------- */

type PosKpiValue = {
  value: number | null;
  previous: number | null;
  available: boolean;
};

type PosOverviewKpis = {
  todayRevenue: PosKpiValue;
  completedTransactions: PosKpiValue;
  productsSold: PosKpiValue;
  averageTransactionValue: PosKpiValue;
  cashPayments: PosKpiValue;
  mpesaPayments: PosKpiValue;
  pendingPayments: PosKpiValue;
  refunds: PosKpiValue;
};

type SalesPoint = {
  date: string;
  revenue: number;
  transactions: number;
  cash: number;
  mpesa: number;
};

type PosTransaction = {
  id: string;
  receiptNumber: string;
  createdAt: string;
  customerName: string | null;
  itemsCount: number;
  total: number;
  paymentMethod: string;
  paymentStatus: 'completed' | 'pending' | 'failed' | 'refunded';
  cashierName: string;
};

type BestSellingProduct = {
  id: string;
  name: string;
  sku: string;
  image: string | null;
  quantitySold: number;
  revenue: number;
};

type CashierActivity = {
  id: string;
  name: string;
  shiftActive: boolean;
  shiftStartedAt: string | null;
  totalSales: number;
  transactionCount: number;
  cashDrawerStatus: 'open' | 'closed' | null;
};

type PosOverviewData = {
  kpis: PosOverviewKpis;
  series: SalesPoint[];
  recentTransactions: PosTransaction[];
  bestSellers: BestSellingProduct[];
  cashiers: CashierActivity[];
  shift: {
    active: boolean;
    cashierName: string | null;
    startedAt: string | null;
    terminal: string | null;
  } | null;
};

const POS_STATUS_STYLES: Record<PosTransaction['paymentStatus'], string> = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  pending: 'bg-amber-50 text-amber-700 border-amber-100',
  failed: 'bg-rose-50 text-rose-700 border-rose-100',
  refunded: 'bg-slate-50 text-slate-600 border-slate-200',
};

const POS_STATUS_LABELS: Record<PosTransaction['paymentStatus'], string> = {
  completed: 'Completed',
  pending: 'Pending',
  failed: 'Failed',
  refunded: 'Refunded',
};

function formatNumber(v: number | null): string {
  if (v === null) return '—';
  return new Intl.NumberFormat('en-KE').format(v);
}

function formatCurrency(v: number | null, currency = 'KES'): string {
  if (v === null) return '—';
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(v);
}

function formatPercent(v: number | null): string {
  if (v === null) return '—';
  return `${v.toFixed(1)}%`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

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

function todayLabel(): string {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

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

  const [activeTab, setActiveTab] = useState<OverviewTab>(() =>
    tabParam === 'pos' ? 'pos' : 'store',
  );

  useEffect(() => {
    if (tabParam === 'pos') setActiveTab('pos');
    else if (tabParam === 'store') setActiveTab('store');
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

  const [data, setData] = useState<OverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [posData, setPosData] = useState<PosOverviewData | null>(null);
  const [posLoading, setPosLoading] = useState(false);
  const [posError, setPosError] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<OverviewTopProduct | null>(null);
  const [restockProduct, setRestockProduct] = useState<OverviewLowStockRow | null>(null);
  const [restockQty, setRestockQty] = useState(10);
  const [restockError, setRestockError] = useState<string | null>(null);
  const [isRestocking, setIsRestocking] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadStoreData = useCallback(
    async (signal?: AbortSignal) => {
      const query: OverviewQuery = { range: UI_TO_API_RANGE[dateRange] };
      if (dateRange === 'Custom') {
        if (!appliedCustom?.start || !appliedCustom?.end) return;
        query.start = appliedCustom.start;
        query.end = appliedCustom.end;
      }
      const res = await adminApi.overview.get(query, signal);
      if (signal?.aborted) return;
      if (res.error) {
        setError(res.error);
        setData(null);
      } else {
        setData(res);
        setError(null);
      }
    },
    [dateRange, appliedCustom],
  );

  const loadPosData = useCallback(
    async (signal?: AbortSignal) => {
      const period = UI_TO_API_RANGE[dateRange];
      if (period === 'custom' && (!appliedCustom?.start || !appliedCustom?.end)) return;
      setPosLoading(true);
      setPosError(null);
      try {
        const query: Record<string, unknown> = { period };
        if (period === 'custom' && appliedCustom) {
          query.from = appliedCustom.start;
          query.to = appliedCustom.end;
        }
        const res = (await adminApi.pos.overview.get(query, signal)) as PosOverviewData & {
          error?: string;
        };
        if (signal?.aborted) return;
        if (res?.error) {
          setPosError(res.error ?? 'Could not load POS overview.');
          setPosData(null);
        } else {
          setPosData(res);
        }
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
        setPosError('Could not load POS overview.');
        setPosData(null);
      } finally {
        if (!signal?.aborted) setPosLoading(false);
      }
    },
    [dateRange, appliedCustom],
  );

  useEffect(() => {
    if (activeTab !== 'store') return;
    const ac = new AbortController();
    setIsLoading(true);
    setError(null);
    loadStoreData(ac.signal)
      .catch((err) => {
        if (ac.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (!ac.signal.aborted) setIsLoading(false);
      });
    return () => ac.abort();
  }, [activeTab, loadStoreData]);

  useEffect(() => {
    if (activeTab !== 'pos') return;
    const ac = new AbortController();
    void loadPosData(ac.signal);
    return () => ac.abort();
  }, [activeTab, loadPosData]);

  const handleRefresh = async () => {
    try {
      if (activeTab === 'store') {
        const rangeKey =
          dateRange === 'Custom' && appliedCustom
            ? `custom:${appliedCustom.start}..${appliedCustom.end}`
            : UI_TO_API_RANGE[dateRange];
        await adminApi.overview.refreshCache({ range: rangeKey });
        setIsLoading(true);
        await loadStoreData();
        setIsLoading(false);
        showToast('Store overview refreshed');
      } else {
        await loadPosData();
        showToast('POS overview refreshed');
      }
    } catch {
      setIsLoading(false);
      showToast('Refresh failed');
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    if (activeTab === 'pos') {
      if (!posData) {
        showToast('No POS data to export');
        return;
      }
      const rows: string[] = ['Section,Name,Metric,Extra'];
      const pk = posData.kpis;
      rows.push([esc('POS KPI'), esc("Today's Sales"), esc(formatCurrency(pk.todayRevenue.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('Transactions'), esc(formatNumber(pk.completedTransactions.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('Products Sold'), esc(formatNumber(pk.productsSold.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('Cash Payments'), esc(formatCurrency(pk.cashPayments.value)), ''].join(','));
      rows.push([esc('POS KPI'), esc('M-Pesa Payments'), esc(formatCurrency(pk.mpesaPayments.value)), ''].join(','));
      for (const tx of posData.recentTransactions ?? []) {
        rows.push(
          [
            esc('POS Transaction'),
            esc(tx.receiptNumber),
            esc(formatCurrency(tx.total)),
            esc(`${tx.paymentMethod} · ${tx.cashierName}`),
          ].join(','),
        );
      }
      for (const p of posData.bestSellers ?? []) {
        rows.push(
          [esc('POS Best Seller'), esc(p.name), esc(formatCurrency(p.revenue)), esc(`${p.quantitySold} sold`)].join(','),
        );
      }
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pos-overview-${UI_TO_API_RANGE[dateRange]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported POS overview CSV');
      return;
    }

    if (!data) {
      showToast('No dashboard data to export');
      return;
    }
    const rows: string[] = ['Section,Name,Metric,Extra'];
    for (const k of data.kpis ?? []) {
      rows.push([esc('KPI'), esc(k.title), esc(`${k.prefix ?? ''}${k.value}${k.suffix ?? ''}`), esc(`${k.change}%`)].join(','));
    }
    for (const m of data.module_summaries ?? []) {
      rows.push([esc('Module'), esc(m.title), esc(m.metric), esc(m.subtext)].join(','));
    }
    for (const p of data.top_products ?? []) {
      rows.push([esc('Top Product'), esc(p.name), esc(`KES ${p.revenue}`), esc(`${p.sold} sold`)].join(','));
    }
    for (const o of data.recent_orders ?? []) {
      rows.push([esc('Recent Order'), esc(o.orderNumber), esc(`KES ${o.amount}`), esc(`${o.customer} · ${o.status}`)].join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `overview-${UI_TO_API_RANGE[dateRange]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported overview CSV');
  };

  const formatKES = useCallback(
    (val: number) =>
      new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 0,
      }).format(val),
    [],
  );

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProduct) return;
    if (!restockQty || restockQty < 1) {
      setRestockError('Enter a quantity of at least 1.');
      return;
    }
    setIsRestocking(true);
    setRestockError(null);
    try {
      await adminApi.inventory.adjust({
        productId: restockProduct.id,
        type: 'Add',
        quantity: restockQty,
        reason: 'Restock from dashboard',
      });
      showToast(`Added ${restockQty} unit${restockQty === 1 ? '' : 's'} to ${restockProduct.name}`);
      setRestockProduct(null);
      setRestockQty(10);
      try {
        await adminApi.overview.refreshCache({ range: UI_TO_API_RANGE[dateRange] });
      } catch { }
      await loadStoreData();
    } catch (err) {
      setRestockError(err instanceof Error ? err.message : 'Restock failed.');
      showToast('Restock failed');
    } finally {
      setIsRestocking(false);
    }
  };

  const kpis: OverviewKpi[] = data?.kpis ?? [];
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

  const totalOrdersForPie = useMemo(
    () => orderStatus.reduce((sum, s) => sum + (s.value || 0), 0),
    [orderStatus],
  );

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
  const periodLabel =
    dateRange === 'Today'
      ? 'Today'
      : dateRange === '7d'
        ? 'Last 7 days'
        : dateRange === '30d'
          ? 'Last 30 days'
          : dateRange === '90d'
            ? 'Last 90 days'
            : 'Custom range';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-3">
      {toast && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-2 py-2 rounded-sm shadow-lg flex items-center gap-2 text-[13px]">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-2 py-1.5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[15px] font-semibold text-slate-900">Overview</h1>
            <div className="inline-flex items-center rounded border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => switchTab('store')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] font-medium transition ${activeTab === 'store'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Store Overview
              </button>
              <button
                type="button"
                onClick={() => switchTab('pos')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] font-medium transition ${activeTab === 'pos'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Store className="w-3.5 h-3.5" />
                POS Overview
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-between lg:justify-end">
            <button
              onClick={handleRefresh}
              disabled={activeTab === 'store' ? isLoading : posLoading}
              className="bg-white border border-slate-200 rounded p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${(activeTab === 'store' ? isLoading : posLoading) ? 'animate-spin' : ''
                  }`}
              />
            </button>

            <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
              {(['Today', '7d', '30d', '90d', 'Custom'] as UiDateRange[]).map((range) => (
                <button
                  key={range}
                  onClick={() => setDateRange(range)}
                  className={`px-2.5 py-1 rounded text-[13px] font-medium transition ${dateRange === range
                      ? 'bg-white text-blue-950 shadow'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {range}
                </button>
              ))}
            </div>

            {dateRange === 'Custom' && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700"
                />
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="bg-white border border-slate-200 rounded px-2 py-1 text-[12px] text-slate-700"
                />
                <button
                  onClick={() => {
                    if (!customStart || !customEnd) {
                      showToast('Select both start and end dates');
                      return;
                    }
                    setAppliedCustom({ start: customStart, end: customEnd });
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-medium px-2 py-1 rounded transition"
                >
                  Apply
                </button>
              </div>
            )}

            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[13px] font-medium px-2.5 py-1.5 rounded transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>

            <Link
              href="/admin/pos/sales"
              className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium px-3 py-1.5 rounded transition"
            >
              <FiPlus className="h-3.5 w-3.5" />
              <span>New Sale</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ================================================================== */}
      {/*  TAB 1: STORE OVERVIEW                                             */}
      {/* ================================================================== */}
      {activeTab === 'store' && (
        <main className="max-w-[1700px] mx-auto px-0.5 py-1.5 space-y-1.5">
          {error && !isLoading && (
            <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-red-700">Couldn&apos;t load the dashboard</p>
                <p className="text-red-600 mt-0.5">{error}</p>
              </div>
              <button
                onClick={handleRefresh}
                className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-2 py-1 rounded text-[13px]"
              >
                Retry
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
            {kpis.map((kpi) => (
              <StoreKpiCard key={kpi.id} kpi={kpi} isLoading={isLoading} />
            ))}
            {!isLoading && kpis.length === 0 && (
              <p className="col-span-full text-[13px] text-slate-400 italic text-center py-2">
                No KPI data available.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
              <h2 className="text-[13px] font-semibold text-slate-900 mb-1.5">Revenue</h2>
              {isLoading ? (
                <div className="h-56 bg-slate-100 rounded animate-pulse" />
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChart} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} />
                      <YAxis
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        tickFormatter={(val) => `${val / 1000}k`}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                        formatter={(value: unknown) => [formatKES(Number(value)), 'Revenue']}
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '2px',
                          color: '#0f172a',
                          fontSize: '13px',
                        }}
                      />
                      <Bar dataKey="revenue" fill={BLUE} radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <h2 className="text-[13px] font-semibold text-slate-900 mb-1.5">Order Status</h2>
              {isLoading ? (
                <div className="h-56 bg-slate-100 rounded animate-pulse" />
              ) : orderStatus.length === 0 ? (
                <p className="text-[13px] text-slate-400 italic py-6 text-center">
                  No orders in this range.
                </p>
              ) : (
                <>
                  <div className="h-40 w-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={orderStatus}
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={64}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {orderStatus.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: unknown) => [`${value} orders`, 'Count']}
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: '2px',
                            color: '#0f172a',
                            fontSize: '13px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[15px] font-bold text-slate-900">
                        {totalOrdersForPie.toLocaleString()}
                      </span>
                      <span className="text-[12px] text-slate-500">Orders</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-slate-100">
                    {orderStatus.map((item) => (
                      <div key={item.name} className="flex items-center gap-1.5 text-[12px]">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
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
                <Link href="/admin/orders" className="text-[13px] font-medium text-blue-950 hover:underline">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentOrders.length === 0 ? (
                  <p className="text-[13px] text-slate-400 italic py-4 text-center">No recent orders.</p>
                ) : (
                  recentOrders.map((ord) => (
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
                        <p className="font-semibold text-slate-900">{formatKES(ord.amount)}</p>
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[12px] font-medium border ${STATUS_STYLES[ord.status] || 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                        >
                          {ord.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <h2 className="text-[13px] font-semibold text-slate-900">Low Stock</h2>
                </div>
                <span className="text-[12px] font-medium bg-red-50 text-red-600 px-2 py-0.5 rounded border border-red-100">
                  {lowStock.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {lowStock.length === 0 ? (
                  <p className="text-[13px] text-slate-400 italic py-4 text-center">All stocked up.</p>
                ) : (
                  lowStock.map((item) => {
                    const img = resolveImageUrl(item.image);
                    return (
                      <div
                        key={item.id}
                        className="py-1.5 flex items-center justify-between gap-2 text-[13px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ThumbImage
                            src={img}
                            alt={item.name}
                            className="w-7 h-7 rounded border border-slate-200 shrink-0"
                            iconClassName="w-3.5 h-3.5"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 line-clamp-1">{item.name}</p>
                            <p className="text-[12px] text-red-600 font-medium">{item.stock} left</p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setRestockError(null);
                            setRestockQty(10);
                            setRestockProduct(item);
                          }}
                          className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-2 py-1 rounded text-[12px] transition shrink-0"
                        >
                          Restock
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[13px] font-semibold text-slate-900">Top Products</h2>
                <Link href="/admin/products" className="text-[13px] font-medium text-blue-950 hover:underline">
                  View all
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="py-1.5 px-2 font-medium">Product</th>
                      <th className="py-1.5 px-2 font-medium text-right">Sold</th>
                      <th className="py-1.5 px-2 font-medium text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topProducts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-4 text-center text-slate-400 text-[13px]">
                          No product sales yet.
                        </td>
                      </tr>
                    ) : (
                      topProducts.map((p) => {
                        const img = resolveImageUrl(p.image);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => setSelectedProduct(p)}
                            className="hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <td className="py-1.5 px-2 flex items-center gap-2">
                              <ThumbImage
                                src={img}
                                alt={p.name}
                                className="w-7 h-7 rounded border border-slate-200 shrink-0"
                                iconClassName="w-3.5 h-3.5"
                              />
                              <span className="font-medium text-slate-900 line-clamp-1">{p.name}</span>
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-700">{p.sold}</td>
                            <td className="py-1.5 px-2 text-right font-semibold text-slate-900">
                              {formatKES(p.revenue)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-blue-950" />
                  <h2 className="text-[13px] font-semibold text-slate-900">New Customers</h2>
                </div>
                <Link href="/admin/customers" className="text-[13px] font-medium text-blue-950 hover:underline">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentCustomers.length === 0 ? (
                  <p className="text-[13px] text-slate-400 italic py-4 text-center">No customers yet.</p>
                ) : (
                  recentCustomers.map((c) => (
                    <div key={c.id} className="py-1.5 flex items-center justify-between gap-2 text-[13px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-7 w-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                          {c.avatar}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{c.name}</p>
                          <p className="text-[12px] text-slate-400 truncate">{c.email}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-semibold text-slate-900">{formatKES(c.spent)}</p>
                        <p className="text-[12px] text-slate-400">{c.orders} orders</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {(topCategories.length > 0 || paymentMethods.length > 0 || recentTransactions.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-[13px] font-semibold text-slate-900">Top Categories</h2>
                  <Link href="/admin/categories" className="text-[13px] font-medium text-blue-950 hover:underline">
                    View all
                  </Link>
                </div>
                <div className="space-y-1.5">
                  {topCategories.length === 0 ? (
                    <p className="text-[13px] text-slate-400 italic py-4 text-center">No category sales yet.</p>
                  ) : (
                    topCategories.map((cat) => (
                      <div
                        key={cat.name}
                        className="flex items-center justify-between gap-2 py-1 text-[13px] border-b border-slate-50 last:border-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                          <span className="font-medium text-slate-800 truncate">{cat.name}</span>
                          <span className="text-[12px] text-slate-400 shrink-0">{cat.products} items</span>
                        </div>
                        <span className="font-semibold text-slate-900 shrink-0">{formatKES(cat.revenue)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-[13px] font-semibold text-slate-900">Payment Methods</h2>
                  <Link href="/admin/payments" className="text-[13px] font-medium text-blue-950 hover:underline">
                    View all
                  </Link>
                </div>
                <div className="space-y-2">
                  {paymentMethods.length === 0 ? (
                    <p className="text-[13px] text-slate-400 italic py-4 text-center">No settled payments in range.</p>
                  ) : (
                    paymentMethods.map((pm) => (
                      <div key={pm.name} className="space-y-1 text-[13px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800 truncate">{pm.name}</span>
                          <span className="font-semibold text-slate-900 shrink-0">
                            {formatKES(pm.amount)} ({pm.percentage}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 h-1.5 rounded overflow-hidden">
                          <div className="h-full rounded" style={{ width: `${pm.percentage}%`, backgroundColor: pm.color }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-[13px] font-semibold text-slate-900">Recent Transactions</h2>
                  <Link href="/admin/transactions" className="text-[13px] font-medium text-blue-950 hover:underline">
                    View all
                  </Link>
                </div>
                <div className="divide-y divide-slate-100">
                  {recentTransactions.length === 0 ? (
                    <p className="text-[13px] text-slate-400 italic py-4 text-center">No transactions yet.</p>
                  ) : (
                    recentTransactions.map((tx) => (
                      <div key={tx.id} className="py-1.5 flex items-center justify-between text-[13px]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-medium text-slate-900">{tx.ref}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 truncate">{tx.method}</span>
                          </div>
                          <p className="text-[12px] text-slate-400 truncate">
                            {tx.customer} · {tx.time}
                          </p>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <p className="font-semibold text-slate-900">{formatKES(tx.amount)}</p>
                          <span className="text-[12px] text-slate-500">{tx.status}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {moduleSummaries.length > 0 && (
            <div className="bg-white border border-slate-200 rounded p-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-slate-900">Admin Apps Summary</h2>
                <button
                  type="button"
                  onClick={() => switchTab('pos')}
                  className="text-[12px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1"
                >
                  <Store className="w-3.5 h-3.5" />
                  Open POS Overview
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                {moduleSummaries.map((mod) => {
                  const MIcon = KPI_ICON_MAP[mod.icon] ?? Package;
                  return (
                    <Link
                      key={mod.id}
                      href={mod.href}
                      className="bg-slate-50/60 hover:bg-slate-50 border border-slate-200 rounded p-2 flex flex-col justify-between transition group"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <MIcon className="h-3.5 w-3.5 text-blue-950 shrink-0" />
                          <span className="text-[12px] font-medium text-slate-600 truncate">{mod.title}</span>
                        </div>
                        {mod.attention > 0 ? (
                          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                            {mod.attention}
                          </span>
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-950 shrink-0" />
                        )}
                      </div>
                      <div className="mt-1">
                        <p className="text-[14px] font-bold text-slate-900 truncate">{mod.metric}</p>
                        <p className="text-[12px] text-slate-500 truncate">{mod.subtext}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      )}

      {/* ================================================================== */}
      {/*  TAB 2: POS OVERVIEW                                               */}
      {/* ================================================================== */}
      {activeTab === 'pos' && (
        <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
          <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
              <FiMonitor className="w-3.5 h-3.5 text-blue-950" />
              {posShift?.terminal ?? 'POS Terminal'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
              <span
                className={`w-2 h-2 rounded-full ${posShift?.active ? 'bg-emerald-500' : 'bg-slate-400'}`}
              />
              {posShift?.active ? 'Active shift' : 'No active shift'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
              <FiUser className="w-3.5 h-3.5 text-blue-950" />
              {posShift?.cashierName ?? 'Walk-in'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
              <FiClock className="w-3.5 h-3.5 text-blue-950" />
              {posShift?.startedAt ? `Since ${formatRelative(posShift.startedAt)}` : '—'}
            </span>
            <span className="flex-1" />
            <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500">
              <FiCalendar className="w-3.5 h-3.5 text-slate-400" />
              {todayLabel()}
            </span>
          </div>

          {posError && (
            <div className="bg-rose-50 border border-rose-200 rounded p-2 text-[13px] text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="flex-1">{posError}</span>
              <button
                type="button"
                onClick={() => void loadPosData()}
                className="bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 font-medium px-3 py-1 rounded text-[12px]"
              >
                Retry
              </button>
            </div>
          )}

          {posLoading && !posData ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-[92px] bg-white border border-slate-200 rounded animate-pulse" />
              ))}
            </div>
          ) : posKpis ? (
            <>
              <PosSectionHeader
                icon={FiDollarSign}
                title="Key metrics"
                description="Physical shop performance at a glance."
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                <PosKpiCard
                  label="POS Sales"
                  icon={FiDollarSign}
                  metric={posKpis.todayRevenue}
                  format="currency"
                  hint="Completed sales"
                />
                <PosKpiCard
                  label="Transactions"
                  icon={FiShoppingCart}
                  metric={posKpis.completedTransactions}
                  hint="Completed"
                />
                <PosKpiCard label="Products Sold" icon={FiPackage} metric={posKpis.productsSold} hint="Units" />
                <PosKpiCard
                  label="Avg Transaction"
                  icon={FiTrendingUp}
                  metric={posKpis.averageTransactionValue}
                  format="currency"
                />
                <PosKpiCard
                  label="Cash Payments"
                  icon={FiCreditCard}
                  metric={posKpis.cashPayments}
                  format="currency"
                  hint={cashShare != null ? `${cashShare.toFixed(0)}% of total` : undefined}
                />
                <PosKpiCard
                  label="M-Pesa Payments"
                  icon={FiPhone}
                  metric={posKpis.mpesaPayments}
                  format="currency"
                  hint={mpesaShare != null ? `${mpesaShare.toFixed(0)}% of total` : undefined}
                />
                <PosKpiCard
                  label="Pending"
                  icon={FiClock}
                  metric={posKpis.pendingPayments}
                  format="currency"
                  hint="Awaiting confirmation"
                />
                <PosKpiCard
                  label="Refunds & Returns"
                  icon={FiRotateCcw}
                  metric={posKpis.refunds}
                  format="currency"
                />
              </div>

              <PosSectionHeader
                icon={FiBarChart2}
                title="Sales performance"
                description={`Revenue, transaction volume and payment mix · ${periodLabel}`}
              />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[13px] font-semibold text-slate-800">Revenue &amp; transactions</h3>
                    <span className="text-[12px] text-slate-500">{periodLabel}</span>
                  </div>
                  <PosSalesChart series={posSeries} loading={posLoading} />
                </div>

                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[13px] font-semibold text-slate-800">Cash vs M-Pesa</h3>
                    <span className="text-[12px] text-slate-500">Total {formatCurrency(totalPosPayments)}</span>
                  </div>
                  <PosPaymentChart series={posSeries} loading={posLoading} />
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                      <p className="text-[11px] text-slate-500 truncate">Cash</p>
                      <p className="text-[13px] font-semibold text-slate-900 truncate">
                        {formatCurrency(totalCash)}
                      </p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                      <p className="text-[11px] text-slate-500 truncate">M-Pesa</p>
                      <p className="text-[13px] font-semibold text-slate-900 truncate">
                        {formatCurrency(totalMpesa)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <PosSectionHeader
                icon={FiActivity}
                title="Recent POS transactions"
                description="Latest POS activity from the physical shop."
                action={
                  <Link
                    href="/admin/transactions?tab=pos"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                  >
                    View all
                    <FiArrowRight className="w-3.5 h-3.5" />
                  </Link>
                }
              />
              <div className="bg-white border border-slate-200 rounded overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px] min-w-[900px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="py-2 px-2 font-medium">Receipt</th>
                        <th className="py-2 px-2 font-medium">Date &amp; time</th>
                        <th className="py-2 px-2 font-medium">Customer</th>
                        <th className="py-2 px-2 font-medium text-right">Items</th>
                        <th className="py-2 px-2 font-medium text-right">Total</th>
                        <th className="py-2 px-2 font-medium">Payment</th>
                        <th className="py-2 px-2 font-medium">Cashier</th>
                        <th className="py-2 px-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {posRecentTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">
                            No POS transactions yet for this period.
                          </td>
                        </tr>
                      ) : (
                        posRecentTransactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50">
                            <td className="py-2 px-2 font-mono font-medium text-blue-950">{tx.receiptNumber}</td>
                            <td className="py-2 px-2 text-slate-600">{formatDateTime(tx.createdAt)}</td>
                            <td className="py-2 px-2 text-slate-800">{tx.customerName || 'Walk-in Customer'}</td>
                            <td className="py-2 px-2 text-right font-mono text-slate-700">{tx.itemsCount}</td>
                            <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                              {formatCurrency(tx.total)}
                            </td>
                            <td className="py-2 px-2">
                              <div className="flex flex-col gap-1">
                                <span className="text-[12px] text-slate-600">{tx.paymentMethod}</span>
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border w-fit ${POS_STATUS_STYLES[tx.paymentStatus]
                                    }`}
                                >
                                  {tx.paymentStatus === 'completed' && <FiCheckCircle className="w-3 h-3" />}
                                  {tx.paymentStatus === 'pending' && <FiClock className="w-3 h-3" />}
                                  {tx.paymentStatus === 'failed' && <FiXCircle className="w-3 h-3" />}
                                  {POS_STATUS_LABELS[tx.paymentStatus]}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-slate-600">{tx.cashierName}</td>
                            <td className="py-2 px-2 text-right">
                              <Link
                                href={`/admin/transactions?tab=pos&receipt=${encodeURIComponent(tx.receiptNumber)}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700"
                              >
                                <FiEye className="w-3 h-3" />
                                View
                              </Link>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <div className="bg-white border border-slate-200 rounded">
                  <div className="px-2 py-2 border-b border-slate-100 flex items-center justify-between">
                    <PosSectionHeader
                      icon={FiShoppingBag}
                      title="Best-selling products"
                      description="Top performing items on the shop floor."
                    />
                  </div>
                  <div className="p-2">
                    {posBestSellers.length === 0 ? (
                      <p className="text-[13px] text-slate-500 text-center py-6">
                        No product sales in this period.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {posBestSellers.map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded p-2 min-w-0"
                          >
                            <ThumbImage
                              src={resolveImageUrl(p.image)}
                              alt={p.name}
                              className="w-9 h-9 rounded border border-slate-200 bg-white shrink-0"
                              iconClassName="w-4 h-4"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-medium text-slate-900 truncate">{p.name}</p>
                              <p className="text-[11px] text-slate-500 font-mono truncate">{p.sku}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[12px] font-semibold text-slate-900">
                                {formatNumber(p.quantitySold)} sold
                              </p>
                              <p className="text-[11px] text-slate-500">{formatCurrency(p.revenue)}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded">
                  <div className="px-2 py-2 border-b border-slate-100 flex items-center justify-between">
                    <PosSectionHeader
                      icon={FiUsers}
                      title="Cashier activity"
                      description="Shift status and cashier performance."
                    />
                    <Link
                      href="/admin/pos/management"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                    >
                      Manage
                      <FiArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <div className="p-2">
                    {posCashiers.length === 0 ? (
                      <p className="text-[13px] text-slate-500 text-center py-6">
                        No cashier activity available.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {posCashiers.map((c) => (
                          <CashierCard key={c.id} cashier={c} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded p-2 text-center text-[13px] text-slate-500">
              No POS data available for this period.
            </div>
          )}
        </main>
      )}

      {/* ================================================================== */}
      {/*  MODALS (PRODUCT DETAIL & RESTOCK)                                 */}
      {/* ================================================================== */}
      {selectedProduct &&
        (() => {
          const img = resolveImageUrl(selectedProduct.image);
          return (
            <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
              <div className="bg-white border-l border-slate-200 w-full max-w-md h-full p-2 overflow-y-auto shadow-xl flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="text-[13px] font-semibold text-slate-900">Product Details</h3>
                    <button
                      onClick={() => setSelectedProduct(null)}
                      className="text-slate-400 hover:text-slate-900 p-1.5 rounded hover:bg-slate-100 transition"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="w-full h-40 rounded bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">
                      <ThumbImage
                        src={img}
                        alt={selectedProduct.name}
                        className="w-full h-full"
                        iconClassName="w-8 h-8"
                      />
                    </div>
                    <div>
                      <span className="text-[13px] font-semibold text-blue-950 uppercase">
                        {selectedProduct.category}
                      </span>
                      <h2 className="text-[15px] font-bold text-slate-900 mt-0.5">{selectedProduct.name}</h2>
                      <p className="text-[13px] text-slate-500 font-mono mt-0.5">SKU: {selectedProduct.sku}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-white border border-slate-200 p-2 rounded">
                        <p className="text-[13px] text-slate-500">Units Sold</p>
                        <p className="text-[15px] font-bold text-slate-900 mt-0.5">{selectedProduct.sold}</p>
                      </div>
                      <div className="bg-white border border-slate-200 p-2 rounded">
                        <p className="text-[13px] text-slate-500">Revenue</p>
                        <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                          {formatKES(selectedProduct.revenue)}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-between py-2 border-b border-slate-100 text-[13px]">
                      <span className="text-slate-500">In Stock</span>
                      <span
                        className={`font-semibold ${selectedProduct.stock <= 5 ? 'text-red-600' : 'text-emerald-600'
                          }`}
                      >
                        {selectedProduct.stock} units
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => {
                      setRestockError(null);
                      setRestockQty(10);
                      setRestockProduct({
                        id: selectedProduct.id,
                        name: selectedProduct.name,
                        sku: selectedProduct.sku,
                        stock: selectedProduct.stock,
                        threshold: 0,
                        category: selectedProduct.category,
                        image: selectedProduct.image,
                      });
                      setSelectedProduct(null);
                    }}
                    className="flex-1 bg-blue-950 hover:bg-blue-900 text-white font-medium py-2 px-2 rounded text-[13px] transition"
                  >
                    Restock
                  </button>
                  <button
                    onClick={() => setSelectedProduct(null)}
                    className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium py-2 px-3 rounded text-[13px] transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {restockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded max-w-md w-full p-3 space-y-3 shadow-xl relative">
            <button
              onClick={() => {
                if (isRestocking) return;
                setRestockProduct(null);
                setRestockError(null);
              }}
              disabled={isRestocking}
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-900 p-1.5 rounded hover:bg-slate-100 transition disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <h3 className="text-[13px] font-semibold text-slate-900">Restock Inventory</h3>
              <p className="text-[13px] text-slate-500 mt-0.5">
                Add units to <span className="font-medium text-slate-900">{restockProduct.name}</span>
              </p>
            </div>

            <form onSubmit={handleRestock} className="space-y-2">
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1">Units to add</label>
                <input
                  type="number"
                  min={1}
                  value={restockQty}
                  onChange={(e) => setRestockQty(Number(e.target.value))}
                  disabled={isRestocking}
                  className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60"
                />
                <p className="text-[13px] text-slate-400 mt-1">Current stock: {restockProduct.stock} units</p>
              </div>

              {restockError && (
                <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]">
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                  <span className="text-red-700">{restockError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRestockProduct(null);
                    setRestockError(null);
                  }}
                  disabled={isRestocking}
                  className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2 py-2 rounded text-[13px] transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRestocking}
                  className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-2 py-2 rounded text-[13px] transition disabled:opacity-60"
                >
                  {isRestocking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isRestocking ? 'Adding…' : 'Confirm'}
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

function ThumbImage({
  src,
  alt,
  className,
  iconClassName = 'w-4 h-4',
}: {
  src: string;
  alt: string;
  className: string;
  iconClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span className={`${className} bg-slate-100 flex items-center justify-center text-slate-400`}>
        <Package className={iconClassName} />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={`${className} object-cover bg-slate-100`}
      onError={() => setFailed(true)}
    />
  );
}

function StoreKpiCard({ kpi, isLoading }: { kpi: OverviewKpi; isLoading: boolean }) {
  const Icon = KPI_ICON_MAP[kpi.icon] ?? DollarSign;

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded p-2 flex flex-col justify-between min-h-[78px]">
        <div className="space-y-1.5 animate-pulse">
          <div className="h-3 bg-slate-100 rounded w-1/2" />
          <div className="h-4 bg-slate-100 rounded w-3/4" />
          <div className="h-6 bg-slate-100 rounded w-full mt-1.5" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded p-2 flex flex-col justify-between min-h-[78px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <p className="text-[12px] font-medium text-slate-500 truncate">{kpi.title}</p>
          </div>
          <h3 className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
            {kpi.prefix}
            {kpi.value.toLocaleString(undefined, {
              minimumFractionDigits: kpi.decimals || 0,
              maximumFractionDigits: kpi.decimals || 0,
            })}
            {kpi.suffix}
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-0.5 text-[12px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${kpi.isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
            }`}
        >
          {kpi.isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {kpi.change > 0 ? `+${kpi.change}%` : `${kpi.change}%`}
        </span>
      </div>

      <div className="h-7 mt-1.5 -mx-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={kpi.sparklineData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
            <Bar dataKey="value" fill={BLUE} radius={[1, 1, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function DeltaBadge({ current, previous }: { current: number | null; previous: number | null }) {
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

function PosKpiCard({
  label,
  icon: Icon,
  metric,
  format = 'number',
  hint,
}: {
  label: string;
  icon: IconType;
  metric: PosKpiValue;
  format?: 'number' | 'currency' | 'percent';
  hint?: string;
}) {
  const formatted =
    format === 'currency'
      ? formatCurrency(metric.value)
      : format === 'percent'
        ? formatPercent(metric.value)
        : formatNumber(metric.value);
  const showDelta = metric.available && metric.previous !== null && metric.previous !== 0;
  return (
    <div className="bg-white border border-slate-200 rounded p-2">
      <div className="flex items-center justify-between gap-1 min-h-[24px]">
        <div className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </div>
        {showDelta && <DeltaBadge current={metric.value} previous={metric.previous} />}
      </div>
      <p className="mt-1 text-[12px] text-slate-500 truncate">{label}</p>
      <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">
        {metric.available ? formatted : <span className="text-slate-300">—</span>}
      </p>
      {hint && <p className="text-[11px] text-slate-400 truncate">{hint}</p>}
    </div>
  );
}

function PosSectionHeader({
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
    <div className="flex items-start gap-2">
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

function PosSalesChart({ series, loading }: { series: SalesPoint[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="h-56 flex items-center justify-center text-[13px] text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        Loading activity…
      </div>
    );
  }
  if (series.length === 0) {
    return (
      <div className="h-56 flex flex-col items-center justify-center text-[13px] text-slate-500">
        <FiShoppingBag className="w-5 h-5 text-slate-300 mb-1" />
        No POS sales in this period.
      </div>
    );
  }

  const data = series.map((p) => ({
    ...p,
    shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date,
  }));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-[#172554]" />
          Revenue
        </span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-emerald-500" />
          Transactions
        </span>
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
            barGap={2}
            barCategoryGap="15%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="shortDate"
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
              width={44}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
            />
            <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={11} tickLine={false} width={36} />
            <Tooltip
              cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
              contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
              formatter={(v: unknown, name: unknown) => {
                if (name === 'Revenue') return [formatCurrency(Number(v)), 'Revenue'];
                return [formatNumber(Number(v)), String(name)];
              }}
            />
            <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#172554" radius={[2, 2, 0, 0]} />
            <Bar yAxisId="right" dataKey="transactions" name="Transactions" fill="#10b981" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PosPaymentChart({ series, loading }: { series: SalesPoint[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="h-56 flex items-center justify-center text-[13px] text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        Loading…
      </div>
    );
  }
  if (series.length === 0) {
    return (
      <div className="h-56 flex flex-col items-center justify-center text-[13px] text-slate-500">
        <FiCreditCard className="w-5 h-5 text-slate-300 mb-1" />
        No payments yet.
      </div>
    );
  }

  const data = series.map((p) => ({
    ...p,
    shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date,
  }));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-[#172554]" />
          Cash
        </span>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
          <span className="w-2 h-2 rounded-sm bg-emerald-500" />
          M-Pesa
        </span>
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
            barGap={2}
            barCategoryGap="15%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="shortDate"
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
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
            />
            <Tooltip
              cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
              contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
              formatter={(v: unknown) => [formatCurrency(Number(v)), '']}
            />
            <Bar dataKey="cash" name="Cash" fill="#172554" radius={[2, 2, 0, 0]} />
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
          <span className="w-8 h-8 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
            {cashier.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((s) => s[0])
              .join('')
              .toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900 truncate">{cashier.name}</p>
            <p className="text-[11px] text-slate-500 truncate">
              {cashier.shiftActive ? 'Active shift' : 'Off shift'}
              {cashier.shiftStartedAt && ` · ${formatRelative(cashier.shiftStartedAt)}`}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border ${cashier.shiftActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
              : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${cashier.shiftActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
          />
          {cashier.shiftActive ? 'On' : 'Off'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
          <p className="text-[11px] text-slate-500 truncate">Sales</p>
          <p className="text-[13px] font-semibold text-slate-900 truncate">
            {formatCurrency(cashier.totalSales)}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
          <p className="text-[11px] text-slate-500 truncate">Transactions</p>
          <p className="text-[13px] font-semibold text-slate-900 truncate">
            {formatNumber(cashier.transactionCount)}
          </p>
        </div>
      </div>

      {cashier.cashDrawerStatus && (
        <div className="flex items-center justify-between text-[12px] pt-1 border-t border-slate-100">
          <span className="text-slate-500">Cash drawer</span>
          <span
            className={`inline-flex items-center gap-1 font-medium ${cashier.cashDrawerStatus === 'open' ? 'text-emerald-600' : 'text-slate-600'
              }`}
          >
            {cashier.cashDrawerStatus === 'open' ? (
              <FiActivity className="w-3 h-3" />
            ) : (
              <FiXCircle className="w-3 h-3" />
            )}
            {cashier.cashDrawerStatus === 'open' ? 'Open' : 'Closed'}
          </span>
        </div>
      )}
    </div>
  );
}