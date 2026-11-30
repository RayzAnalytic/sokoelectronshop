'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    FiActivity,
    FiAlertCircle,
    FiAward,
    FiBarChart2,
    FiBox,
    FiCalendar,
    FiCheckCircle,
    FiChevronDown,
    FiChevronLeft,
    FiChevronRight,
    FiClock,
    FiCreditCard,
    FiDollarSign,
    FiDownload,
    FiFileText,
    FiFilter,
    FiGrid,
    FiInfo,
    FiLayers,
    FiList,
    FiLoader,
    FiPackage,
    FiPercent,
    FiPieChart,
    FiPlus,
    FiPrinter,
    FiRefreshCw,
    FiRepeat,
    FiRotateCcw,
    FiShoppingCart,
    FiTag,
    FiTrendingUp,
    FiUser,
    FiUsers,
    FiX,
    FiXCircle,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Cell,
} from 'recharts';

type UiRange = 'today' | 'yesterday' | '7d' | '30d' | 'this_month' | 'prev_month' | 'custom';

type AnalyticsFilters = {
    range: UiRange;
    from: string;
    to: string;
    cashierId: 'all' | string;
    paymentMethod: 'all' | 'cash' | 'mpesa';
    productId: 'all' | string;
    categoryId: 'all' | string;
};

type ProductPerf = {
    productId: string;
    name: string;
    sku: string;
    image: string | null;
    units: number;
    revenue: number;
    categoryId?: string | null;
    categoryName?: string | null;
    stock?: number | null;
};

type Overview = {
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
};

type TrendPoint = { label: string; revenue: number; transactions: number; avgValue: number };

type PaymentAnalytics = {
    cash: { revenue: number; count: number };
    mpesa: { revenue: number; count: number };
    pending: { amount: number; count: number };
    failed: { amount: number; count: number };
    refunds: { cash: number; mpesa: number; total: number };
};

type CashierPerf = {
    id: string;
    name: string;
    revenue: number;
    transactions: number;
    avgValue: number;
    productsSold: number;
    discounts: number;
    refunds: number;
    shifts?: Array<{ id: string; label: string; revenue: number; transactions: number }>;
};

type CategoryPerf = {
    categoryId: string;
    name: string;
    units: number;
    revenue: number;
};

type PatternPoint = { key: number | string; label: string; revenue: number; transactions: number };

type Profitability = {
    available: boolean;
    cogs: number | null;
    grossProfit: number | null;
    grossMargin: number | null;
    byProduct: Array<{ productId: string; name: string; revenue: number; cogs: number; profit: number; margin: number }>;
    byCategory: Array<{ categoryId: string; name: string; revenue: number; cogs: number; profit: number; margin: number }>;
    note?: string | null;
};

type AnalyticsResponse = {
    overview: Overview;
    series: { daily: TrendPoint[]; weekly: TrendPoint[]; monthly: TrendPoint[] };
    payment: PaymentAnalytics;
    products: {
        bestByQuantity: ProductPerf[];
        bestByRevenue: ProductPerf[];
        slowMoving: ProductPerf[];
        lowStock: ProductPerf[];
    };
    categories: CategoryPerf[];
    cashiers: CashierPerf[];
    patterns: { byHour: PatternPoint[]; byDayOfWeek: PatternPoint[] };
    profitability: Profitability;
    options?: {
        cashiers?: Array<{ id: string; name: string }>;
        products?: Array<{ id: string; name: string; sku?: string }>;
        categories?: Array<{ id: string; name: string }>;
    };
};

type PosAnalyticsApi = {
    get?: (q: Record<string, unknown>, s?: AbortSignal) => Promise<AnalyticsResponse>;
    export?: (q: Record<string, unknown>, format: 'csv' | 'pdf') => Promise<{ url: string; filename?: string }>;
};

const adminApiRef = require('@/lib/admin-api').adminApi;

function getAnalyticsApi(): PosAnalyticsApi | null {
    const api = (adminApiRef as unknown as { pos?: { analytics?: PosAnalyticsApi } })?.pos?.analytics;
    return api ?? null;
}

function money(v: number | null | undefined): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 0,
    }).format(v);
}

function num(v: number | null | undefined): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-KE').format(v);
}

function pct(v: number | null | undefined): string {
    if (v == null) return '—';
    return `${(v * 100).toFixed(1)}%`;
}

