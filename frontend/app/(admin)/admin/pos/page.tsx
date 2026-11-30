'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    FiDollarSign,
    FiShoppingCart,
    FiPackage,
    FiTrendingUp,
    FiCreditCard,
    FiPhone,
    FiClock,
    FiRotateCcw,
    FiRefreshCw,
    FiLoader,
    FiAlertCircle,
    FiCalendar,
    FiChevronDown,
    FiEye,
    FiUser,
    FiUsers,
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

type Period = 'today' | '7d' | '30d' | '90d' | 'custom';

type KpiValue = {
    value: number | null;
    previous: number | null;
    available: boolean;
};

type PosOverviewKpis = {
    todayRevenue: KpiValue;
    completedTransactions: KpiValue;
    productsSold: KpiValue;
    averageTransactionValue: KpiValue;
    cashPayments: KpiValue;
    mpesaPayments: KpiValue;
    pendingPayments: KpiValue;
    refunds: KpiValue;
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

const PERIODS: Array<{ value: Period; label: string }> = [
    { value: 'today', label: 'Today' },
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
    { value: '90d', label: 'Last 90 days' },
    { value: 'custom', label: 'Custom range' },
];

const STATUS_STYLES: Record<PosTransaction['paymentStatus'], string> = {
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    pending: 'bg-amber-50 text-amber-700 border-amber-100',
    failed: 'bg-rose-50 text-rose-700 border-rose-100',
    refunded: 'bg-slate-50 text-slate-600 border-slate-200',
};

const STATUS_LABELS: Record<PosTransaction['paymentStatus'], string> = {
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

function DeltaBadge({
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

function KpiCard({
    label,
    icon: Icon,
    metric,
    format = 'number',
    hint,
}: {
    label: string;
    icon: IconType;
    metric: KpiValue;
    format?: 'number' | 'currency' | 'percent';
    hint?: string;
}) {
    const formatted =
        format === 'currency'
            ? formatCurrency(metric.value)
            : format === 'percent'
                ? formatPercent(metric.value)
                : formatNumber(metric.value);
    const showDelta =
        metric.available && metric.previous !== null && metric.previous !== 0;
    return (
        <div className="bg-white border border-slate-200 rounded p-2">
            <div className="flex items-center justify-between gap-1 min-h-[24px]">
                <div className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                </div>
                {showDelta && (
                    <DeltaBadge current={metric.value} previous={metric.previous} />
                )}
            </div>
            <p className="mt-1 text-[12px] text-slate-500 truncate">{label}</p>
            <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">
                {metric.available ? formatted : <span className="text-slate-300">—</span>}
            </p>
            {hint && <p className="text-[11px] text-slate-400 truncate">{hint}</p>}
        </div>
    );
}

function SectionHeader({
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
                {description && (
                    <p className="text-[12px] text-slate-500">{description}</p>
                )}
            </div>
            {action}
        </div>
    );
}

function SalesChart({ series, loading }: { series: SalesPoint[]; loading: boolean }) {
    if (loading) {
        return (
            <div className="h-56 flex items-center justify-center text-[13px] text-slate-500">
                <FiLoader className="w-4 h-4 animate-spin mr-2" />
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

function PaymentChart({ series, loading }: { series: SalesPoint[]; loading: boolean }) {
    if (loading) {
        return (
            <div className="h-56 flex items-center justify-center text-[13px] text-slate-500">
                <FiLoader className="w-4 h-4 animate-spin mr-2" />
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
                        <p className="text-[13px] font-semibold text-slate-900 truncate">
                            {cashier.name}
                        </p>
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
                        className={`w-1.5 h-1.5 rounded-full ${cashier.shiftActive ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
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

function PosOverviewContent() {
    const [period, setPeriod] = useState<Period>('today');
    const [periodOpen, setPeriodOpen] = useState(false);
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');
    const [data, setData] = useState<PosOverviewData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError('');
            try {
                const query = {
                    period,
                    ...(period === 'custom' && customFrom ? { from: customFrom } : {}),
                    ...(period === 'custom' && customTo ? { to: customTo } : {}),
                };
                const res = await (adminApi as unknown as {
                    pos: {
                        overview: {
                            get: (
                                q: Record<string, unknown>,
                                s?: AbortSignal,
                            ) => Promise<PosOverviewData & { error?: string }>;
                        };
                    };
                }).pos.overview.get(query, signal);
                if ((res as { error?: string })?.error) {
                    setError(res.error ?? 'Could not load POS overview.');
                    setData(null);
                } else {
                    setData(res);
                }
            } catch (err) {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setError('Could not load POS overview.');
                setData(null);
            } finally {
                setLoading(false);
            }
        },
        [period, customFrom, customTo],
    );

    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        return () => controller.abort();
    }, [load]);

    const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? '';

    const kpis = data?.kpis;
    const series = data?.series ?? [];
    const recentTransactions = data?.recentTransactions ?? [];
    const bestSellers = data?.bestSellers ?? [];
    const cashiers = data?.cashiers ?? [];
    const shift = data?.shift ?? null;

    const totalCash = useMemo(
        () => series.reduce((s, p) => s + (p.cash || 0), 0),
        [series],
    );
    const totalMpesa = useMemo(
        () => series.reduce((s, p) => s + (p.mpesa || 0), 0),
        [series],
    );
    const totalPayments = totalCash + totalMpesa;
    const cashShare = totalPayments > 0 ? (totalCash / totalPayments) * 100 : null;
    const mpesaShare = totalPayments > 0 ? (totalMpesa / totalPayments) * 100 : null;

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                    <h1 className="text-[15px] font-semibold text-slate-900">POS Overview</h1>
                    <p className="text-[12px] text-slate-500">
                        Physical shop sales activity and payment performance.
                    </p>
                </div>

                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setPeriodOpen((o) => !o)}
                        className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] text-slate-700 hover:bg-slate-50"
                    >
                        <FiCalendar className="w-4 h-4 text-slate-500" />
                        {periodLabel}
                        <FiChevronDown className="w-4 h-4 text-slate-400" />
                    </button>
                    {periodOpen && (
                        <>
                            <div className="fixed inset-0 z-[60]" onClick={() => setPeriodOpen(false)} />
                            <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded shadow-xl z-[70] py-1 text-[13px]">
                                {PERIODS.map((p) => (
                                    <button
                                        key={p.value}
                                        type="button"
                                        onClick={() => {
                                            setPeriod(p.value);
                                            setPeriodOpen(false);
                                        }}
                                        className={`w-full text-left px-3 py-2 hover:bg-slate-50 ${period === p.value
                                                ? 'text-blue-950 font-medium'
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

                {period === 'custom' && (
                    <div className="flex items-center gap-2">
                        <input
                            type="date"
                            value={customFrom}
                            onChange={(e) => setCustomFrom(e.target.value)}
                            className="bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        />
                        <span className="text-slate-400 text-[13px]">to</span>
                        <input
                            type="date"
                            value={customTo}
                            onChange={(e) => setCustomTo(e.target.value)}
                            className="bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        />
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => void load()}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    {loading ? (
                        <FiLoader className="w-4 h-4 animate-spin" />
                    ) : (
                        <FiRefreshCw className="w-4 h-4" />
                    )}
                    Refresh
                </button>

                <Link
                    href="/admin/pos/sales"
                    className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                >
                    <FiPlus className="w-4 h-4" />
                    New Sale
                </Link>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                    <FiMonitor className="w-3.5 h-3.5 text-blue-950" />
                    {shift?.terminal ?? 'POS Terminal'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                    <span
                        className={`w-2 h-2 rounded-full ${shift?.active ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                    />
                    {shift?.active ? 'Active shift' : 'No active shift'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                    <FiUser className="w-3.5 h-3.5 text-blue-950" />
                    {shift?.cashierName ?? 'Walk-in'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                    <FiClock className="w-3.5 h-3.5 text-blue-950" />
                    {shift?.startedAt ? `Since ${formatRelative(shift.startedAt)}` : '—'}
                </span>
                <span className="flex-1" />
                <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500">
                    <FiCalendar className="w-3.5 h-3.5 text-slate-400" />
                    {todayLabel()}
                </span>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 rounded p-2 text-[13px] text-rose-700 flex items-center gap-2">
                    <FiAlertCircle className="w-4 h-4 shrink-0" />
                    <span className="flex-1">{error}</span>
                    <button
                        type="button"
                        onClick={() => void load()}
                        className="bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 font-medium px-3 py-1 rounded text-[12px]"
                    >
                        Retry
                    </button>
                </div>
            )}

            {loading && !data ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div
                            key={i}
                            className="h-[92px] bg-white border border-slate-200 rounded animate-pulse"
                        />
                    ))}
                </div>
            ) : kpis ? (
                <>
                    <SectionHeader
                        icon={FiDollarSign}
                        title="Key metrics"
                        description="Today's physical shop performance at a glance."
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                        <KpiCard label="Today's Sales" icon={FiDollarSign} metric={kpis.todayRevenue} format="currency" hint="Completed sales" />
                        <KpiCard label="Transactions" icon={FiShoppingCart} metric={kpis.completedTransactions} hint="Completed" />
                        <KpiCard label="Products Sold" icon={FiPackage} metric={kpis.productsSold} hint="Units" />
                        <KpiCard label="Avg Transaction" icon={FiTrendingUp} metric={kpis.averageTransactionValue} format="currency" />
                        <KpiCard label="Cash Payments" icon={FiCreditCard} metric={kpis.cashPayments} format="currency" hint={cashShare != null ? `${cashShare.toFixed(0)}% of total` : undefined} />
                        <KpiCard label="M-Pesa Payments" icon={FiPhone} metric={kpis.mpesaPayments} format="currency" hint={mpesaShare != null ? `${mpesaShare.toFixed(0)}% of total` : undefined} />
                        <KpiCard label="Pending" icon={FiClock} metric={kpis.pendingPayments} format="currency" hint="Awaiting confirmation" />
                        <KpiCard label="Refunds & Returns" icon={FiRotateCcw} metric={kpis.refunds} format="currency" />
                    </div>

                    <SectionHeader
                        icon={FiBarChart2}
                        title="Sales performance"
                        description={`Revenue, transaction volume and payment mix · ${periodLabel}`}
                    />
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                        <div className="bg-white border border-slate-200 rounded p-2">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-[13px] font-semibold text-slate-800">
                                    Revenue & transactions
                                </h3>
                                <span className="text-[12px] text-slate-500">{periodLabel}</span>
                            </div>
                            <SalesChart series={series} loading={loading} />
                        </div>

                        <div className="bg-white border border-slate-200 rounded p-2">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-[13px] font-semibold text-slate-800">
                                    Cash vs M-Pesa
                                </h3>
                                <span className="text-[12px] text-slate-500">
                                    Total {formatCurrency(totalPayments)}
                                </span>
                            </div>
                            <PaymentChart series={series} loading={loading} />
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

                    <SectionHeader
                        icon={FiActivity}
                        title="Recent transactions"
                        description="Latest POS activity from the physical shop."
                        action={
                            <Link
                                href="/admin/pos/transactions"
                                className="inline-flex items-center gap-1.5 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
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
                                        <th className="py-2 px-2 font-medium">Date & time</th>
                                        <th className="py-2 px-2 font-medium">Customer</th>
                                        <th className="py-2 px-2 font-medium text-right">Items</th>
                                        <th className="py-2 px-2 font-medium text-right">Total</th>
                                        <th className="py-2 px-2 font-medium">Payment</th>
                                        <th className="py-2 px-2 font-medium">Cashier</th>
                                        <th className="py-2 px-2 font-medium text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recentTransactions.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">
                                                No POS transactions yet for this period.
                                            </td>
                                        </tr>
                                    ) : (
                                        recentTransactions.map((tx) => (
                                            <tr key={tx.id} className="hover:bg-slate-50">
                                                <td className="py-2 px-2 font-mono font-medium text-blue-950">
                                                    {tx.receiptNumber}
                                                </td>
                                                <td className="py-2 px-2 text-slate-600">
                                                    {formatDateTime(tx.createdAt)}
                                                </td>
                                                <td className="py-2 px-2 text-slate-800">
                                                    {tx.customerName || 'Walk-in Customer'}
                                                </td>
                                                <td className="py-2 px-2 text-right font-mono text-slate-700">
                                                    {tx.itemsCount}
                                                </td>
                                                <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                                                    {formatCurrency(tx.total)}
                                                </td>
                                                <td className="py-2 px-2">
                                                    <div className="flex flex-col gap-1">
                                                        <span className="text-[12px] text-slate-600">
                                                            {tx.paymentMethod}
                                                        </span>
                                                        <span
                                                            className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border w-fit ${STATUS_STYLES[tx.paymentStatus]
                                                                }`}
                                                        >
                                                            {tx.paymentStatus === 'completed' && (
                                                                <FiCheckCircle className="w-3 h-3" />
                                                            )}
                                                            {tx.paymentStatus === 'pending' && (
                                                                <FiClock className="w-3 h-3" />
                                                            )}
                                                            {tx.paymentStatus === 'failed' && (
                                                                <FiXCircle className="w-3 h-3" />
                                                            )}
                                                            {STATUS_LABELS[tx.paymentStatus]}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-2 text-slate-600">
                                                    {tx.cashierName}
                                                </td>
                                                <td className="py-2 px-2 text-right">
                                                    <Link
                                                        href={`/admin/pos/transactions?receipt=${encodeURIComponent(
                                                            tx.receiptNumber,
                                                        )}`}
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
                                <SectionHeader
                                    icon={FiShoppingBag}
                                    title="Best-selling products"
                                    description="Top performing items on the shop floor."
                                />
                            </div>
                            <div className="p-2">
                                {bestSellers.length === 0 ? (
                                    <p className="text-[13px] text-slate-500 text-center py-6">
                                        No product sales in this period.
                                    </p>
                                ) : (
                                    <ul className="space-y-2">
                                        {bestSellers.map((p) => (
                                            <li
                                                key={p.id}
                                                className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded p-2 min-w-0"
                                            >
                                                {p.image ? (
                                                    <img
                                                        src={p.image}
                                                        alt={p.name}
                                                        className="w-9 h-9 rounded object-cover border border-slate-200 bg-white shrink-0"
                                                        onError={(e) => {
                                                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                                                        }}
                                                    />
                                                ) : (
                                                    <span className="w-9 h-9 rounded bg-white border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                                        <FiPackage className="w-4 h-4" />
                                                    </span>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-[13px] font-medium text-slate-900 truncate">
                                                        {p.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 font-mono truncate">
                                                        {p.sku}
                                                    </p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <p className="text-[12px] font-semibold text-slate-900">
                                                        {formatNumber(p.quantitySold)} sold
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {formatCurrency(p.revenue)}
                                                    </p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded">
                            <div className="px-2 py-2 border-b border-slate-100 flex items-center justify-between">
                                <SectionHeader
                                    icon={FiUsers}
                                    title="Cashier activity"
                                    description="Shift status and cashier performance."
                                />
                                <Link
                                    href="/admin/pos/management"
                                    className="inline-flex items-center gap-1.5 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                                >
                                    Manage
                                    <FiArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                            <div className="p-2">
                                {cashiers.length === 0 ? (
                                    <p className="text-[13px] text-slate-500 text-center py-6">
                                        No cashier activity available.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {cashiers.map((c) => (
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
        </div>
    );
}

export default function PosOverviewPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
                    <FiLoader className="w-4 h-4 animate-spin mr-2" />
                    Loading POS overview…
                </div>
            }
        >
            <PosOverviewContent />
        </Suspense>
    );
}