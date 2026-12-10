'use client';

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search, Download, Calendar, Printer, ArrowLeft, Check, X,
  MoreVertical, RefreshCw, ChevronRight,
  Send, DollarSign, ChevronDown, Undo2, Ban, Loader2, AlertCircle, Truck,
  FileText, Share2, MapPin, Phone, Mail, Plus, Package, ShoppingBag, Trash2, CheckCircle2,
} from 'lucide-react';
import { QRScannerModal, QRCodeSVG } from '@/components/admin/QRScannerModal';
import { adminApi } from '@/lib/admin-api';
import { useSettings, getShopInfo, type ShopInfo } from '@/components/admin/_settings-context';
import { ApiError } from '@/lib/api';
import type {
  AdminOrderRow,
  AdminOrderDetail,
  AdminOrderStats,
  AdminOrderTabCounts,
  AdminOrderTab,
  AdminOrderStatus,
  AdminOrderPaymentStatus,
  AdminOrderFilters,
  AdminOrderStatusEvent,
  AdminDirectOrder,
  AdminDirectOrderStatus,
  AdminDirectOrderSource,
  AdminProduct,
} from '@/lib/admin-types';

const TABS: { key: AdminOrderTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'paid', label: 'Paid' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'refunded', label: 'Refunded' },
];

const STATUS_LABELS: Record<AdminOrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

const DIRECT_ORDER_STATUSES: AdminDirectOrderStatus[] = [
  'New',
  'Awaiting Payment',
  'Paid',
  'Awaiting Shipment',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];

const directSourceLabel = (s: string | null | undefined): string => {
  if (s === 'whatsapp') return 'WhatsApp';
  if (s === 'phone') return 'Phone';
  if (s === 'admin') return 'Admin';
  if (s === 'live') return 'TikTok LIVE';
  if (s === 'video_dm') return 'Video DM';
  if (s === 'bio_link') return 'Bio Link';
  if (s === 'tiktok_dm') return 'TikTok DM';
  if (s === 'tiktok_comment') return 'TikTok Comment';
  return String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
};

const SHOP = {
  name: 'RazeStore',
  displayName: 'RAZESTORE KENYA',
  logo: '/logo.jpeg',
  tagline: 'Genuine Electronics · Nationwide Delivery',
  address: 'Biashara Street, Nairobi CBD',
  phone: '+254 116 103 872',
  email: 'hello@razestore.co.ke',
  website: 'razestore.co.ke',
  vatPin: 'P051234567X',
  warranty: '12 Months Hardware Coverage',
  security: 'Warranty Void If Seal Is Damaged',
};

const THERMAL_LABEL_WIDTH_MM = 80;
const THERMAL_LABEL_HEIGHT_MM = 100;

const formatKES = (amount: string | number): string => {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return 'KES 0';
  return `KES ${num.toLocaleString('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (iso: string): string => {
  try {
    return new Date(iso).toLocaleString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const formatDateShort = (iso: string): string => {
  try {
    return new Date(iso).toLocaleDateString('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
};

const toWaNumber = (raw?: string | null): string => {
  if (!raw) return '';
  return raw.replace(/[^\d]/g, '').replace(/^0/, '254');
};

const statusColor = (s: AdminOrderStatus): string => {
  switch (s) {
    case 'delivered': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    case 'shipped': return 'bg-indigo-50 text-indigo-700 border-indigo-100';
    case 'processing': return 'bg-blue-50 text-blue-950 border-blue-100';
    case 'confirmed': return 'bg-sky-50 text-sky-900 border-sky-200';
    case 'returned': return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'cancelled':
    case 'failed': return 'bg-red-50 text-red-600 border-red-100';
    case 'pending':
    default: return 'bg-amber-50 text-amber-700 border-amber-100';
  }
};

const statusDotColor = (s: AdminOrderStatus): string => {
  switch (s) {
    case 'delivered': return 'bg-emerald-500';
    case 'shipped': return 'bg-indigo-500';
    case 'processing': return 'bg-blue-500';
    case 'confirmed': return 'bg-sky-500';
    case 'returned': return 'bg-orange-500';
    case 'cancelled':
    case 'failed': return 'bg-red-500';
    case 'pending':
    default: return 'bg-amber-500';
  }
};

const paymentStatusColor = (s: AdminOrderPaymentStatus): string => {
  switch (s) {
    case 'paid': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    case 'refunded': return 'bg-indigo-50 text-indigo-700 border-indigo-100';
    case 'failed': return 'bg-red-50 text-red-600 border-red-100';
    case 'unpaid':
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

const paymentDotColor = (s: AdminOrderPaymentStatus): string => {
  switch (s) {
    case 'paid': return 'bg-emerald-500';
    case 'failed': return 'bg-red-500';
    case 'refunded': return 'bg-indigo-500';
    case 'unpaid':
    default: return 'bg-amber-500';
  }
};

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

const PrintStyles = () => (
  <style jsx global>{`
    .thermal-page {
      display: none;
    }
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      body * {
        visibility: hidden !important;
      }
      .thermal-page,
      .thermal-page * {
        visibility: visible !important;
      }
      .thermal-page {
        display: block !important;
        position: static !important;
        width: auto !important;
        height: auto !important;
        background: #ffffff;
      }
      .thermal-sticker {
        width: ${THERMAL_LABEL_WIDTH_MM}mm;
        height: ${THERMAL_LABEL_HEIGHT_MM}mm;
        padding: 3mm 4mm;
        box-sizing: border-box;
        page-break-after: always;
        break-after: page;
        page-break-inside: avoid;
        break-inside: avoid;
        display: flex;
        flex-direction: column;
        color: #000000;
        background: #ffffff;
        font-family: 'Courier New', ui-monospace, monospace;
        overflow: hidden;
      }
      .thermal-sticker:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .thermal-receipt {
        width: ${THERMAL_LABEL_WIDTH_MM}mm;
        padding: 3mm 4mm;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        color: #000000;
        background: #ffffff;
        font-family: 'Courier New', ui-monospace, monospace;
      }
      .thermal-divider {
        border-top: 1pt dashed #000000;
        margin: 1.5mm 0;
      }
      .thermal-header {
        text-align: center;
      }
      .thermal-header-title {
        font-size: 12pt;
        font-weight: 700;
        letter-spacing: 0.5px;
      }
      .thermal-header-sub {
        font-size: 8pt;
        margin-top: 0.5mm;
      }
      .thermal-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 2mm;
        padding: 0.5mm 0;
        font-size: 8.5pt;
      }
      .thermal-label {
        font-weight: 700;
        flex-shrink: 0;
      }
      .thermal-value {
        text-align: right;
        word-break: break-word;
      }
      .thermal-value-mono {
        font-weight: 700;
        letter-spacing: 0.5px;
      }
      .thermal-products {
        font-size: 8pt;
      }
      .thermal-product-item {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 2mm;
        padding: 0.6mm 0;
        border-bottom: 0.5pt dotted #000000;
      }
      .thermal-product-item:last-child {
        border-bottom: none;
      }
      .thermal-product-name {
        flex: 1;
        word-break: break-word;
      }
      .thermal-product-qty {
        flex-shrink: 0;
        font-weight: 700;
      }
      .thermal-qr {
        display: flex;
        justify-content: center;
        padding: 1.5mm 0;
      }
      .thermal-footer {
        font-size: 7.5pt;
        line-height: 1.5;
        margin-top: 0.5mm;
      }
      .no-print {
        display: none !important;
      }
      @page {
        size: ${THERMAL_LABEL_WIDTH_MM}mm ${THERMAL_LABEL_HEIGHT_MM}mm;
        margin: 0;
      }
    }
  `}</style>
);

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-[13px] text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin mr-2" />
          Loading orders…
        </div>
      }
    >
      <PrintStyles />
      <OrdersPageInner />
    </Suspense>
  );
}

type OrdersViewMode = 'store' | 'direct' | 'create';

function OrdersPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialRef = searchParams.get('reference');
  const [selectedReference, setSelectedReference] = useState<string | null>(initialRef);

  const deriveMode = (): OrdersViewMode => {
    if (searchParams.get('action') === 'create') return 'create';
    if (searchParams.get('channel') === 'direct') return 'direct';
    return 'store';
  };
  const [viewMode, setViewMode] = useState<OrdersViewMode>(deriveMode);
  const [createdOrderBanner, setCreatedOrderBanner] = useState<string | null>(null);

  const searchKey = searchParams.toString();
  useEffect(() => {
    const ref = searchParams.get('reference');
    if (ref !== selectedReference) setSelectedReference(ref);
    if (!ref) {
      if (searchParams.get('action') === 'create') setViewMode('create');
      else if (searchParams.get('channel') === 'direct') setViewMode('direct');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  const switchMode = (next: OrdersViewMode) => {
    setViewMode(next);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('reference');
    params.delete('action');
    params.delete('channel');
    if (next === 'create') params.set('action', 'create');
    if (next === 'direct') params.set('channel', 'direct');
    const qs = params.toString();
    router.replace(qs ? `/admin/orders?${qs}` : '/admin/orders');
  };

  const handleBack = () => {
    setSelectedReference(null);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('reference');
    const qs = params.toString();
    router.replace(qs ? `/admin/orders?${qs}` : '/admin/orders');
  };

  const handleSelectOrder = (reference: string) => {
    setSelectedReference(reference);
    const params = new URLSearchParams(searchParams.toString());
    params.set('reference', reference);
    router.replace(`/admin/orders?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16 relative">
      {selectedReference ? (
        <OrderDetailPage reference={selectedReference} onBack={handleBack} />
      ) : viewMode === 'create' ? (
        <CreateDirectOrderPage
          onCancel={() => switchMode('direct')}
          onSuccess={(order) => {
            setCreatedOrderBanner(`Order ${order.reference} created`);
            switchMode('direct');
          }}
        />
      ) : viewMode === 'direct' ? (
        <DirectOrdersListPage
          onSwitchMode={switchMode}
          initialToast={createdOrderBanner}
          onClearInitialToast={() => setCreatedOrderBanner(null)}
        />
      ) : (
        <OrdersListPage onSelectOrder={handleSelectOrder} onSwitchMode={switchMode} />
      )}

      <QRScannerModal />
    </div>
  );
}

