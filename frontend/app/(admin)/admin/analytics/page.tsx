'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  MessageSquare,
  X,
  CheckCircle2,
  ShoppingBag,
  Send,
  Download,
  DollarSign,
  Package,
  ShoppingCart,
  RotateCcw,
  TrendingUp,
  Eye,
  AlertTriangle,
  Globe,
  Music2,
  MessageCircle,
  Target,
  Wallet,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { FaInstagram, FaFacebook } from 'react-icons/fa';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

import { adminApi } from '@/lib/admin-api';
import type {
  AnalyticsRange,
  AnalyticsTab,
  AnalyticsQuery,
  AnalyticsTrafficResponse,
  AnalyticsSalesResponse,
  AnalyticsCustomersResponse,
  AnalyticsProductsResponse,
  AnalyticsChannelsResponse,
  AnalyticsKpi,
  AnalyticsSessionsPoint,
  AnalyticsSource,
  AnalyticsFunnelStage,
  AnalyticsDevice,
  AnalyticsCounty,
  AnalyticsAbandonedCart,
  AnalyticsProductPerfRow,
  AnalyticsProductStatus,
} from '@/lib/admin-types';

type AreaMetric = 'sessions' | 'visitors' | 'pageviews';
type PageTab = AnalyticsTab;

interface AnalyticsDataMap {
  traffic?: AnalyticsTrafficResponse;
  sales?: AnalyticsSalesResponse;
  customers?: AnalyticsCustomersResponse;
  products?: AnalyticsProductsResponse;
  channels?: AnalyticsChannelsResponse;
}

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
  Website: Globe,
  WhatsApp: MessageCircle,
  Instagram: FaInstagram,
  Facebook: FaFacebook,
  TikTok: Music2,
  Other: Target,
};

const formatKES = (val: number) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(val);

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-[13px] text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin mr-1" />
          Loading analytics…
        </div>
      }
    >
      <AnalyticsPageInner />
    </Suspense>
  );
}