function toISODate(d: Date): string {
    return d.toISOString().slice(0, 10);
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

function endOfMonth(d: Date): Date {
    const x = new Date(d);
    x.setMonth(x.getMonth() + 1, 0);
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

function computeRange(r: UiRange): { from: string; to: string } {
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
            return { from: daysAgoISO(7), to: toISODate(now) };
        case '30d':
            return { from: daysAgoISO(30), to: toISODate(now) };
        case 'this_month':
            return { from: toISODate(startOfMonth(now)), to: toISODate(now) };
        case 'prev_month':
            return { from: toISODate(startOfPrevMonth(now)), to: toISODate(endOfPrevMonth(now)) };
        default:
            return { from: daysAgoISO(7), to: toISODate(now) };
    }
}

function rangeLabelOf(r: UiRange, from: string, to: string): string {
    switch (r) {
        case 'today':
            return 'Today';
        case 'yesterday':
            return 'Yesterday';
        case '7d':
            return 'Last 7 days';
        case '30d':
            return 'Last 30 days';
        case 'this_month':
            return 'This month';
        case 'prev_month':
            return 'Previous month';
        case 'custom':
            return `${from} → ${to}`;
    }
}

const DEFAULT_FILTERS: AnalyticsFilters = (() => {
    const r = computeRange('7d');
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

function KpiCard({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon: IconType }) {
    return (
        <div className="bg-white border border-slate-200 rounded p-2 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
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

function Banner({ kind, message }: { kind: 'error' | 'success' | 'info'; message: string }) {
    const palette =
        kind === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-700'
            : kind === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-700';
    const Icon = kind === 'error' ? FiAlertCircle : kind === 'success' ? FiCheckCircle : FiInfo;
    return (
        <div className={`${palette} border rounded p-2 text-[13px] flex items-center gap-2`}>
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1 min-w-0">{message}</span>
        </div>
    );
}

function SectionCard({
    title,
    subtitle,
    icon: Icon,
    action,
    children,
    className = '',
}: {
    title: string;
    subtitle?: string;
    icon?: IconType;
    action?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={`bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0 ${className}`}>
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    {Icon && (
                        <span className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                        </span>
                    )}
                    <div className="min-w-0">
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

function EmptyState({ icon: Icon, title, hint }: { icon: IconType; title: string; hint?: string }) {
    return (
        <div className="flex flex-col items-center justify-center text-center py-6 text-[13px] text-slate-500">
            <Icon className="w-5 h-5 text-slate-300 mb-1" />
            <p className="font-medium text-slate-600">{title}</p>
            {hint && <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>}
        </div>
    );
}

function LoadingBlock({ rows = 3, height = 96 }: { rows?: number; height?: number }) {
    return (
        <div className="space-y-2">
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="bg-slate-100 rounded animate-pulse" style={{ height }} />
            ))}
        </div>
    );
}

function PosAnalyticsContent() {
    const api = useMemo(() => getAnalyticsApi(), []);
    const [filters, setFilters] = useState<AnalyticsFilters>(DEFAULT_FILTERS);
    const [data, setData] = useState<AnalyticsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showFilters, setShowFilters] = useState(false);
    const [rangeOpen, setRangeOpen] = useState(false);
    const [customFrom, setCustomFrom] = useState(filters.from);
    const [customTo, setCustomTo] = useState(filters.to);
    const [toast, setToast] = useState<string | null>(null);
    const [trendView, setTrendView] = useState<'daily' | 'weekly' | 'monthly'>('daily');
    const [productView, setProductView] = useState<'qty' | 'revenue' | 'slow' | 'low'>('qty');
    const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        window.setTimeout(() => setToast(null), 2800);
    }, []);

    const load = useCallback(
        async (signal?: AbortSignal) => {
            if (!api?.get) {
                setLoading(false);
                setError('POS analytics API not configured.');
                return;
            }
            setLoading(true);
            setError(null);
            try {
                const query = {
                    from: filters.from,
                    to: filters.to,
                    cashierId: filters.cashierId === 'all' ? undefined : filters.cashierId,
                    paymentMethod: filters.paymentMethod === 'all' ? undefined : filters.paymentMethod,
                    productId: filters.productId === 'all' ? undefined : filters.productId,
                    categoryId: filters.categoryId === 'all' ? undefined : filters.categoryId,
                    channel: 'walk_in',
                };
                const res = await api.get(query, signal);
                setData(res);
            } catch (err) {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setError('Could not load POS analytics.');
                setData(null);
            } finally {
                setLoading(false);
            }
        },
        [api, filters],
    );

    useEffect(() => {
        const c = new AbortController();
        void load(c.signal);
        return () => c.abort();
    }, [load]);

    const handleRangePick = (r: UiRange) => {
        setRangeOpen(false);
        if (r === 'custom') {
            setFilters((f) => ({ ...f, range: 'custom' }));
            return;
        }
        const { from, to } = computeRange(r);
        setFilters((f) => ({ ...f, range: r, from, to }));
        setCustomFrom(from);
        setCustomTo(to);
    };

    const applyCustomRange = () => {
        if (!customFrom || !customTo) {
            showToast('Select both start and end dates.');
            return;
        }
        setFilters((f) => ({ ...f, range: 'custom', from: customFrom, to: customTo }));
        setRangeOpen(false);
    };

    const resetFilters = () => {
        setFilters(DEFAULT_FILTERS);
        setCustomFrom(DEFAULT_FILTERS.from);
        setCustomTo(DEFAULT_FILTERS.to);
    };

    const handleExport = useCallback(
        async (format: 'csv' | 'pdf') => {
            if (exporting) return;
            setExporting(format);
            try {
                if (api?.export) {
                    const q = {
                        from: filters.from,
                        to: filters.to,
                        cashierId: filters.cashierId === 'all' ? undefined : filters.cashierId,
                        paymentMethod: filters.paymentMethod === 'all' ? undefined : filters.paymentMethod,
                        productId: filters.productId === 'all' ? undefined : filters.productId,
                        categoryId: filters.categoryId === 'all' ? undefined : filters.categoryId,
                        channel: 'walk_in',
                        format,
                    };
                    const res = await api.export(q, format);
                    if (res?.url) {
                        window.open(res.url, '_blank', 'noopener,noreferrer');
                        showToast(`Export ready (${format.toUpperCase()}).`);
                        return;
                    }
                    showToast('Export did not return a file.');
                    return;
                }
                if (!data) {
                    showToast('Load analytics first to export.');
                    return;
                }
                if (format === 'pdf') {
                    showToast('PDF export is not available.');
                    return;
                }
                const rows: Array<[string, string | number]> = [
                    ['Metric', 'Value'],
                    ['Range', `${filters.from} → ${filters.to}`],
                    ['Channel', 'walk_in'],
                    ['Gross revenue', data.overview.grossRevenue],
                    ['Completed transactions', data.overview.completedCount],
                    ['Products sold', data.overview.totalProductsSold],
                    ['Average transaction value', data.overview.avgTransactionValue],
                    ['Average items per transaction', data.overview.avgItemsPerTransaction],
                    ['Discounts', data.overview.totalDiscounts],
                    ['Refunds', data.overview.totalRefunds],
                    ['Net sales', data.overview.netSales],
                    ['Pending amount', data.overview.pendingAmount],
                    ['Failed amount', data.overview.failedAmount],
                    ['Cash revenue', data.payment.cash.revenue],
                    ['M-Pesa revenue', data.payment.mpesa.revenue],
                ];
                const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `pos-analytics-${filters.from}-${filters.to}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                showToast('CSV export downloaded.');
            } catch {
                showToast('Could not export analytics.');
            } finally {
                setExporting(null);
            }
        },
        [api, data, exporting, filters, showToast],
    );

    const rangeLabel = rangeLabelOf(filters.range, filters.from, filters.to);
    const overview = data?.overview;
    const series = data?.series;
    const payment = data?.payment;
    const profitability = data?.profitability;

    const paymentBarData = useMemo(() => {
        if (!payment) return [];
        return [
            { label: 'Cash', value: payment.cash.revenue, color: '#172554', count: payment.cash.count },
            { label: 'M-Pesa', value: payment.mpesa.revenue, color: '#10b981', count: payment.mpesa.count },
        ];
    }, [payment]);

    const activeTrend = series ? series[trendView] : [];

    const productRows: ProductPerf[] = useMemo(() => {
        if (!data) return [];
        switch (productView) {
            case 'qty':
                return data.products.bestByQuantity;
            case 'revenue':
                return data.products.bestByRevenue;
            case 'slow':
                return data.products.slowMoving;
            case 'low':
                return data.products.lowStock;
        }
    }, [data, productView]);

    const categories = data?.categories ?? [];
    const cashiers = data?.cashiers ?? [];
    const byHour = data?.patterns.byHour ?? [];
    const byDay = data?.patterns.byDayOfWeek ?? [];
    const cashierOptions = data?.options?.cashiers ?? [];
    const productOptions = data?.options?.products ?? [];
    const categoryOptions = data?.options?.categories ?? [];

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                    <h1 className="text-[15px] font-semibold text-slate-900">POS Analytics</h1>
                    <p className="text-[12px] text-slate-500">
                        Physical shop performance for walk-in sales only. Website and WhatsApp sales are excluded.
                    </p>
                </div>

                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setRangeOpen((o) => !o)}
                        className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] text-slate-700 hover:bg-slate-50"
                    >
                        <FiCalendar className="w-4 h-4 text-slate-500" />
                        {rangeLabel}
                        <FiChevronDown className="w-4 h-4 text-slate-400" />
                    </button>
                    {rangeOpen && (
                        <>
                            <div className="fixed inset-0 z-[60]" onClick={() => setRangeOpen(false)} />
                            <div className="absolute right-0 mt-1 w-60 bg-white border border-slate-200 rounded shadow-xl z-[70] py-1 text-[13px]">
                                {(
                                    [
                                        ['today', 'Today'],
                                        ['yesterday', 'Yesterday'],
                                        ['7d', 'Last 7 days'],
                                        ['30d', 'Last 30 days'],
                                        ['this_month', 'This month'],
                                        ['prev_month', 'Previous month'],
                                        ['custom', 'Custom range…'],
                                    ] as Array<[UiRange, string]>
                                ).map(([r, label]) => (
                                    <button
                                        key={r}
                                        type="button"
                                        onClick={() => handleRangePick(r)}
                                        className={`w-full text-left px-3 py-2 hover:bg-slate-50 ${filters.range === r ? 'text-blue-950 font-medium' : 'text-slate-700'
                                            }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                                {filters.range === 'custom' && (
                                    <div className="border-t border-slate-100 p-2 space-y-2">
                                        <div>
                                            <label className="block text-[12px] font-medium text-slate-600 mb-1">From</label>
                                            <input
                                                type="date"
                                                value={customFrom}
                                                onChange={(e) => setCustomFrom(e.target.value)}
                                                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[12px] font-medium text-slate-600 mb-1">To</label>
                                            <input
                                                type="date"
                                                value={customTo}
                                                onChange={(e) => setCustomTo(e.target.value)}
                                                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={applyCustomRange}
                                            className="w-full bg-blue-950 hover:bg-blue-900 text-white font-medium py-2 rounded text-[13px]"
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
                    onClick={() => void load()}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-[13px] font-medium"
                >
                    {loading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiRefreshCw className="w-4 h-4" />}
                    Refresh
                </button>

                <button
                    type="button"
                    onClick={() => void handleExport('csv')}
                    disabled={!!exporting || !data}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium disabled:opacity-50"
                >
                    {exporting === 'csv' ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiDownload className="w-4 h-4" />}
                    Export
                </button>

                <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                >
                    <FiPrinter className="w-4 h-4" />
                    Print
                </button>

                <Link
                    href="/admin/pos/transactions"
                    className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                >
                    <FiList className="w-4 h-4" />
                    View transactions
                </Link>
            </div>

            {toast && (
                <div className="fixed bottom-3 right-3 left-3 sm:left-auto z-[110] bg-slate-900 text-white px-3 py-2 rounded shadow-lg flex items-center gap-2 text-[13px]">
                    <FiCheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="flex-1">{toast}</span>
                    <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
                        <FiX className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <FiLayers className="w-4 h-4 text-blue-950 shrink-0" />
                    <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Date range</p>
                        <p className="text-[13px] font-medium text-slate-900 truncate">{rangeLabel}</p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                >
                    <FiFilter className="w-4 h-4" />
                    Filters
                </button>

                <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                >
                    <FiRotateCcw className="w-4 h-4" />
                    Reset
                </button>
            </div>

            {showFilters && (
                <div className="bg-white border border-slate-200 rounded p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-slate-600">Cashier</label>
                        <select
                            value={filters.cashierId}
                            onChange={(e) => setFilters((f) => ({ ...f, cashierId: e.target.value }))}
                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        >
                            <option value="all">All cashiers</option>
                            {cashierOptions.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-slate-600">Payment method</label>
                        <select
                            value={filters.paymentMethod}
                            onChange={(e) =>
                                setFilters((f) => ({ ...f, paymentMethod: e.target.value as AnalyticsFilters['paymentMethod'] }))
                            }
                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        >
                            <option value="all">All methods</option>
                            <option value="cash">Cash</option>
                            <option value="mpesa">M-Pesa</option>
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-slate-600">Product</label>
                        <select
                            value={filters.productId}
                            onChange={(e) => setFilters((f) => ({ ...f, productId: e.target.value }))}
                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        >
                            <option value="all">All products</option>
                            {productOptions.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.sku ? `${p.name} (${p.sku})` : p.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-slate-600">Category</label>
                        <select
                            value={filters.categoryId}
                            onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value }))}
                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        >
                            <option value="all">All categories</option>
                            {categoryOptions.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            )}

            {error && <Banner kind="error" message={error} />}

            {loading && !data ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="h-[92px] bg-white border border-slate-200 rounded animate-pulse" />
                        ))}
                    </div>
                    <div className="bg-white border border-slate-200 rounded p-2">
                        <LoadingBlock rows={1} height={200} />
                    </div>
                </>
            ) : overview && series && payment && profitability ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        <KpiCard label="Gross revenue" value={money(overview.grossRevenue)} hint="Completed sales" icon={FiDollarSign} />
                        <KpiCard label="Completed transactions" value={num(overview.completedCount)} hint="Walk-in sales" icon={FiShoppingCart} />
                        <KpiCard label="Products sold" value={num(overview.totalProductsSold)} hint="Total units" icon={FiPackage} />
                        <KpiCard label="Avg. transaction" value={money(overview.avgTransactionValue)} hint="Per receipt" icon={FiTrendingUp} />
                        <KpiCard label="Avg. items / tx" value={overview.avgItemsPerTransaction.toFixed(2)} hint="Basket size" icon={FiShoppingCart} />
                        <KpiCard label="Discounts" value={money(overview.totalDiscounts)} hint="Applied" icon={FiTag} />
                        <KpiCard label="Refunds" value={money(overview.totalRefunds)} hint="Processed" icon={FiRepeat} />
                        <KpiCard label="Net sales" value={money(overview.netSales)} hint="After refunds" icon={FiAward} />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <KpiCard label="Pending" value={money(overview.pendingAmount)} hint={`${num(overview.pendingCount)} awaiting`} icon={FiClock} />
                        <KpiCard label="Failed" value={money(overview.failedAmount)} hint={`${num(overview.failedCount)} transactions`} icon={FiXCircle} />
                        <KpiCard label="Cancelled" value={num(overview.cancelledCount)} hint="Transactions" icon={FiXCircle} />
                        <KpiCard label="M-Pesa revenue" value={money(payment.mpesa.revenue)} hint={`${num(payment.mpesa.count)} tx`} icon={FiCreditCard} />
                    </div>

                    <SectionCard
                        title="Revenue and transaction trends"
                        subtitle="Revenue vs transaction count over the selected period"
                        icon={FiBarChart2}
                        action={
                            <div className="inline-flex items-center rounded border border-slate-200 overflow-hidden text-[12px]">
                                {(['daily', 'weekly', 'monthly'] as const).map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => setTrendView(v)}
                                        className={`px-2 py-1 font-medium ${trendView === v ? 'bg-blue-950 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                                            }`}
                                    >
                                        {v.charAt(0).toUpperCase() + v.slice(1)}
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        {activeTrend.length === 0 ? (
                            <EmptyState icon={FiActivity} title="No transactions in this period." hint="Adjust the date range or filters." />
                        ) : (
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
                                        <BarChart data={activeTrend} margin={{ top: 4, right: 4, left: -14, bottom: 0 }} barGap={2} barCategoryGap="15%">
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
                                            <YAxis yAxisId="left" stroke="#172554" fontSize={11} tickLine={false} width={40} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                                            <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={11} tickLine={false} width={36} />
                                            <Tooltip
                                                cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                                contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                                                formatter={(v: unknown, name: unknown) =>
                                                    name === 'Revenue' ? [money(Number(v)), 'Revenue'] : [num(Number(v)), String(name)]
                                                }
                                            />
                                            <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#172554" radius={[2, 2, 0, 0]} />
                                            <Bar yAxisId="right" dataKey="transactions" name="Transactions" fill="#10b981" radius={[2, 2, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}
                    </SectionCard>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                        <SectionCard title="Payment distribution" subtitle="Revenue share by method" icon={FiPieChart}>
                            {paymentBarData.length === 0 ? (
                                <EmptyState icon={FiPieChart} title="No payments recorded." />
                            ) : (
                                <>
                                    <div className="h-40">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={paymentBarData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                                                <YAxis stroke="#172554" fontSize={11} tickLine={false} width={40} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                                                <Tooltip
                                                    cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                                    contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                                                    formatter={(v: unknown) => [money(Number(v)), 'Revenue']}
                                                />
                                                <Bar dataKey="value" name="Revenue" radius={[2, 2, 0, 0]}>
                                                    {paymentBarData.map((e) => (
                                                        <Cell key={e.label} fill={e.color} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                    <div className="space-y-1">
                                        {paymentBarData.map((p) => (
                                            <div key={p.label} className="flex items-center justify-between text-[13px]">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span className="w-2 h-2 rounded-sm" style={{ background: p.color }} />
                                                    <span className="text-slate-600">{p.label}</span>
                                                </span>
                                                <span className="font-mono font-semibold text-slate-900">{money(p.value)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </SectionCard>

                        <SectionCard title="Payment summary" subtitle="Cash, M-Pesa and exceptions" icon={FiCreditCard}>
                            <div className="space-y-1">
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-sm bg-blue-950" />
                                        <span className="text-slate-600">Cash revenue</span>
                                    </span>
                                    <span className="font-mono font-semibold text-slate-900">{money(payment.cash.revenue)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                                        <span className="text-slate-600">M-Pesa revenue</span>
                                    </span>
                                    <span className="font-mono font-semibold text-slate-900">{money(payment.mpesa.revenue)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px] pt-1 border-t border-slate-100">
                                    <span className="text-slate-500">Cash transactions</span>
                                    <span className="font-mono text-slate-900">{num(payment.cash.count)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="text-slate-500">M-Pesa transactions</span>
                                    <span className="font-mono text-slate-900">{num(payment.mpesa.count)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="text-slate-500">Pending amount</span>
                                    <span className="font-mono text-amber-700">{money(payment.pending.amount)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="text-slate-500">Failed amount</span>
                                    <span className="font-mono text-rose-600">{money(payment.failed.amount)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="text-slate-500">Refunds (cash)</span>
                                    <span className="font-mono text-slate-900">{money(payment.refunds.cash)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px]">
                                    <span className="text-slate-500">Refunds (M-Pesa)</span>
                                    <span className="font-mono text-slate-900">{money(payment.refunds.mpesa)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[13px] pt-1 border-t border-slate-100">
                                    <span className="text-slate-900 font-semibold">Total refunds</span>
                                    <span className="font-mono font-semibold text-slate-900">{money(payment.refunds.total)}</span>
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard title="Peak hours" subtitle="Revenue by hour of day" icon={FiClock}>
                            {byHour.length === 0 ? (
                                <EmptyState icon={FiClock} title="Not enough timestamp data." hint="Hourly patterns appear once enough sales exist." />
                            ) : (
                                <div className="h-40">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={byHour} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} tickLine={false} interval={2} />
                                            <YAxis stroke="#172554" fontSize={10} tickLine={false} width={36} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                                            <Tooltip
                                                cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                                contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                                                formatter={(v: unknown) => [money(Number(v)), 'Revenue']}
                                            />
                                            <Bar dataKey="revenue" fill="#172554" radius={[2, 2, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </SectionCard>
                    </div>

                    <SectionCard
                        title="Product performance"
                        subtitle="Best sellers, slow movers and low stock"
                        icon={FiPackage}
                        action={
                            <div className="inline-flex items-center rounded border border-slate-200 overflow-hidden text-[12px] flex-wrap">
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
                                        onClick={() => setProductView(v)}
                                        className={`px-2 py-1 font-medium ${productView === v ? 'bg-blue-950 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                                            }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        {productRows.length === 0 ? (
                            <EmptyState icon={FiPackage} title="No product data for this view." hint="Adjust the range or filters." />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-[13px] min-w-[720px]">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                            <th className="py-2 px-2 font-medium">Product</th>
                                            <th className="py-2 px-2 font-medium">SKU</th>
                                            <th className="py-2 px-2 font-medium">Category</th>
                                            <th className="py-2 px-2 font-medium text-right">Units</th>
                                            <th className="py-2 px-2 font-medium text-right">Revenue</th>
                                            {productView === 'low' && <th className="py-2 px-2 font-medium text-right">Stock</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {productRows.map((p) => (
                                            <tr key={p.productId} className="hover:bg-slate-50">
                                                <td className="py-2 px-2">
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
                                                                <FiBox className="w-3.5 h-3.5" />
                                                            </span>
                                                        )}
                                                        <span className="truncate text-slate-900 max-w-[220px]">{p.name}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-2 font-mono text-[12px] text-slate-500">{p.sku || '—'}</td>
                                                <td className="py-2 px-2 text-slate-600">{p.categoryName || '—'}</td>
                                                <td className="py-2 px-2 text-right font-mono text-slate-700">{num(p.units)}</td>
                                                <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{money(p.revenue)}</td>
                                                {productView === 'low' && (
                                                    <td className="py-2 px-2 text-right font-mono text-amber-700">
                                                        {p.stock == null ? '—' : num(p.stock)}
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </SectionCard>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                        <SectionCard title="Category performance" subtitle="Units and revenue by category" icon={FiGrid}>
                            {categories.length === 0 ? (
                                <EmptyState icon={FiGrid} title="No category sales." />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-[13px] min-w-[360px]">
                                        <thead>
                                            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                                <th className="py-2 px-2 font-medium">Category</th>
                                                <th className="py-2 px-2 font-medium text-right">Units</th>
                                                <th className="py-2 px-2 font-medium text-right">Revenue</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {categories.map((c) => (
                                                <tr key={c.categoryId} className="hover:bg-slate-50">
                                                    <td className="py-2 px-2 text-slate-900 truncate max-w-[180px]">{c.name}</td>
                                                    <td className="py-2 px-2 text-right font-mono text-slate-700">{num(c.units)}</td>
                                                    <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{money(c.revenue)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard title="Sales by day of week" subtitle="Revenue pattern across the week" icon={FiBarChart2}>
                            {byDay.length === 0 ? (
                                <EmptyState icon={FiBarChart2} title="Not enough timestamp data." />
                            ) : (
                                <div className="h-48">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={byDay} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                                            <YAxis stroke="#172554" fontSize={11} tickLine={false} width={36} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                                            <Tooltip
                                                cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                                contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                                                formatter={(v: unknown) => [money(Number(v)), 'Revenue']}
                                            />
                                            <Bar dataKey="revenue" fill="#172554" radius={[2, 2, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </SectionCard>
                    </div>

                    <SectionCard title="Cashier performance" subtitle="Completed sales, discounts and refunds per cashier" icon={FiUsers}>
                        {cashiers.length === 0 ? (
                            <EmptyState icon={FiUsers} title="No cashier activity." />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-[13px] min-w-[720px]">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                            <th className="py-2 px-2 font-medium">Cashier</th>
                                            <th className="py-2 px-2 font-medium text-right">Transactions</th>
                                            <th className="py-2 px-2 font-medium text-right">Revenue</th>
                                            <th className="py-2 px-2 font-medium text-right">Avg. value</th>
                                            <th className="py-2 px-2 font-medium text-right">Products sold</th>
                                            <th className="py-2 px-2 font-medium text-right">Discounts</th>
                                            <th className="py-2 px-2 font-medium text-right">Refunds</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {cashiers.map((c) => (
                                            <tr key={c.id} className="hover:bg-slate-50">
                                                <td className="py-2 px-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-6 h-6 rounded bg-slate-50 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                                                            <FiUser className="w-3 h-3" />
                                                        </span>
                                                        <span className="truncate text-slate-900 max-w-[160px]">{c.name}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-2 text-right font-mono text-slate-700">{num(c.transactions)}</td>
                                                <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{money(c.revenue)}</td>
                                                <td className="py-2 px-2 text-right font-mono text-slate-700">{money(c.avgValue)}</td>
                                                <td className="py-2 px-2 text-right font-mono text-slate-700">{num(c.productsSold)}</td>
                                                <td className="py-2 px-2 text-right font-mono text-rose-600">{money(c.discounts)}</td>
                                                <td className="py-2 px-2 text-right font-mono text-slate-700">{money(c.refunds)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </SectionCard>

                    <SectionCard
                        title="Profitability"
                        subtitle="Cost of goods sold, gross profit and margin"
                        icon={FiPercent}
                        action={
                            <span
                                className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border ${profitability.available
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                        : 'bg-amber-50 text-amber-700 border-amber-100'
                                    }`}
                            >
                                {profitability.available ? <FiCheckCircle className="w-3 h-3" /> : <FiAlertCircle className="w-3 h-3" />}
                                {profitability.available ? 'Cost data available' : 'Cost data incomplete'}
                            </span>
                        }
                    >
                        {!profitability.available ? (
                            <Banner
                                kind="info"
                                message={
                                    profitability.note ||
                                    'Product cost information is incomplete. Profit is not shown because it would rely on selling price alone.'
                                }
                            />
                        ) : (
                            <>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    <KpiCard label="Cost of goods sold" value={money(profitability.cogs)} icon={FiBox} />
                                    <KpiCard label="Gross profit" value={money(profitability.grossProfit)} icon={FiTrendingUp} />
                                    <KpiCard label="Gross margin" value={pct(profitability.grossMargin)} icon={FiPercent} />
                                    <KpiCard label="Net sales" value={money(overview.netSales)} icon={FiDollarSign} />
                                </div>

                                {profitability.byProduct.length > 0 && (
                                    <div className="overflow-x-auto mt-2">
                                        <table className="w-full text-left border-collapse text-[13px] min-w-[640px]">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                                    <th className="py-2 px-2 font-medium">Product</th>
                                                    <th className="py-2 px-2 font-medium text-right">Revenue</th>
                                                    <th className="py-2 px-2 font-medium text-right">COGS</th>
                                                    <th className="py-2 px-2 font-medium text-right">Profit</th>
                                                    <th className="py-2 px-2 font-medium text-right">Margin</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {profitability.byProduct.map((p) => (
                                                    <tr key={p.productId} className="hover:bg-slate-50">
                                                        <td className="py-2 px-2 text-slate-900 truncate max-w-[220px]">{p.name}</td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-900">{money(p.revenue)}</td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-700">{money(p.cogs)}</td>
                                                        <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{money(p.profit)}</td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-700">{pct(p.margin)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {profitability.byCategory.length > 0 && (
                                    <div className="overflow-x-auto mt-2">
                                        <table className="w-full text-left border-collapse text-[13px] min-w-[640px]">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                                    <th className="py-2 px-2 font-medium">Category</th>
                                                    <th className="py-2 px-2 font-medium text-right">Revenue</th>
                                                    <th className="py-2 px-2 font-medium text-right">COGS</th>
                                                    <th className="py-2 px-2 font-medium text-right">Profit</th>
                                                    <th className="py-2 px-2 font-medium text-right">Margin</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {profitability.byCategory.map((c) => (
                                                    <tr key={c.categoryId} className="hover:bg-slate-50">
                                                        <td className="py-2 px-2 text-slate-900 truncate max-w-[220px]">{c.name}</td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-900">{money(c.revenue)}</td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-700">{money(c.cogs)}</td>
                                                        <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{money(c.profit)}</td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-700">{pct(c.margin)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </>
                        )}
                    </SectionCard>

                    <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <FiFileText className="w-4 h-4 text-blue-950 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[13px] font-medium text-slate-800">Reports & supporting records</p>
                                <p className="text-[11px] text-slate-500 truncate">
                                    Export a summary or open the POS transactions list for detailed records.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => void handleExport('csv')}
                                disabled={!!exporting || !data}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                            >
                                {exporting === 'csv' ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiDownload className="w-3.5 h-3.5" />}
                                CSV
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleExport('pdf')}
                                disabled={!!exporting || !data}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                            >
                                {exporting === 'pdf' ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiFileText className="w-3.5 h-3.5" />}
                                PDF
                            </button>
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium"
                            >
                                <FiPrinter className="w-3.5 h-3.5" />
                                Print
                            </button>
                            <Link
                                href="/admin/pos/transactions"
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium"
                            >
                                <FiTrendingUp className="w-3.5 h-3.5" />
                                Transactions
                            </Link>
                        </div>
                    </div>
                </>
            ) : (
                <div className="bg-white border border-slate-200 rounded p-6">
                    <EmptyState icon={FiBarChart2} title="No analytics available for this period." hint="Try a different date range." />
                </div>
            )}
        </div>
    );
}

export default function PosAnalyticsPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
                    <FiLoader className="w-4 h-4 animate-spin mr-2" />
                    Loading POS analytics…
                </div>
            }
        >
            <PosAnalyticsContent />
        </Suspense>
    );
}