function ReportsBreadcrumb() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const range = searchParams.get('range');
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  const from = searchParams.get('from');

  if (!range) return null;

  const back = new URLSearchParams();
  back.set('tab', from ?? 'orders');
  back.set('range', range);
  if (range === 'custom' && start && end) {
    back.set('start', start);
    back.set('end', end);
  }

  return (
    <div className="mb-1 flex items-center gap-2 text-[13px] text-slate-500">
      <button
        onClick={() => router.push(`/admin/reports?${back.toString()}`)}
        className="text-blue-950 hover:underline font-medium"
      >
        Reports
      </button>
      <ChevronRight className="w-3 h-3 text-slate-400" />
      <span className="text-slate-700">Orders</span>
    </div>
  );
}

function OrdersListPage({
  onSelectOrder,
  onSwitchMode,
}: {
  onSelectOrder: (reference: string) => void;
  onSwitchMode: (mode: OrdersViewMode) => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const searchKey = searchParams.toString();

  const [rows, setRows] = useState<AdminOrderRow[]>([]);
  const [stats, setStats] = useState<AdminOrderStats | null>(null);
  const [tabCounts, setTabCounts] = useState<AdminOrderTabCounts | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminOrderTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const initialDates = useMemo(() => {
    const date = searchParams.get('date');
    const range = searchParams.get('range');
    const start = searchParams.get('start');
    const end = searchParams.get('end');

    if (date) return { from: date, to: date };
    if (range === 'custom' && start && end) return { from: start, to: end };
    return { from: '', to: '' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [dateFrom, setDateFrom] = useState(initialDates.from);
  const [dateTo, setDateTo] = useState(initialDates.to);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const appliedKeyRef = useRef<string>('');
  useEffect(() => {
    if (appliedKeyRef.current === searchKey) return;
    appliedKeyRef.current = searchKey;

    const date = searchParams.get('date');
    const range = searchParams.get('range');
    const start = searchParams.get('start');
    const end = searchParams.get('end');

    if (date) {
      setDateFrom(date);
      setDateTo(date);
    } else if (range === 'custom' && start && end) {
      setDateFrom(start);
      setDateTo(end);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  const refreshAggregates = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([
        adminApi.orders.tabCounts(),
        adminApi.orders.stats(),
      ]);
      setTabCounts(c);
      setStats(s);
    } catch {
      void 0;
    }
  }, []);

  useEffect(() => { void refreshAggregates(); }, [refreshAggregates]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: AdminOrderFilters = { tab: activeTab };
      if (searchQuery.trim()) filters.search = searchQuery.trim();
      if (dateFrom) filters.date_from = dateFrom;
      if (dateTo) filters.date_to = dateTo;

      const res = await adminApi.orders.list(filters);
      setRows(res.results);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message || 'Could not load orders.'
          : 'Could not load orders.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery, dateFrom, dateTo]);

  useEffect(() => {
    const t = setTimeout(fetchList, 250);
    return () => clearTimeout(t);
  }, [fetchList]);

  const clearDates = () => {
    setDateFrom('');
    setDateTo('');
    const params = new URLSearchParams(searchParams.toString());
    params.delete('date');
    params.delete('start');
    params.delete('end');
    const qs = params.toString();
    router.replace(qs ? `/admin/orders?${qs}` : '/admin/orders');
  };

  const handleExport = async () => {
    setToastMessage('Exporting orders CSV…');
    try {
      const filters: AdminOrderFilters = { tab: activeTab };
      if (searchQuery.trim()) filters.search = searchQuery.trim();
      if (dateFrom) filters.date_from = dateFrom;
      if (dateTo) filters.date_to = dateTo;

      const { csv } = await adminApi.orders.export(filters);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setToastMessage('Exported orders');
    } catch {
      setToastMessage('Export failed');
    }
  };

  const tabCount = (key: AdminOrderTab): number => {
    if (!tabCounts) return 0;
    return (tabCounts as unknown as Record<string, number>)[key] ?? 0;
  };

  const hasDateFilter = Boolean(dateFrom || dateTo);
  const activeTabLabel = TABS.find((t) => t.key === activeTab)?.label ?? 'All';

  return (
    <>
      {toastMessage && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-3 py-2 rounded flex items-center gap-2 text-[13px] no-print">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-[1700px] mx-auto px-2 py-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-[15px] font-semibold text-slate-900">Orders</h1>
              <p className="text-[13px] text-slate-500 mt-0.5">
                Manage customer orders and deliveries
              </p>
            </div>
            <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => onSwitchMode('store')}
                className="px-2.5 py-1 rounded text-[13px] font-medium bg-white text-blue-950 shadow-sm"
              >
                Store Orders
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('direct')}
                className="px-2.5 py-1 rounded text-[13px] font-medium text-slate-600 hover:text-slate-900"
              >
                Direct &amp; Social
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('create')}
              className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New order</span>
            </button>
          </div>
        </div>

        <div className="max-w-[1700px] mx-auto px-2 pb-2 flex items-center gap-2 border-t border-slate-100 pt-2">
          <FloatingDropdown
            width={260}
            align="left"
            trigger={({ open, toggle, ref }) => (
              <button
                ref={ref}
                onClick={toggle}
                className="inline-flex items-center gap-2 px-2.5 py-2 rounded text-[13px] font-medium bg-blue-950 text-white hover:bg-blue-900 transition"
              >
                <span className="truncate">{activeTabLabel}</span>
                <span className="text-[13px] px-2 py-0.5 rounded bg-blue-900 text-white">
                  {tabCount(activeTab)}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition ${open ? 'rotate-180' : ''}`} />
              </button>
            )}
          >
            {({ close }) => (
              <>
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      onClick={() => {
                        setActiveTab(tab.key);
                        close();
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded text-[13px] transition ${isActive
                          ? 'bg-blue-50 text-blue-950 font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                      <span className="truncate">{tab.label}</span>
                      <span
                        className={`text-[13px] px-2 py-0.5 rounded shrink-0 ${isActive
                            ? 'bg-blue-100 text-blue-950'
                            : 'bg-slate-100 text-slate-600'
                          }`}
                      >
                        {tabCount(tab.key)}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </FloatingDropdown>
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
        <ReportsBreadcrumb />

        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
            <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-slate-500">Active</p>
                <p className="text-[15px] font-bold text-slate-900 mt-0.5">{stats.active_orders}</p>
                <p className="text-[12px] text-slate-400 mt-0.5">In progress</p>
              </div>
              <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                <RefreshCw className="w-4 h-4" />
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-slate-500">Pending</p>
                <p className="text-[15px] font-bold text-slate-900 mt-0.5">{stats.pending_orders}</p>
                <p className="text-[12px] text-slate-400 mt-0.5">Need action</p>
              </div>
              <span className="w-8 h-8 rounded bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded p-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-slate-500">Revenue today</p>
                <p className="text-[15px] font-bold text-slate-900 mt-0.5 truncate">
                  {formatKES(stats.revenue_today)}
                </p>
                <p className="text-[12px] text-slate-400 mt-0.5">This month: {formatKES(stats.revenue_month)}</p>
              </div>
              <span className="w-8 h-8 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <DollarSign className="w-4 h-4" />
              </span>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded p-2 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search order #, customer, phone…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded pl-9 pr-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-white border border-slate-200 rounded pl-9 pr-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950 w-40"
                title="From date"
              />
            </div>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-white border border-slate-200 rounded pl-9 pr-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950 w-40"
                title="To date"
              />
            </div>

            {hasDateFilter && (
              <button
                onClick={clearDates}
                className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2 py-2 rounded text-[13px]"
              >
                <X className="w-3.5 h-3.5" />
                Clear dates
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-2 py-2 rounded flex items-center gap-2 text-[13px]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2 px-3 font-medium">Order #</th>
                  <th className="py-2 px-3 font-medium">Customer</th>
                  <th className="py-2 px-3 font-medium text-center">Items</th>
                  <th className="py-2 px-3 font-medium text-right">Total</th>
                  <th className="py-2 px-3 font-medium">Payment</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 px-3 font-medium">Date</th>
                  <th className="py-2 px-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">
                      <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                      Loading orders…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">
                      No orders match your filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((ord) => (
                    <tr
                      key={ord.reference}
                      onClick={() => onSelectOrder(ord.reference)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono font-medium text-slate-900">
                        #{ord.reference}
                      </td>
                      <td className="py-2 px-3">
                        <p className="font-medium text-slate-900 truncate max-w-[200px]">
                          {ord.customer_name || '—'}
                        </p>
                        <p className="text-[12px] text-slate-400 font-mono">
                          {ord.customer_phone || '—'}
                        </p>
                      </td>
                      <td className="py-2 px-3 text-center text-slate-700">{ord.item_count}</td>
                      <td className="py-2 px-3 text-right font-medium text-slate-900">
                        {formatKES(ord.total)}
                      </td>
                      <td className="py-2 px-3">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium border border-slate-200">
                          {ord.payment_method}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-medium border ${statusColor(ord.status)}`}
                        >
                          {STATUS_LABELS[ord.status]}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-400 font-mono text-[12px]">
                        {formatDate(ord.date)}
                      </td>
                      <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onSelectOrder(ord.reference)}
                          className="p-1.5 rounded bg-slate-100 hover:bg-blue-950 hover:text-white text-slate-700 transition"
                          aria-label="View order"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}

function OrderDetailPage({
  reference,
  onBack,
}: {
  reference: string;
  onBack: () => void;
}) {
  const { settings: runtimeSettings } = useSettings();
  const shop = getShopInfo(runtimeSettings);
  const vatRate = runtimeSettings?.vat_rate || '16';
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const [whatsAppOpen, setWhatsAppOpen] = useState(false);
  const [whatsAppText, setWhatsAppText] = useState('');

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');

  const [trackingOpen, setTrackingOpen] = useState(false);
  const [trackingCourier, setTrackingCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  const [newNote, setNewNote] = useState('');

  const [printMode, setPrintMode] = useState<'labels' | 'receipt' | null>(null);
  const [labelPrintBusy, setLabelPrintBusy] = useState(false);

  const receiptRef = useRef<HTMLDivElement | null>(null);

  const anyModalOpen = whatsAppOpen || refundOpen || trackingOpen;

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  const flash = useCallback((msg: string) => setToastMessage(msg), []);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await adminApi.orders.detail(reference);
      setOrder(d);
      setWhatsAppText(
        `Hello ${d.customer_name || 'there'}, an update on your order #${d.reference}: ` +
        `current status is ${d.status_label}.`,
      );
      setTrackingCourier(d.courier || '');
      setTrackingNumber(d.tracking_number || '');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message || 'Could not load order.'
          : 'Could not load order.',
      );
    } finally {
      setLoading(false);
    }
  }, [reference]);

  useEffect(() => { void fetchDetail(); }, [fetchDetail]);

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !actionBusy) {
        setWhatsAppOpen(false);
        setRefundOpen(false);
        setTrackingOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anyModalOpen, actionBusy]);

  const runAction = async <T,>(
    fn: () => Promise<T>,
    successMsg: string,
  ): Promise<boolean> => {
    if (actionBusy) return false;
    setActionBusy(true);
    try {
      await fn();
      flash(successMsg);
      await fetchDetail();
      return true;
    } catch (err) {
      flash(
        err instanceof ApiError
          ? err.message || 'Action failed.'
          : 'Action failed.',
      );
      return false;
    } finally {
      setActionBusy(false);
    }
  };

  const updateStatus = async (newStatus: AdminOrderStatus) => {
    if (!order || newStatus === order.status) return;
    await runAction(
      () => adminApi.orders.setStatus(order.reference, newStatus),
      `Status updated to ${STATUS_LABELS[newStatus]}`,
    );
  };

  const sendWhatsApp = async () => {
    if (!order) return;
    const ok = await runAction(
      () => adminApi.orders.whatsapp(order.reference, whatsAppText.trim()),
      'WhatsApp update logged',
    );
    if (ok) setWhatsAppOpen(false);
  };

  const confirmRefund = async () => {
    if (!order) return;
    const ok = await runAction(
      () => adminApi.orders.refund(order.reference, { reason: refundReason.trim() }),
      'Order marked as refunded',
    );
    if (ok) {
      setRefundOpen(false);
      setRefundReason('');
    }
  };

  const saveTracking = async () => {
    if (!order) return;
    if (!trackingCourier.trim() && !trackingNumber.trim()) {
      flash('Provide a courier, a tracking number, or both.');
      return;
    }
    const ok = await runAction(
      () => adminApi.orders.setTracking(order.reference, {
        courier: trackingCourier.trim(),
        tracking_number: trackingNumber.trim(),
      }),
      'Tracking updated',
    );
    if (ok) setTrackingOpen(false);
  };

  const markReturned = async () => {
    if (!order) return;
    await runAction(
      () => adminApi.orders.markReturned(order.reference),
      'Order marked as Returned',
    );
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !newNote.trim()) return;
    const ok = await runAction(
      () => adminApi.orders.addNote(order.reference, newNote.trim()),
      'Note added',
    );
    if (ok) setNewNote('');
  };

  const handlePrintLabels = () => {
    if (!order) return;
    if (order.items.length === 0) {
      flash('No items to print.');
      return;
    }
    if (labelPrintBusy) return;
    setLabelPrintBusy(true);
    setPrintMode('labels');
  };

  const handlePrintThermalReceipt = () => {
    if (!order || labelPrintBusy) return;
    setLabelPrintBusy(true);
    setPrintMode('receipt');
  };

  useEffect(() => {
    if (!printMode || !order) return;

    let cancelled = false;
    const printRef = order.reference;
    const itemCount = order.items.length;

    const timer = setTimeout(() => {
      if (cancelled) return;
      window.print();
    }, 300);

    const onAfterPrint = () => {
      if (cancelled) return;
      setPrintMode(null);
      setLabelPrintBusy(false);

      const actionLabel =
        printMode === 'receipt'
          ? `[System] Printed thermal receipt · ${new Date().toISOString()}`
          : `[System] Printed ${itemCount} thermal warranty label${itemCount === 1 ? '' : 's'} · ${new Date().toISOString()}`;
      adminApi.orders
        .addNote(printRef, actionLabel)
        .then(() => flash(printMode === 'receipt' ? 'Receipt printed' : 'Labels printed'))
        .catch(() => flash(printMode === 'receipt' ? 'Receipt printed' : 'Labels printed · audit log failed'));

      window.removeEventListener('afterprint', onAfterPrint);
    };

    window.addEventListener('afterprint', onAfterPrint);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [printMode, order, flash]);

  const handleDownloadPdf = async () => {
    if (!order || pdfBusy) return;
    setPdfBusy(true);
    try {
      const blob = await adminApi.orders.downloadPdf(order.reference);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${order.reference}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flash('Receipt downloaded');
    } catch (err) {
      flash(
        err instanceof ApiError
          ? err.message || 'Could not download receipt.'
          : 'Could not download receipt.',
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!order) return;
    const wa = toWaNumber(order.customer_phone);
    const lines: string[] = [];
    lines.push(`*${shop.name}* — Order Receipt`);
    lines.push('');
    lines.push(`Hi ${order.customer_name || 'there'},`);
    lines.push(`Thanks for your purchase! Here is your receipt summary:`);
    lines.push('');
    lines.push(`Order: #${order.reference}`);
    lines.push(`Date: ${formatDateShort(order.created_at)}`);
    if (order.payments[0]?.mpesa_receipt_number) {
      lines.push(`M-Pesa Ref: ${order.payments[0].mpesa_receipt_number}`);
    }
    lines.push('');
    lines.push('*Items:*');
    order.items.forEach((it) => {
      const serial = it.serial_number ? ` (S/N ${it.serial_number})` : '';
      const imei = it.imei ? ` (IMEI ${it.imei})` : '';
      lines.push(`• ${it.name} ×${it.quantity}${serial}${imei} — ${formatKES(it.subtotal)}`);
    });
    lines.push('');
    lines.push(`Subtotal: ${formatKES(order.subtotal)}`);
    if (parseFloat(order.discount) > 0) {
      lines.push(`Discount: -${formatKES(order.discount)}`);
    }
    lines.push(`Shipping: ${parseFloat(order.shipping) === 0 ? 'Free' : formatKES(order.shipping)}`);
    lines.push(`VAT (${vatRate}%): ${formatKES(order.tax)}`);
    lines.push(`*Total: ${formatKES(order.total)}*`);
    lines.push('');
    lines.push(`Payment status: ${order.payment_status_label}`);
    lines.push('');
    lines.push(`Need help? Call ${shop.phone}`);

    const text = encodeURIComponent(lines.join('\n'));
    const url = wa
      ? `https://wa.me/${wa}?text=${text}`
      : `https://wa.me/?text=${text}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[13px] text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        Loading order…
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center p-2">
        <div className="bg-white border border-slate-200 rounded p-6 max-w-md w-full text-center space-y-2">
          <div className="w-12 h-12 bg-red-50 text-red-600 rounded flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-[15px] font-semibold text-slate-900">Order not found</h1>
          <p className="text-[13px] text-slate-600">
            {error || 'We could not load this order.'}
          </p>
          <button
            onClick={onBack}
            className="bg-blue-950 hover:bg-blue-900 text-white font-medium py-2 px-3 rounded text-[13px] transition"
          >
            Back to list
          </button>
        </div>
      </div>
    );
  }

  const isTerminal =
    order.status === 'delivered' ||
    order.status === 'returned' ||
    order.status === 'cancelled' ||
    order.status === 'failed';

  const canRefund = order.payment_status === 'paid';
  const canMarkReturned = order.status === 'shipped' || order.status === 'delivered';

  const mpesaRef = order.payments[0]?.mpesa_receipt_number || '—';
  const receiptQrValue = JSON.stringify({
    ref: order.reference,
    total: order.total,
    mpesa: mpesaRef,
    token: order.verify_token || order.reference,
    verify: `https://${shop.website}/verify/${order.reference}`,
  });

  return (
    <>
      {toastMessage && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-3 py-2 rounded flex items-center gap-2 text-[13px] no-print">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {printMode && (
        <div className="thermal-page">
          {printMode === 'receipt' ? (
            <ThermalOrderReceipt order={order} mpesaRef={mpesaRef} qrValue={receiptQrValue} shop={shop} vatRate={vatRate} />
          ) : (
            <ThermalSticker order={order} shop={shop} />
          )}
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-[1700px] mx-auto px-2 py-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              className="h-8 w-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[15px] font-semibold text-slate-900 font-mono">
                  #{order.reference}
                </h1>
                <span
                  className={`inline-block px-2 py-0.5 rounded font-medium text-[13px] border ${statusColor(order.status)}`}
                >
                  {order.status_label}
                </span>
                <span
                  className={`inline-block px-2 py-0.5 rounded font-medium text-[13px] border ${paymentStatusColor(order.payment_status)}`}
                >
                  {order.payment_status_label}
                </span>
              </div>
              <p className="text-[13px] text-slate-500">
                Placed {formatDate(order.created_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadPdf}
              disabled={pdfBusy}
              className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
            >
              {pdfBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Receipt PDF</span>
            </button>
            <button
              onClick={handlePrintThermalReceipt}
              disabled={labelPrintBusy || actionBusy}
              title="Prints 80mm thermal receipt"
              className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
            >
              {labelPrintBusy && printMode === 'receipt' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Printer className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Print Receipt</span>
            </button>
            <button
              onClick={handlePrintLabels}
              disabled={labelPrintBusy || actionBusy}
              title={`Prints one ${THERMAL_LABEL_WIDTH_MM}×${THERMAL_LABEL_HEIGHT_MM}mm warranty sticker listing all items`}
              className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
            >
              {labelPrintBusy && printMode === 'labels' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Printer className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Sticker</span>
            </button>
            <button
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-2.5 py-2 rounded text-[13px]"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>

            <span className="hidden md:block h-6 w-px bg-slate-200" />

            <FloatingDropdown
              width={220}
              align="right"
              trigger={({ open, toggle, ref }) => (
                <button
                  ref={ref}
                  onClick={toggle}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${statusDotColor(order.status)}`}
                  />
                  <span className="truncate">{STATUS_LABELS[order.status]}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition ${open ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
            >
              {({ close }) => (
                <>
                  {(Object.keys(STATUS_LABELS) as AdminOrderStatus[]).map((k) => {
                    const isActive = k === order.status;
                    return (
                      <button
                        key={k}
                        onClick={() => {
                          close();
                          if (!isActive) void updateStatus(k);
                        }}
                        disabled={actionBusy || isActive}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded text-[13px] transition disabled:opacity-60 ${isActive
                            ? 'bg-blue-50 text-blue-950'
                            : 'text-slate-700 hover:bg-slate-50'
                          }`}
                      >
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-medium text-[13px] border ${statusColor(k)}`}
                        >
                          {STATUS_LABELS[k]}
                        </span>
                        {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </>
              )}
            </FloatingDropdown>

            <button
              onClick={() => setWhatsAppOpen(true)}
              disabled={actionBusy}
              className="inline-flex items-center gap-2 bg-blue-950 hover:bg-blue-900 text-white font-medium px-2.5 py-2 rounded text-[13px] transition disabled:opacity-60"
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Message</span>
            </button>

            {canRefund && (
              <button
                onClick={() => setRefundOpen(true)}
                disabled={actionBusy}
                className="inline-flex items-center gap-2 bg-white border border-red-200 hover:bg-red-50 text-red-600 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Refund</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-2 py-2 grid grid-cols-1 lg:grid-cols-3 gap-2">
        <div className="lg:col-span-2 space-y-2">
          <ReceiptCard
            ref={receiptRef}
            order={order}
            mpesaRef={mpesaRef}
            qrValue={receiptQrValue}
              shop={shop}
              vatRate={vatRate}
          />
        </div>

        <div className="space-y-2 no-print">
          <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
            <h2 className="text-[13px] font-semibold text-slate-900">Customer</h2>
            <div className="space-y-2 text-[13px]">
              <p className="font-medium text-slate-900">
                {order.customer_name || '—'}
              </p>
              <p className="text-slate-600 font-mono flex items-center gap-2">
                <Phone className="w-3 h-3 text-slate-400" />
                {order.customer_phone || '—'}
              </p>
              <p className="text-slate-600 truncate flex items-center gap-2">
                <Mail className="w-3 h-3 text-slate-400" />
                {order.customer_email || '—'}
              </p>

              {(order.contact_email || order.contact_phone) &&
                (order.contact_email !== order.customer_email ||
                  order.contact_phone !== order.customer_phone) && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-slate-500 text-[12px]">Delivery contact</p>
                    <p className="text-slate-800 mt-0.5 font-mono">
                      {order.contact_phone}
                    </p>
                    <p className="text-slate-800 truncate">{order.contact_email}</p>
                  </div>
                )}

              {order.notes && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-slate-500 text-[12px]">Customer note</p>
                  <p className="text-slate-700 whitespace-pre-line mt-0.5">
                    {order.notes}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-slate-900">Shipping</h2>
              <button
                onClick={() => setTrackingOpen(true)}
                disabled={actionBusy}
                className="text-[13px] text-blue-950 hover:underline font-medium disabled:opacity-60"
              >
                {order.courier || order.tracking_number ? 'Edit' : 'Add tracking'}
              </button>
            </div>

            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Method</span>
                <span className="font-medium text-slate-900">{order.delivery_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Courier</span>
                <span className="font-medium text-slate-900">
                  {order.courier || 'Not assigned'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tracking</span>
                <span className="font-mono font-medium text-blue-950 truncate">
                  {order.tracking_number || 'Pending'}
                </span>
              </div>
              {order.estimated_delivery && (
                <div className="flex justify-between">
                  <span className="text-slate-500">ETA</span>
                  <span className="font-medium text-slate-900">
                    {order.estimated_delivery}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              {canMarkReturned && (
                <button
                  onClick={markReturned}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-700 font-medium px-2.5 py-2 rounded text-[13px] transition disabled:opacity-60"
                >
                  <Undo2 className="w-3 h-3" />
                  Mark Returned
                </button>
              )}
              {!isTerminal && (
                <button
                  onClick={() => updateStatus('cancelled')}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-2 bg-red-50 border border-red-200 hover:bg-red-100 text-red-600 font-medium px-2.5 py-2 rounded text-[13px] transition disabled:opacity-60"
                >
                  <Ban className="w-3 h-3" />
                  Cancel Order
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
            <h2 className="text-[13px] font-semibold text-slate-900">
              Internal notes
            </h2>

            <div className="bg-slate-50 border border-slate-200 rounded p-2 text-[13px] text-slate-700 whitespace-pre-line min-h-[60px]">
              {order.internal_notes || 'No internal notes yet.'}
            </div>

            <form onSubmit={addNote} className="space-y-2 pt-2 border-t border-slate-100">
              <input
                type="text"
                placeholder="Add internal note…"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                disabled={actionBusy}
                className="w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={actionBusy || !newNote.trim()}
                  className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Add note
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
            <h2 className="text-[13px] font-semibold text-slate-900">
              Status timeline
            </h2>
            {order.timeline.length === 0 ? (
              <p className="text-[13px] text-slate-400 italic py-2">
                No status events recorded yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {order.timeline.map((t: AdminOrderStatusEvent) => {
                  const isCancel = t.to_status === 'cancelled' || t.to_status === 'failed';
                  const isReturn = t.to_status === 'returned';
                  return (
                    <li
                      key={t.id}
                      className="bg-slate-50 border border-slate-200 rounded p-2 flex items-start gap-2"
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${isCancel
                            ? 'bg-red-100 text-red-700'
                            : isReturn
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-blue-100 text-blue-900'
                          }`}
                      >
                        {isCancel ? (
                          <X className="w-3 h-3" />
                        ) : isReturn ? (
                          <Undo2 className="w-3 h-3" />
                        ) : (
                          <Check className="w-3 h-3" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-slate-900">
                          {t.from_label ? `${t.from_label} → ${t.status_label}` : t.status_label}
                        </p>
                        {t.note && (
                          <p className="text-[13px] text-slate-600 mt-0.5">{t.note}</p>
                        )}
                        <p className="text-[12px] text-slate-400 mt-0.5">
                          {t.actor_label || 'System'} · {formatDate(t.created_at)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </main>

      {whatsAppOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 no-print"
          onClick={() => !actionBusy && setWhatsAppOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded max-w-lg w-full p-3 shadow-xl space-y-2 text-[13px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-slate-900">
                Send WhatsApp update
              </h3>
              <button
                onClick={() => setWhatsAppOpen(false)}
                disabled={actionBusy}
                className="h-8 w-8 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-slate-500 mb-1.5 text-[12px]">Preview</p>
              <div className="bg-emerald-50 border border-emerald-200 rounded p-2 text-slate-800">
                <p className="whitespace-pre-line">{whatsAppText}</p>
                <p className="text-[12px] text-slate-400 text-right mt-2">
                  Just now ✓✓
                </p>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-medium mb-1.5">
                Edit message
              </label>
              <textarea
                rows={4}
                value={whatsAppText}
                onChange={(e) => setWhatsAppText(e.target.value)}
                disabled={actionBusy}
                className="w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setWhatsAppOpen(false)}
                disabled={actionBusy}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={sendWhatsApp}
                disabled={actionBusy || !whatsAppText.trim()}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
              >
                {actionBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {refundOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 no-print"
          onClick={() => !actionBusy && setRefundOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded max-w-md w-full p-3 shadow-xl text-center space-y-2 text-[13px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">
                Process refund
              </h3>
              <p className="text-slate-500 mt-1">
                Mark this order as refunded for <strong>{formatKES(order.total)}</strong>.
                The actual M-Pesa reversal is handled separately.
              </p>
            </div>

            <label className="block text-left">
              <span className="text-slate-700 font-medium">Reason (optional)</span>
              <textarea
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                disabled={actionBusy}
                rows={2}
                placeholder="Customer returned item, wrong model…"
                className="mt-1.5 w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60"
              />
            </label>

            <div className="flex justify-center gap-2 pt-2">
              <button
                onClick={() => setRefundOpen(false)}
                disabled={actionBusy}
                className="flex-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmRefund}
                disabled={actionBusy}
                className="flex-1 bg-red-600 hover:bg-red-500 text-white font-medium py-2 rounded text-[13px] disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm refund
              </button>
            </div>
          </div>
        </div>
      )}

      {trackingOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 no-print"
          onClick={() => !actionBusy && setTrackingOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded max-w-md w-full p-3 shadow-xl space-y-2 text-[13px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </span>
              <h3 className="text-[15px] font-semibold text-slate-900">
                Shipping details
              </h3>
            </div>

            <label className="block">
              <span className="text-slate-700 font-medium">Courier</span>
              <input
                type="text"
                value={trackingCourier}
                onChange={(e) => setTrackingCourier(e.target.value)}
                disabled={actionBusy}
                placeholder="e.g. G4S Courier, Sendy"
                className="mt-1.5 w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60"
              />
            </label>

            <label className="block">
              <span className="text-slate-700 font-medium">Tracking number</span>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                disabled={actionBusy}
                placeholder="e.g. G4S-NBO-49201"
                className="mt-1.5 w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] font-mono focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60"
              />
            </label>

            <p className="text-[12px] text-slate-500">
              Tracking is separate from status. Change status to <span className="font-medium">Shipped</span> to notify the customer.
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setTrackingOpen(false)}
                disabled={actionBusy}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={saveTracking}
                disabled={actionBusy}
                className="inline-flex items-center gap-2 bg-blue-950 hover:bg-blue-900 text-white font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-60"
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ThermalOrderReceipt({
  order,
  mpesaRef,
  qrValue,
  shop = SHOP,
  vatRate = '16',
}: {
  order: AdminOrderDetail;
  mpesaRef: string;
  qrValue: string;
  shop?: ShopInfo;
  vatRate?: string;
}) {
  return (
    <div className="thermal-receipt">
      <div className="thermal-header">
        <div className="thermal-header-title">{shop.displayName}</div>
        <div className="thermal-header-sub">{shop.address}</div>
        <div className="thermal-header-sub">{shop.phone} · PIN: {shop.vatPin}</div>
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row"><span className="thermal-label">ORDER:</span><span className="thermal-value thermal-value-mono">#{order.reference}</span></div>
        <div className="thermal-row"><span className="thermal-label">DATE:</span><span className="thermal-value">{formatDate(order.created_at)}</span></div>
        <div className="thermal-row"><span className="thermal-label">CUSTOMER:</span><span className="thermal-value">{order.customer_name || 'Walk-in'}</span></div>
        <div className="thermal-row"><span className="thermal-label">PAYMENT:</span><span className="thermal-value">{order.payment_method}</span></div>
        {mpesaRef && mpesaRef !== '—' && <div className="thermal-row"><span className="thermal-label">M-PESA REF:</span><span className="thermal-value thermal-value-mono">{mpesaRef}</span></div>}
      </div>
      <div className="thermal-divider" />
      <div className="thermal-products">
        {order.items.map((item) => (
          <div key={item.id} className="thermal-product-item">
            <span className="thermal-product-name">
              {item.name}
              <div style={{ fontSize: '7pt' }}>{item.quantity} × {formatKES(item.price)}</div>
            </span>
            <span className="thermal-product-qty">{formatKES(item.subtotal)}</span>
          </div>
        ))}
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row"><span>Subtotal</span><span className="thermal-value">{formatKES(order.subtotal)}</span></div>
        {parseFloat(order.discount) > 0 && <div className="thermal-row"><span>Discount</span><span className="thermal-value">-{formatKES(order.discount)}</span></div>}
        {parseFloat(order.shipping) > 0 && <div className="thermal-row"><span>Shipping</span><span className="thermal-value">{formatKES(order.shipping)}</span></div>}
        <div className="thermal-row"><span>VAT ({vatRate}%)</span><span className="thermal-value">{formatKES(order.tax)}</span></div>
        <div className="thermal-row" style={{ fontWeight: 700, borderTop: '1pt solid #000', paddingTop: '1mm', marginTop: '1mm' }}>
          <span>TOTAL</span><span className="thermal-value">{formatKES(order.total)}</span>
        </div>
      </div>
      <div className="thermal-divider" />
      <div className="thermal-qr">
        <QRCodeSVG value={qrValue} size={110} level="M" bgColor="#ffffff" fgColor="#000000" />
      </div>
      <div className="thermal-divider" />
      <div className="thermal-footer" style={{ textAlign: 'center' }}>
        <div>{shop.warranty}</div>
        <div>Thank you for shopping with {shop.name}!</div>
        <div>{shop.website} · {shop.email}</div>
      </div>
    </div>
  );
}

function ThermalSticker({ order, shop = SHOP }: { order: AdminOrderDetail; shop?: ShopInfo }) {
  const qrValue = JSON.stringify({
    ref: order.reference,
    items: order.items.map((i) => ({
      id: i.id,
      name: i.name,
      qty: i.quantity,
      serial: i.serial_number || null,
    })),
    total: order.total,
    token: order.verify_token || order.reference,
    verify: `https://${shop.website}/verify/${order.reference}`,
  });

  return (
    <div className="thermal-sticker">
      <div className="thermal-header">
        <div className="thermal-header-title">{shop.displayName}</div>
        <div className="thermal-header-sub">{shop.address} · {shop.phone}</div>
        <div className="thermal-header-sub">Official Warranty Sticker</div>
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row">
          <span className="thermal-label">ORDER ID:</span>
          <span className="thermal-value thermal-value-mono">#{order.reference}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">CUSTOMER:</span>
          <span className="thermal-value">{order.customer_name || '—'}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">DATE BOUGHT:</span>
          <span className="thermal-value">{formatDateShort(order.created_at)}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">TOTAL:</span>
          <span className="thermal-value thermal-value-mono">{formatKES(order.total)}</span>
        </div>
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row">
          <span className="thermal-label">PRODUCTS ({order.items.length}):</span>
          <span className="thermal-value"></span>
        </div>
        <div className="thermal-products">
          {order.items.map((item) => (
            <div key={item.id} className="thermal-product-item">
              <span className="thermal-product-name">
                {item.name}
                {item.serial_number ? ` · S/N ${item.serial_number}` : ''}
                {item.imei ? ` · IMEI ${item.imei}` : ''}
              </span>
              <span className="thermal-product-qty">×{item.quantity}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="thermal-divider" />
      <div className="thermal-qr">
        <QRCodeSVG
          value={qrValue}
          size={120}
          level="M"
          bgColor="#ffffff"
          fgColor="#000000"
        />
      </div>
      <div className="thermal-divider" />
      <div className="thermal-footer">
        <div><strong>WARRANTY:</strong> {shop.warranty}</div>
        <div><strong>SECURITY:</strong> {shop.security}</div>
        <div><strong>SUPPORT:</strong> {shop.email}</div>
      </div>
    </div>
  );
}

const ReceiptCard = React.forwardRef<HTMLDivElement, {
  order: AdminOrderDetail;
  mpesaRef: string;
  qrValue: string;
  shop?: ShopInfo;
  vatRate?: string;
}>(function ReceiptCard({ order, mpesaRef, qrValue, shop = SHOP, vatRate = '16' }, ref) {
  const discountValue = parseFloat(order.discount);
  const shippingValue = parseFloat(order.shipping);

  return (
    <div
      ref={ref}
      className="bg-white border border-slate-200 rounded overflow-hidden shadow no-print"
    >
      <div className="px-3 py-3 flex items-center justify-between gap-2 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          {shop.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shop.logo}
              alt={shop.name}
              className="w-12 h-12 rounded object-contain shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded bg-blue-950 text-white flex items-center justify-center shrink-0 font-bold text-[15px]">
              {shop.name.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900 truncate">
              {shop.name}
            </h2>
            <p className="text-[13px] text-slate-500 truncate">
              {shop.tagline}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[12px] uppercase text-slate-400 font-semibold">
            Receipt
          </p>
          <p className="text-[13px] font-mono font-semibold text-slate-900">
            #{order.reference}
          </p>
          <span
            className={`inline-flex items-center gap-2 mt-2 px-2 py-0.5 rounded text-[13px] font-medium border ${paymentStatusColor(order.payment_status)}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${paymentDotColor(order.payment_status)}`}
            />
            {order.payment_status_label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="px-3 py-3 border-b sm:border-b-0 sm:border-r border-slate-100">
          <p className="text-[12px] uppercase text-slate-400 font-semibold mb-2">
            Billed to
          </p>
          <div className="space-y-2 text-[13px]">
            <p className="font-semibold text-slate-900">
              {order.customer_name || 'Walk-in customer'}
            </p>
            {order.customer_phone && (
              <p className="text-slate-600 font-mono flex items-center gap-2">
                <Phone className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                {order.customer_phone}
              </p>
            )}
            {order.customer_email && (
              <p className="text-slate-600 flex items-center gap-2">
                <Mail className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                <span className="truncate">{order.customer_email}</span>
              </p>
            )}
            {(order.contact_phone || order.contact_email) &&
              (order.contact_phone !== order.customer_phone ||
                order.contact_email !== order.customer_email) && (
                <p className="text-slate-500 flex items-start gap-2 pt-2">
                  <MapPin className="w-2.5 h-2.5 text-slate-400 mt-0.5 shrink-0" />
                  <span className="min-w-0">
                    Delivery: {order.contact_phone || order.contact_email}
                  </span>
                </p>
              )}
          </div>
        </div>

        <div className="px-3 py-3">
          <p className="text-[12px] uppercase text-slate-400 font-semibold mb-2">
            Details
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-y-2 text-[13px] items-baseline">
            <dt className="text-slate-500 pr-2">Date</dt>
            <dd className="text-slate-900 font-medium text-right">
              {formatDate(order.created_at)}
            </dd>

            <dt className="text-slate-500 pr-2">Payment</dt>
            <dd className="text-slate-900 font-medium text-right">
              {order.payment_method}
            </dd>

            <dt className="text-slate-500 pr-2">M-Pesa</dt>
            <dd className="text-blue-950 font-mono font-semibold text-right truncate">
              {mpesaRef}
            </dd>
          </dl>
        </div>
      </div>

      <div className="border-t border-slate-100 px-3 pt-2 pb-3">
        <p className="text-[12px] uppercase tracking-[0.14em] text-slate-400 font-semibold mb-1">
          Items purchased
        </p>

        <ul className="space-y-2">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-2 p-2 rounded bg-slate-50/70 border border-slate-100"
            >
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.image}
                  alt=""
                  className="w-9 h-9 rounded object-cover border border-slate-200 bg-white shrink-0"
                />
              ) : (
                <span className="w-9 h-9 rounded bg-slate-100 border border-slate-200 shrink-0" />
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900 truncate">
                      {item.name}
                    </p>
                    {item.brand && (
                      <p className="text-[12px] text-slate-500 truncate">
                        {item.brand}
                      </p>
                    )}
                  </div>
                  <p className="text-[13px] font-semibold text-slate-900 shrink-0">
                    {formatKES(item.subtotal)}
                  </p>
                </div>

                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="text-[12px] text-slate-500">
                    ×{item.quantity} · {formatKES(item.price)} each
                  </span>
                  {item.serial_number && (
                    <span className="inline-block px-2 py-0.5 rounded bg-white border border-slate-200 text-[12px] font-mono text-slate-600">
                      S/N {item.serial_number}
                    </span>
                  )}
                  {item.imei && (
                    <span className="inline-block px-2 py-0.5 rounded bg-white border border-slate-200 text-[12px] font-mono text-slate-600">
                      IMEI {item.imei}
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-slate-100 px-3 py-3 grid grid-cols-1 md:grid-cols-[1fr_240px] gap-2 items-start">
        <div className="flex items-start gap-2">
          <div className="p-2 rounded border border-slate-200 bg-white shrink-0">
            <QRCodeSVG
              value={qrValue}
              size={88}
              level="M"
              bgColor="#ffffff"
              fgColor="#0f172a"
            />
          </div>
          <div className="text-[13px] text-slate-500 space-y-2">
            <p className="font-semibold text-slate-800 text-[13px]">
              Scan to verify
            </p>
            <p className="">
              Present at pickup, or scan with the admin QR scanner.
            </p>
            <div className="pt-2 space-y-2 text-[10px] text-slate-400">
              <p>{shop.address}</p>
              <p>VAT PIN: {shop.vatPin}</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-50/80 rounded border border-slate-100 p-2 space-y-2 text-[13px]">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-medium text-slate-800">
              {formatKES(order.subtotal)}
            </span>
          </div>

          {discountValue > 0 && (
            <div className="flex justify-between text-slate-600">
              <span className="truncate pr-2">
                Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}
              </span>
              <span className="font-medium text-red-600">
                −{formatKES(order.discount)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-slate-600">
            <span>Shipping</span>
            <span className="font-medium text-slate-800">
              {shippingValue === 0 ? 'Free' : formatKES(order.shipping)}
            </span>
          </div>

          <div className="flex justify-between text-slate-600">
            <span>VAT ({vatRate}%)</span>
            <span className="font-medium text-slate-800">
              {formatKES(order.tax)}
            </span>
          </div>

          <div className="pt-2 mt-0.5 border-t border-slate-200 flex justify-between items-baseline">
            <span className="text-[13px] uppercase text-slate-500 font-semibold">
              Total
            </span>
            <span className="text-[15px] font-bold text-slate-900">
              {formatKES(order.total)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-slate-50/70 border-t border-slate-100 px-3 py-2 text-center text-[12px] text-slate-500 space-y-2">
        <p className="font-medium text-slate-700">
          Thank you for shopping with {shop.name}!
        </p>
        <p>
          Warranty valid for 12 months on all electronics. Keep this receipt for returns and service.
        </p>
        <p className="font-mono text-[10px] text-slate-400 pt-0.5">
          {shop.website} · {shop.email}
        </p>
      </div>
    </div>
  );
});

function FloatingDropdown({
  trigger,
  children,
  width = 240,
  align = 'left',
}: {
  trigger: (props: {
    open: boolean;
    toggle: () => void;
    ref: React.MutableRefObject<HTMLButtonElement | null>;
  }) => React.ReactNode;
  children: (props: { close: () => void }) => React.ReactNode;
  width?: number;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const openMenu = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    let left = align === 'right' ? rect.right - width : rect.left;
    if (left + width > window.innerWidth - 8) {
      left = window.innerWidth - width - 8;
    }
    if (left < 8) left = 8;

    const top = rect.bottom + 4;
    const maxHeight = Math.max(140, window.innerHeight - top - 8);

    setPos({ top, left, maxHeight });
    setOpen(true);
  };

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onScroll = () => setOpen(false);
    const onResize = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      {trigger({
        open,
        toggle: () => (open ? close() : openMenu()),
        ref: triggerRef,
      })}
      {open && pos && (
        <div
          ref={panelRef}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width,
            maxHeight: pos.maxHeight,
          }}
          className="z-[120] bg-white border border-slate-200 rounded overflow-y-auto p-2"
        >
          {children({ close })}
        </div>
      )}
    </>
  );
}

function DirectOrdersListPage({
  onSwitchMode,
  initialToast,
  onClearInitialToast,
}: {
  onSwitchMode: (mode: OrdersViewMode) => void;
  initialToast: string | null;
  onClearInitialToast: () => void;
}) {
  const [orders, setOrders] = useState<AdminDirectOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | AdminDirectOrderStatus>('All');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<AdminDirectOrder | null>(null);
  const [toast, setToast] = useState<string | null>(initialToast);
  const [advancingRef, setAdvancingRef] = useState<string | null>(null);

  useEffect(() => {
    if (initialToast) {
      setToast(initialToast);
      onClearInitialToast();
    }
  }, [initialToast, onClearInitialToast]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadOrders = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.directOrders.logged.list({}, signal);
      if (!signal?.aborted) setOrders(Array.isArray(list) ? list : []);
    } catch (e) {
      if (!signal?.aborted && (e as { name?: string })?.name !== 'AbortError') {
        setError(e instanceof Error ? e.message : 'Could not load direct orders.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    void loadOrders(ac.signal);
    return () => ac.abort();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    let list = orders;
    if (statusFilter !== 'All') list = list.filter((o) => o.status === statusFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          String(o.reference || '').toLowerCase().includes(q) ||
          String(o.customerName || '').toLowerCase().includes(q) ||
          String(o.customerPhone || '').toLowerCase().includes(q),
      );
    }
    return list;
  }, [orders, statusFilter, search]);

  const handleAdvance = async (order: AdminDirectOrder, next: AdminDirectOrderStatus) => {
    setAdvancingRef(order.reference);
    try {
      const updated = await adminApi.directOrders.logged.advance(order.reference, { status: next });
      setOrders((prev) => prev.map((o) => (o.reference === order.reference ? updated : o)));
      if (selectedOrder?.reference === order.reference) setSelectedOrder(updated);
      setToast(`Order ${order.reference} moved to ${next}`);
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Failed to update order');
    } finally {
      setAdvancingRef(null);
    }
  };

  const handleExport = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Reference', 'Date', 'Customer', 'Phone', 'Total', 'Status', 'Source'].join(','),
      ...filtered.map((o) =>
        [
          esc(o.reference),
          esc(o.createdAt),
          esc(o.customerName),
          esc(o.customerPhone),
          esc(o.total),
          esc(o.status),
          esc(o.source),
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `direct-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Direct orders exported');
  };

  const badgeCls = (s: AdminDirectOrderStatus) =>
    s === 'Delivered'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : s === 'Cancelled' || s === 'Returned'
        ? 'bg-red-50 text-red-600 border-red-100'
        : s === 'Paid' || s === 'Shipped'
          ? 'bg-blue-50 text-blue-700 border-blue-100'
          : 'bg-amber-50 text-amber-700 border-amber-100';

  return (
    <>
      {toast && (
        <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-3 py-2 rounded flex items-center gap-2 text-[13px]">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-2 py-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-[15px] font-semibold text-slate-900">Orders</h1>
              <p className="text-[13px] text-slate-500 mt-0.5">
                Manual, TikTok, WhatsApp &amp; social direct orders
              </p>
            </div>
            <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => onSwitchMode('store')}
                className="px-2.5 py-1 rounded text-[13px] font-medium text-slate-600 hover:text-slate-900"
              >
                Store Orders
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('direct')}
                className="px-2.5 py-1 rounded text-[13px] font-medium bg-white text-blue-950 shadow-sm"
              >
                Direct &amp; Social
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={loading}
              className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-2 rounded text-[13px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('create')}
              className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-2 rounded text-[13px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New order</span>
            </button>
          </div>
        </div>

        <div className="max-w-[1700px] mx-auto px-2 pb-2 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-2">
          {(['All', ...DIRECT_ORDER_STATUSES] as const).map((s) => {
            const count = s === 'All' ? orders.length : orders.filter((o) => o.status === s).length;
            const active = statusFilter === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-medium whitespace-nowrap rounded transition-colors ${
                  active ? 'bg-blue-950 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{s}</span>
                <span
                  className={`px-1.5 py-0.5 text-[12px] font-semibold tabular-nums rounded ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
        <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search direct order reference, customer, phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded pl-9 pr-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded flex items-center gap-2 text-[13px]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px] min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2 px-3 font-medium">Reference</th>
                  <th className="py-2 px-3 font-medium">Customer</th>
                  <th className="py-2 px-3 font-medium">Items</th>
                  <th className="py-2 px-3 font-medium text-right">Total</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 px-3 font-medium">Source</th>
                  <th className="py-2 px-3 font-medium">Date</th>
                  <th className="py-2 px-3 w-28" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">
                      <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                      Loading direct orders…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 text-[13px]">
                      No direct orders match your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((o) => {
                    const firstItem = o.items?.[0];
                    const busy = advancingRef === o.reference;
                    return (
                      <tr
                        key={o.reference}
                        onClick={() => setSelectedOrder(o)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-2 px-3 font-mono font-medium text-slate-900">{o.reference}</td>
                        <td className="py-2 px-3">
                          <p className="font-medium text-slate-900 truncate max-w-[180px]">{o.customerName}</p>
                          <p className="text-[12px] text-slate-400 font-mono">{o.customerPhone || '—'}</p>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2 min-w-0">
                            {firstItem?.image ? (
                              <img
                                src={firstItem.image}
                                alt=""
                                loading="lazy"
                                className="w-7 h-7 object-cover border border-slate-200 rounded shrink-0 bg-slate-50"
                              />
                            ) : (
                              <span className="w-7 h-7 flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-400 rounded shrink-0">
                                <Package className="w-3.5 h-3.5" />
                              </span>
                            )}
                            <span className="text-slate-600 truncate max-w-[200px]">
                              {firstItem?.productName || '—'}
                              {(o.items?.length ?? 0) > 1 && ` +${(o.items?.length ?? 0) - 1}`}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-medium text-slate-900">
                          {formatKES(o.total)}
                        </td>
                        <td className="py-2 px-3">
                          <span className={`inline-block px-2 py-0.5 rounded border text-[12px] font-medium whitespace-nowrap ${badgeCls(o.status)}`}>
                            {o.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{directSourceLabel(o.source)}</td>
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap font-mono text-[12px]">
                          {formatDate(o.createdAt)}
                        </td>
                        <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {o.status === 'Paid' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleAdvance(o, 'Awaiting Shipment')}
                                className="bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium px-2.5 py-1 rounded disabled:opacity-50"
                              >
                                Pack
                              </button>
                            )}
                            {o.status === 'Awaiting Shipment' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleAdvance(o, 'Shipped')}
                                className="bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium px-2.5 py-1 rounded disabled:opacity-50"
                              >
                                Ship
                              </button>
                            )}
                            {o.status === 'Shipped' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleAdvance(o, 'Delivered')}
                                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[12px] font-medium px-2.5 py-1 rounded disabled:opacity-50"
                              >
                                Delivered
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-2"
          onClick={() => setSelectedOrder(null)}
          role="presentation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="bg-white border border-slate-200 w-full max-w-2xl rounded max-h-[92vh] flex flex-col"
          >
            <div className="px-3 py-2 border-b border-slate-200 flex items-start justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold text-slate-900 truncate">
                  Order {selectedOrder.reference}
                </h3>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  {selectedOrder.customerName} {selectedOrder.customerPhone ? `· ${selectedOrder.customerPhone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
                className="h-7 w-7 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <p className="text-[12px] text-slate-500">Total</p>
                  <p className="text-[13px] font-semibold text-slate-900 mt-0.5">{formatKES(selectedOrder.total)}</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <p className="text-[12px] text-slate-500">Status</p>
                  <p className="text-[13px] font-semibold text-slate-900 mt-0.5">{selectedOrder.status}</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <p className="text-[12px] text-slate-500">Source</p>
                  <p className="text-[13px] font-semibold text-slate-900 mt-0.5">{directSourceLabel(selectedOrder.source)}</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <p className="text-[12px] text-slate-500">Created</p>
                  <p className="text-[13px] font-semibold text-slate-900 mt-0.5">{formatDate(selectedOrder.createdAt)}</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-200 text-[13px] font-semibold text-slate-900">
                  Items
                </div>
                <div className="p-2 space-y-1">
                  {(selectedOrder.items || []).map((it, i) => (
                    <div key={i} className="flex items-center gap-2 p-1.5 border-b border-slate-100 last:border-0">
                      {it.image ? (
                        <img
                          src={it.image}
                          alt=""
                          loading="lazy"
                          className="w-8 h-8 object-cover border border-slate-200 rounded shrink-0 bg-slate-50"
                        />
                      ) : (
                        <span className="w-8 h-8 flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-400 rounded shrink-0">
                          <Package className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-slate-900 truncate">{it.productName}</p>
                        <p className="text-[12px] text-slate-500 font-mono truncate">{it.sku || '—'}</p>
                      </div>
                      <p className="text-[13px] text-slate-500 tabular-nums">×{it.quantity}</p>
                      <p className="text-[13px] font-medium text-slate-900 tabular-nums">{formatKES(it.price)}</p>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.notes && (
                <div className="bg-slate-50 border border-slate-200 rounded p-2 text-[13px] text-slate-700">
                  <span className="font-medium text-slate-900">Notes: </span>
                  {selectedOrder.notes}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-1.5 rounded text-[13px]"
                >
                  Close
                </button>
                {(selectedOrder.status === 'New' || selectedOrder.status === 'Awaiting Payment') && (
                  <button
                    type="button"
                    disabled={advancingRef === selectedOrder.reference}
                    onClick={() => void handleAdvance(selectedOrder, 'Paid')}
                    className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-1.5 rounded text-[13px] disabled:opacity-50"
                  >
                    Mark paid
                  </button>
                )}
                {selectedOrder.status === 'Paid' && (
                  <button
                    type="button"
                    disabled={advancingRef === selectedOrder.reference}
                    onClick={() => void handleAdvance(selectedOrder, 'Awaiting Shipment')}
                    className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-1.5 rounded text-[13px] disabled:opacity-50"
                  >
                    Mark packed
                  </button>
                )}
                {selectedOrder.status === 'Awaiting Shipment' && (
                  <button
                    type="button"
                    disabled={advancingRef === selectedOrder.reference}
                    onClick={() => void handleAdvance(selectedOrder, 'Shipped')}
                    className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-1.5 rounded text-[13px] disabled:opacity-50"
                  >
                    Ship
                  </button>
                )}
                {selectedOrder.status === 'Shipped' && (
                  <button
                    type="button"
                    disabled={advancingRef === selectedOrder.reference}
                    onClick={() => void handleAdvance(selectedOrder, 'Delivered')}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium px-3 py-1.5 rounded text-[13px] disabled:opacity-50"
                  >
                    Mark delivered
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CreateDirectOrderPage({
  onCancel,
  onSuccess,
}: {
  onCancel: () => void;
  onSuccess: (order: AdminDirectOrder) => void;
}) {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [source, setSource] = useState<AdminDirectOrderSource>('tiktok_dm');
  const [paymentMethod, setPaymentMethod] = useState('mpesa');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<
    Array<{
      productId: string;
      productName: string;
      sku: string;
      image: string;
      quantity: number;
      price: number;
    }>
  >([]);
  const [productId, setProductId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setLoadingProducts(true);
    adminApi.products
      .list(ac.signal)
      .then((list) => {
        if (!ac.signal.aborted) setProducts(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!ac.signal.aborted) setProducts([]);
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoadingProducts(false);
      });
    return () => ac.abort();
  }, []);

  const addItem = () => {
    const p = products.find((x) => String(x.id) === productId);
    if (!p) return;
    if ((p.stock_quantity ?? 0) <= 0) {
      setErrorMsg(`${p.name} is out of stock`);
      return;
    }
    setErrorMsg(null);
    setItems((prev) => [
      ...prev,
      {
        productId: String(p.id),
        productName: p.name,
        sku: p.slug || '',
        image: p.images?.[0]?.url || '',
        quantity: 1,
        price: Number(p.price) || 0,
      },
    ]);
    setProductId('');
  };

  const updateQuantity = (idx: number, q: string) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantity: Math.max(1, Number(q) || 1) } : it)),
    );
  };

  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const total = items.reduce((a, it) => a + it.price * it.quantity, 0);

  const handleSubmit = async () => {
    if (!customerName.trim() || !customerPhone.trim() || items.length === 0) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const order = await adminApi.directOrders.logged.create({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        source,
        status: 'New',
        paymentMethod,
        notes: notes.trim(),
        items: items.map((it) => ({
          productId: Number(it.productId) || undefined,
          productName: it.productName,
          sku: it.sku,
          image: it.image,
          qty: it.quantity,
          price: String(it.price),
        })),
      });
      onSuccess(order);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldCls =
    'w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900';

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-2 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1.5 rounded text-[13px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold text-slate-900 truncate">New order</h1>
              <p className="text-[13px] text-slate-500 mt-0.5 truncate">
                Create a manual or social direct order
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-2 py-3">
        <div className="bg-white border border-slate-200 rounded overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200">
            <p className="text-[13px] font-semibold text-slate-900 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-slate-500" />
              Order details
            </p>
          </div>
          <div className="p-3 space-y-3">
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded flex items-center gap-2 text-[13px]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[13px] font-medium text-slate-700">
                  Customer name <span className="text-red-500">*</span>
                </label>
                <input
                  className={fieldCls}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Jane Wanjiku"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[13px] font-medium text-slate-700">
                  Phone <span className="text-red-500">*</span>
                </label>
                <input
                  className={fieldCls}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 0712345678"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[13px] font-medium text-slate-700">Email</label>
                <input
                  className={fieldCls}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="customer@example.com"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[13px] font-medium text-slate-700">Source</label>
                <select
                  className={fieldCls}
                  value={source}
                  onChange={(e) => setSource(e.target.value as AdminDirectOrderSource)}
                >
                  <option value="tiktok_dm">TikTok DM</option>
                  <option value="tiktok_comment">TikTok Comment</option>
                  <option value="live">TikTok LIVE</option>
                  <option value="video_dm">Video DM</option>
                  <option value="bio_link">Bio Link</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="phone">Phone</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[13px] font-medium text-slate-700">Payment method</label>
                <select
                  className={fieldCls}
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="mpesa">M-Pesa</option>
                  <option value="cod">Cash on delivery</option>
                  <option value="bank">Bank transfer</option>
                  <option value="card">Card</option>
                </select>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3">
              <p className="text-[12px] font-semibold text-slate-500 uppercase mb-1.5">Items</p>
              <div className="flex gap-2">
                <select
                  className={fieldCls}
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  disabled={loadingProducts}
                >
                  <option value="">{loadingProducts ? 'Loading products…' : 'Select a product…'}</option>
                  {products.map((prod) => (
                    <option
                      key={String(prod.id)}
                      value={String(prod.id)}
                      disabled={(prod.stock_quantity ?? 0) <= 0}
                    >
                      {prod.name} — {formatKES(prod.price)} {(prod.stock_quantity ?? 0) <= 0 ? '(Out)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addItem}
                  disabled={!productId}
                  className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-1.5 rounded text-[13px] disabled:opacity-50 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              <div className="space-y-1.5 mt-2">
                {items.map((it, i) => (
                  <div key={i} className="flex items-center gap-2 border border-slate-200 rounded p-2">
                    {it.image ? (
                      <img
                        src={it.image}
                        alt=""
                        loading="lazy"
                        className="w-8 h-8 object-cover border border-slate-200 rounded shrink-0 bg-slate-50"
                      />
                    ) : (
                      <span className="w-8 h-8 flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-400 rounded shrink-0">
                        <Package className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 truncate">{it.productName}</p>
                      <p className="text-[12px] text-slate-500 tabular-nums">{formatKES(it.price)}</p>
                    </div>
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) => updateQuantity(i, e.target.value)}
                      className="w-16 text-right bg-white border border-slate-200 rounded px-2 py-1 text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(i)}
                      className="h-7 w-7 rounded text-slate-500 hover:text-red-600 hover:bg-slate-100 flex items-center justify-center"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[13px] font-medium text-slate-700">Notes</label>
              <textarea
                className={`${fieldCls} min-h-[70px]`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery instructions or order notes…"
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <p className="text-[13px] text-slate-500">
                Total: <span className="font-semibold text-slate-900">{formatKES(total)}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-1.5 rounded text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={!customerName.trim() || !customerPhone.trim() || items.length === 0 || submitting}
                  className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-1.5 rounded text-[13px] disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Create order
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