function AnalyticsPageInner() {
  const router = useRouter();
  const [refreshTick, setRefreshTick] = useState(0);
  const [dateRange, setDateRange] = useState<AnalyticsRange>('7days');
  const [areaMetric, setAreaMetric] = useState<AreaMetric>('sessions');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PageTab>('traffic');

  const [reportData, setReportData] = useState<AnalyticsDataMap>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCartDay, setSelectedCartDay] = useState<string | null>(null);
  const [cartModalOpen, setCartModalOpen] = useState(false);
  const [selectedProductPerf, setSelectedProductPerf] = useState<AnalyticsProductPerfRow | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const query: AnalyticsQuery = { range: dateRange };

    const load = async () => {
      try {
        switch (activeTab) {
          case 'traffic': {
            const data = await adminApi.analytics.traffic(query);
            if (!cancelled) setReportData((p) => ({ ...p, traffic: data }));
            break;
          }
          case 'sales': {
            const data = await adminApi.analytics.sales(query);
            if (!cancelled) setReportData((p) => ({ ...p, sales: data }));
            break;
          }
          case 'customers': {
            const data = await adminApi.analytics.customers(query);
            if (!cancelled) setReportData((p) => ({ ...p, customers: data }));
            break;
          }
          case 'products': {
            const data = await adminApi.analytics.products(query);
            if (!cancelled) setReportData((p) => ({ ...p, products: data }));
            break;
          }
          case 'channels': {
            const data = await adminApi.analytics.channels(query);
            if (!cancelled) setReportData((p) => ({ ...p, channels: data }));
            break;
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load analytics');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [activeTab, dateRange, refreshTick]);

  const handleRefresh = async () => {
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
        rows.push([esc(r.name), esc(r.sku), esc(r.views), esc(r.purchases), esc(r.revenue), esc(r.stock), esc(r.conversion)].join(','));
      }
    } else if (activeTab === 'channels' && reportData.channels) {
      rows.push('Channel,Share %,Visitors,Orders,Revenue,Conversion');
      for (const ch of reportData.channels.channels ?? []) {
        rows.push([esc(ch.name), esc(ch.share), esc(ch.visitors), esc(ch.orders), esc(ch.revenue), esc(ch.convRate)].join(','));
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
    a.download = `analytics-${activeTab}-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${activeTab} CSV`);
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-10 relative">

      {toastMessage && (
        <div className="fixed bottom-3 right-3 left-3 sm:left-auto z-[110] bg-slate-900 text-white px-2 py-2 rounded flex items-center gap-2 text-[13px]">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="flex-1">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white">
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
            className="bg-white border-l border-slate-200 w-full max-w-md h-full p-2 sm:p-3 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2 text-[13px]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-blue-950 uppercase">{selectedProductPerf.category}</p>
                  <h3 className="text-[15px] font-bold text-slate-900 mt-0.5">{selectedProductPerf.name}</h3>
                  <p className="text-[13px] text-slate-500 font-mono mt-0.5">SKU: {selectedProductPerf.sku}</p>
                </div>
                <button
                  onClick={() => setSelectedProductPerf(null)}
                  className="h-8 w-8 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="w-full h-40 sm:h-48 rounded bg-slate-100 border border-slate-200 overflow-hidden">
                {selectedProductPerf.image ? (
                  <img src={selectedProductPerf.image} alt={selectedProductPerf.name} className="w-full h-full object-cover" />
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
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Stock</span>
                  <span className={`font-semibold ${selectedProductPerf.stock === 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {selectedProductPerf.stock === 0 ? 'Out of stock' : `${selectedProductPerf.stock} units`}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Status</span>
                  <span className={`inline-block px-2 py-0.5 rounded text-[13px] font-medium border ${PRODUCT_STATUS_STYLES[selectedProductPerf.status]}`}>
                    {PRODUCT_STATUS_LABELS[selectedProductPerf.status]}
                  </span>
                </div>
              </div>

              <button
                onClick={() => { setSelectedProductPerf(null); router.push('/admin/products'); }}
                className="w-full bg-blue-950 hover:bg-blue-900 text-white font-medium py-2 px-2 rounded text-[13px]"
              >
                View in Products
              </button>
            </div>
          </div>
        </div>
      )}

      {cartModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
          <div className="bg-white border border-slate-200 rounded max-w-2xl w-full max-h-[92vh] flex flex-col text-[13px]">
            <div className="flex items-center justify-between px-2 sm:px-3 py-2 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-slate-900 truncate">Abandoned Cart Recovery</h3>
                  <p className="text-slate-500 text-[13px] truncate">
                    {selectedCartDay
                      ? `Showing carts from ${selectedCartDay}`
                      : 'Send a WhatsApp reminder to bring them back'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setCartModalOpen(false);
                  setSelectedCartDay(null);
                }}
                className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-2 sm:px-3 py-2 space-y-2 overflow-y-auto flex-1">
              {filteredCarts.length === 0 ? (
                <p className="text-center text-slate-500 py-8">No carts for this day.</p>
              ) : (
                filteredCarts.map((cart) => (
                  <div
                    key={cart.id}
                    className="p-2 bg-slate-50 border border-slate-200 rounded flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0 w-full sm:w-auto">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-900 truncate">{cart.customer}</span>
                        {cart.phone && (
                          <span className="text-[13px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono">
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
                      onClick={() => { setCartModalOpen(false); router.push('/admin/whatsapp/inbox'); }}
                      className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-3 py-2 rounded transition shrink-0 text-[13px] w-full sm:w-auto justify-center"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send WhatsApp</span>
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end px-2 sm:px-3 py-2 border-t border-slate-100 shrink-0">
              <button
                onClick={() => {
                  setCartModalOpen(false);
                  setSelectedCartDay(null);
                }}
                className="px-3 py-2 bg-slate-900 text-white font-medium rounded hover:bg-slate-800 transition text-[13px] w-full sm:w-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-2 sm:px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[15px] font-semibold text-slate-900">Analytics</h1>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleRefresh}
              disabled={isLoading}
              className="bg-white border border-slate-200 rounded p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              title="Refresh this tab"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <div className="bg-white border border-slate-200 rounded px-2 py-2 flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-blue-950" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as AnalyticsRange)}
                className="bg-transparent border-none focus:outline-none cursor-pointer text-[13px]"
              >
                <option value="7days">Last 7 Days</option>
                <option value="30days">Last 30 Days</option>
                <option value="90days">Last 90 Days</option>
                <option value="year">Year to Date</option>
              </select>
            </div>

            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium px-2 py-2 rounded transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </div>

        <div className="max-w-[1600px] mx-auto px-2 sm:px-3 pb-2">
          <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200 overflow-x-auto max-w-full">
            {([
              { id: 'traffic', label: 'Traffic' },
              { id: 'sales', label: 'Sales' },
              { id: 'customers', label: 'Customers' },
              { id: 'products', label: 'Products' },
              { id: 'channels', label: 'Channels' },
            ] as { id: PageTab; label: string }[]).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2 sm:px-3 py-1.5 rounded text-[13px] font-medium transition whitespace-nowrap ${activeTab === tab.id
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

      <main className="max-w-[1700px] mx-auto px-2 sm:px-3 py-2 space-y-2 sm:space-y-3">
        {error && !isLoading && (
          <div className="bg-red-50 border border-red-100 rounded p-2 flex items-start gap-2 text-[13px]">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-red-700">Couldn&apos;t load this report</p>
              <p className="text-red-600 mt-0.5 break-words">{error}</p>
            </div>
            <button
              onClick={handleRefresh}
              className="bg-white border border-red-200 hover:bg-red-100 text-red-700 font-medium px-2 py-1 rounded text-[13px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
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
                      className="bg-white border border-slate-200 rounded p-2 space-y-1 min-w-0"
                    >
                      <div className="text-[13px] font-medium text-slate-500 truncate">{kpi.label}</div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{kpi.value}</div>
                      <span
                        className={`inline-flex items-center text-[13px] font-medium px-2 py-0.5 rounded ${kpi.positive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-600'
                          }`}
                      >
                        {kpi.positive ? (
                          <ArrowUpRight className="w-3 h-3 mr-0.5" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3 mr-0.5" />
                        )}
                        {kpi.delta}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                  <div className="lg:col-span-8 bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[13px] font-semibold text-slate-900">Traffic Overview</h3>
                      <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded overflow-x-auto max-w-full">
                        {(['sessions', 'visitors', 'pageviews'] as AreaMetric[]).map((m) => (
                          <button
                            key={m}
                            onClick={() => setAreaMetric(m)}
                            className={`px-2 py-1.5 rounded text-[13px] font-medium transition capitalize whitespace-nowrap ${areaMetric === m
                              ? 'bg-white text-blue-950'
                              : 'text-slate-600 hover:text-slate-900'
                              }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="h-56 sm:h-72 w-full pt-1">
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

                    <div className="space-y-0.5 text-[13px]">
                      {trafficSources.map((src) => (
                        <div
                          key={src.name}
                          className="flex items-center justify-between rounded px-2 py-1.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: src.color }} />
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
                        className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1 min-w-0"
                      >
                        <div className="text-[13px] text-slate-400">Step {idx + 1}</div>
                        <div className="font-medium text-slate-900 text-[13px] truncate">{stage.stage}</div>
                        <div className="text-[15px] font-bold text-blue-950">{stage.count.toLocaleString()}</div>
                        <div className="text-[13px] text-red-600 bg-red-50 px-2 py-0.5 rounded inline-block">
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

                    <div className="space-y-0.5">
                      {devicesData.map((d) => (
                        <div
                          key={d.device}
                          className="flex items-center justify-between rounded px-2 py-1.5 text-[13px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.fill }} />
                            <span className="text-slate-700 truncate">{d.device}</span>
                          </div>
                          <span className="font-medium text-slate-900 shrink-0">{d.users.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-6 bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Top Locations</h3>

                    <div className="space-y-2 pt-1">
                      {counties.length === 0 ? (
                        <p className="text-[13px] text-slate-400 italic py-6 text-center">No address data yet.</p>
                      ) : (
                        counties.map((loc) => (
                          <div key={loc.county} className="space-y-1 text-[13px]">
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
                    <div className="space-y-1 min-w-0">
                      <div className="text-[13px] font-medium text-red-600">Cart Abandonment Rate</div>
                      <div className="text-[15px] font-bold text-slate-900">{cartAbandonmentRate.toFixed(1)}%</div>
                      <p className="text-[13px] text-slate-500">
                        Potential lost:{' '}
                        <span className="font-medium text-slate-800 font-mono">
                          {formatKES(cartPotentialLost)}
                        </span>
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedCartDay(null);
                        setCartModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-2 py-2 rounded transition text-[13px] w-full sm:w-auto justify-center"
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
                          onClick={(data: { date?: string }) => {
                            if (data?.date) {
                              setSelectedCartDay(data.date);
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
                    { label: 'Gross Sales', value: formatKES(sales.summary.gross), delta: sales.summary.deltas?.gross?.delta ?? '0.0%', positive: sales.summary.deltas?.gross?.positive ?? true, icon: DollarSign },
                    { label: 'Net Sales', value: formatKES(sales.summary.net), delta: sales.summary.deltas?.net?.delta ?? '0.0%', positive: sales.summary.deltas?.net?.positive ?? true, icon: Wallet },
                    { label: 'Refunds', value: formatKES(sales.summary.refunds), delta: sales.summary.deltas?.refunds?.delta ?? '0.0%', positive: sales.summary.deltas?.refunds?.positive ?? true, icon: RotateCcw },
                    { label: 'Orders', value: sales.summary.orders.toLocaleString(), delta: sales.summary.deltas?.orders?.delta ?? '0.0%', positive: sales.summary.deltas?.orders?.positive ?? true, icon: ShoppingCart },
                    { label: 'Avg. Order Value', value: formatKES(sales.summary.aov), delta: sales.summary.deltas?.aov?.delta ?? '0.0%', positive: sales.summary.deltas?.aov?.positive ?? true, icon: TrendingUp },
                    { label: 'Revenue Growth', value: `${sales.summary.revenueGrowth}%`, delta: sales.summary.deltas?.revenueGrowth?.delta ?? `${sales.summary.revenueGrowth}%`, positive: sales.summary.deltas?.revenueGrowth?.positive ?? (sales.summary.revenueGrowth >= 0), icon: ArrowUpRight },
                  ].map((s) => (
                    <div key={s.label} className="bg-white border border-slate-200 rounded p-2 space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <s.icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-[13px] font-medium text-slate-500 truncate">{s.label}</span>
                      </div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{s.value}</div>
                      <span
                        className={`inline-flex items-center text-[13px] font-medium px-2 py-0.5 rounded ${s.positive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-600'
                          }`}
                      >
                        {s.positive ? (
                          <ArrowUpRight className="w-3 h-3 mr-0.5" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3 mr-0.5" />
                        )}
                        {s.delta}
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
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[13px] text-slate-600 pt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-950" />
                      Gross
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Net
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                  {[
                    { title: 'Sales by Product', data: sales.by_product },
                    { title: 'Sales by Category', data: sales.by_category },
                    { title: 'Sales by Brand', data: sales.by_brand },
                  ].map((block) => (
                    <div key={block.title} className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                      <h3 className="text-[13px] font-semibold text-slate-900">{block.title}</h3>
                      <div className="space-y-1">
                        {block.data.length === 0 ? (
                          <p className="text-[13px] text-slate-400 italic py-6 text-center">
                            No data for this range.
                          </p>
                        ) : (
                          block.data.map((row, idx) => (
                            <div
                              key={`${row.name || 'row'}-${idx}`}
                              className="px-2 py-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-[13px]">
                                <span className="font-medium text-slate-800 truncate">{row.name}</span>
                                <span className="font-mono font-semibold text-slate-900 shrink-0">
                                  {formatKES(row.revenue)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[13px] text-slate-500 mt-0.5">
                                <span className="truncate">
                                  {row.orders} orders · {row.units} units
                                </span>
                                <span className={row.growth >= 0 ? 'text-emerald-600 shrink-0' : 'text-red-600 shrink-0'}>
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
                      className="bg-white border border-slate-200 rounded p-2 space-y-1 min-w-0"
                    >
                      <div className="text-[13px] font-medium text-slate-500 truncate">{m.label}</div>
                      <div className="text-[15px] font-bold text-slate-900 truncate">{m.value}</div>
                      <span
                        className={`inline-flex items-center text-[13px] font-medium px-2 py-0.5 rounded ${m.positive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-600'
                          }`}
                      >
                        {m.positive ? (
                          <ArrowUpRight className="w-3 h-3 mr-0.5" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3 mr-0.5" />
                        )}
                        {m.delta}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                  <h3 className="text-[13px] font-semibold text-slate-900">New vs Returning Customers</h3>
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
                        <Bar dataKey="returning" name="Returning" stackId="a" fill="#10b981" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[13px] text-slate-600 pt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-950" />
                      New
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Returning
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                  <div className="px-2 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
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
                          <th className="py-2 px-2 font-medium">Customer</th>
                          <th className="py-2 px-2 font-medium">Tier</th>
                          <th className="py-2 px-2 font-medium text-right">Orders</th>
                          <th className="py-2 px-2 font-medium text-right">Lifetime Spend</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customers.top_customers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-400 text-[13px]">
                              No customers yet.
                            </td>
                          </tr>
                        ) : (
                          customers.top_customers.map((c) => (
                            <tr key={c.id} className="hover:bg-slate-50 transition">
                              <td className="py-2 px-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="h-8 w-8 rounded-full bg-blue-950 text-white flex items-center justify-center text-[13px] font-semibold shrink-0">
                                    {c.avatar}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-900 truncate">{c.name}</p>
                                    <p className="text-[13px] text-slate-400 truncate">{c.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-2">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[13px] font-medium border ${c.tier === 'VIP'
                                    ? 'bg-violet-50 text-violet-700 border-violet-100'
                                    : c.tier === 'Gold'
                                      ? 'bg-amber-50 text-amber-700 border-amber-100'
                                      : 'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                >
                                  {c.tier}
                                </span>
                              </td>
                              <td className="py-2 px-2 text-right font-mono text-slate-700">{c.orders}</td>
                              <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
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
                    { label: 'Most Viewed', value: products.summary.most_viewed, icon: Eye, color: 'text-blue-950 bg-blue-50' },
                    { label: 'Most Purchased', value: products.summary.most_purchased, icon: ShoppingCart, color: 'text-emerald-700 bg-emerald-50' },
                    { label: 'Best Seller', value: products.summary.best_seller, icon: TrendingUp, color: 'text-blue-950 bg-blue-50' },
                    { label: 'Low Performers', value: products.summary.low_performers.toString(), icon: ArrowDownRight, color: 'text-amber-700 bg-amber-50' },
                    { label: 'Out of Stock', value: products.summary.out_of_stock.toString(), icon: AlertTriangle, color: 'text-red-600 bg-red-50' },
                    { label: 'Abandoned', value: products.summary.abandoned.toString(), icon: Package, color: 'text-slate-600 bg-slate-50' },
                  ].map((s) => (
                    <div key={s.label} className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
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
                  <div className="px-2 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-slate-700 truncate">Product Performance</span>
                    <span className="text-[13px] text-blue-950 font-medium shrink-0 hidden sm:inline">Tap a row for details</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-2 px-2 font-medium">Product</th>
                          <th className="py-2 px-2 font-medium text-right">Views</th>
                          <th className="py-2 px-2 font-medium text-right">Purchases</th>
                          <th className="py-2 px-2 font-medium text-right">Revenue</th>
                          <th className="py-2 px-2 font-medium text-right">Stock</th>
                          <th className="py-2 px-2 font-medium text-right">Conversion</th>
                          <th className="py-2 px-2 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.rows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400 text-[13px]">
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
                              <td className="py-2 px-2">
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
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-900 truncate max-w-[180px]">{p.name}</p>
                                    <p className="text-[13px] text-slate-400 font-mono truncate max-w-[180px]">{p.sku}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-2 text-right font-mono text-slate-700">{p.views.toLocaleString()}</td>
                              <td className="py-2 px-2 text-right font-mono text-slate-700">{p.purchases}</td>
                              <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                                {formatKES(p.revenue)}
                              </td>
                              <td
                                className={`py-2 px-2 text-right font-mono ${p.stock === 0 ? 'text-red-600 font-semibold' : 'text-slate-700'
                                  }`}
                              >
                                {p.stock === 0 ? 'Out' : p.stock}
                              </td>
                              <td className="py-2 px-2 text-right font-mono text-slate-600">{p.conversion}</td>
                              <td className="py-2 px-2 text-right">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[13px] font-medium border whitespace-nowrap ${PRODUCT_STATUS_STYLES[p.status]}`}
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
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-slate-900 truncate">{ch.name}</div>
                              <div className="text-[13px] text-slate-500 truncate">
                                {ch.visitors.toLocaleString()} visitors
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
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

                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <div>
                            <p className="text-[13px] text-slate-500">Orders</p>
                            <p className="text-[13px] font-semibold text-slate-900 mt-0.5">{ch.orders}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] text-slate-500">Revenue</p>
                            <p className="text-[13px] font-semibold text-slate-900 mt-0.5 truncate">
                              {ch.revenue}
                            </p>
                          </div>
                          <div>
                            <p className="text-[13px] text-slate-500">Conv.</p>
                            <p className="text-[13px] font-semibold text-emerald-600 mt-0.5">{ch.convRate}</p>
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
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[13px] text-slate-600 pt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-950" />
                      Website
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      WhatsApp
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                      Instagram
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
                      Facebook
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      TikTok
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900">Social Activity</h3>
                    <div className="space-y-1">
                      {channels.social_activity.length === 0 ? (
                        <p className="text-[13px] text-slate-400 italic py-4 text-center">
                          No social posts published yet.
                        </p>
                      ) : (
                        channels.social_activity.map((s, idx) => (
                          <div
                            key={`${s.platform || 'platform'}-${idx}`}
                            className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium text-slate-900 truncate">{s.platform}</p>
                                <p className="text-[13px] text-slate-500 truncate">{s.metric}</p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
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
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-slate-900 truncate">{p.platform}</p>
                            <p className="text-[13px] text-slate-500 truncate">{p.metric}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[13px] font-semibold text-blue-950">{p.value}</p>
                            <p className="text-[13px] text-slate-400 truncate max-w-[120px] sm:max-w-[140px]">{p.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
      <p className="text-[13px] font-medium text-slate-500">{label}</p>
      <p className="text-[13px] font-semibold text-slate-900 mt-0.5 truncate">{value}</p>
    </div>
  );
}