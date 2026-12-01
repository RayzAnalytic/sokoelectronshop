'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Check,
  X,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  DollarSign,
  Copy,
  CheckSquare,
  Square,
  Link2,
  Phone,
  User,
  Plus,
  Receipt,
  Store,
} from 'lucide-react';
import {
  FiSearch,
  FiCalendar,
  FiChevronDown,
  FiRefreshCw,
  FiLoader,
  FiAlertCircle,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiRotateCcw,
  FiDollarSign,
  FiCreditCard,
  FiEye,
  FiX,
  FiPrinter,
  FiShare2,
  FiArrowRight,
  FiPackage,
  FiActivity,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiTrendingUp,
  FiTrendingDown,
  FiMaximize2,
  FiCornerDownLeft,
  FiTag,
  FiList,
  FiRepeat,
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
} from 'recharts';
import { QRCodeSVG } from 'qrcode.react';
import { adminApi } from '@/lib/admin-api';
import type {
  AdminTransaction,
  AdminTransactionSummary,
  AdminTransactionFilters,
  AdminTransactionMethod,
  AdminTransactionStatus,
} from '@/lib/admin-types';

type ActiveTab = 'ledger' | 'pos';

/* -------------------------------------------------------------------------- */
/*  Shared & Ledger Constants / Helpers                                       */
/* -------------------------------------------------------------------------- */

const STATUS_OPTIONS: AdminTransactionStatus[] = [
  'Success',
  'Pending',
  'Failed',
  'Reversed',
];

const METHOD_OPTIONS: { value: AdminTransactionMethod; label: string }[] = [
  { value: 'MPESA', label: 'M-Pesa' },
  { value: 'COD', label: 'Cash on Delivery' },
];

const DATE_RANGES = ['Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days'] as const;

const fmtMoney = (v: string | number): string =>
  `KES ${Number(v || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;

const fmtNumber = (v: string | number): string =>
  Number(v || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 });

/* -------------------------------------------------------------------------- */
/*  POS Constants / Types / Helpers                                           */
/* -------------------------------------------------------------------------- */

const SHOP = {
  name: 'RazeStore',
  displayName: 'RAZESTORE KENYA',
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

type PosPaymentStatus = 'completed' | 'pending' | 'failed' | 'refunded' | 'partial_refund';
type PosSaleStatus =
  | 'completed'
  | 'pending'
  | 'failed'
  | 'cancelled'
  | 'partially_refunded'
  | 'fully_refunded'
  | 'return_pending'
  | 'return_approved';
type PosPaymentMethod = 'cash' | 'mpesa_stk' | 'mpesa_manual' | 'mpesa';
type RefundStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'processed';
type PrintMode = 'receipt' | 'sticker' | null;

type PosTxItem = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
  returnedQuantity: number;
  image: string | null;
};

type PosTxReturn = {
  id: string;
  createdAt: string;
  items: Array<{
    itemId: string;
    name: string;
    quantity: number;
    condition: string;
    restocked: boolean;
  }>;
  reason: string;
  refundAmount: number;
  refundMethod: string;
  refundReference: string | null;
  status: RefundStatus;
  authorizedBy: string | null;
  processedBy: string | null;
};

type PosTxAudit = {
  id: string;
  at: string;
  actor: string;
  action: string;
  note: string | null;
};

type PosTransaction = {
  id: string;
  receiptNumber: string;
  createdAt: string;
  cashierName: string;
  cashierId: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  itemsCount: number;
  items: PosTxItem[];
  subtotal: number;
  itemDiscounts: number;
  wholeDiscount: number;
  total: number;
  paymentMethod: PosPaymentMethod;
  paymentReference: string | null;
  paymentStatus: PosPaymentStatus;
  saleStatus: PosSaleStatus;
  refundedAmount: number;
  refundStatus: RefundStatus;
  refunds: PosTxReturn[];
  audit: PosTxAudit[];
  mpesaVerified: boolean | null;
  notes: string | null;
};

type PosTxStats = {
  completedCount: number;
  totalRevenue: number;
  pendingAmount: number;
  pendingCount: number;
  failedCount: number;
  refundedCount: number;
  refundedAmount: number;
  cashRevenue: number;
  mpesaRevenue: number;
};

type DailyPoint = {
  date: string;
  revenue: number;
  transactions: number;
  refunds: number;
};

type CashierOption = { id: string; name: string };

type TransactionsListResponse = {
  items: PosTransaction[];
  total: number;
  page: number;
  pageSize: number;
  stats: PosTxStats;
  series: DailyPoint[];
  cashiers: CashierOption[];
};

const PAYMENT_STATUS_STYLES: Record<PosPaymentStatus, string> = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  pending: 'bg-amber-50 text-amber-700 border-amber-100',
  failed: 'bg-rose-50 text-rose-700 border-rose-100',
  refunded: 'bg-slate-50 text-slate-600 border-slate-200',
  partial_refund: 'bg-slate-50 text-slate-700 border-slate-200',
};

const SALE_STATUS_STYLES: Record<PosSaleStatus, string> = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  pending: 'bg-amber-50 text-amber-700 border-amber-100',
  failed: 'bg-rose-50 text-rose-700 border-rose-100',
  cancelled: 'bg-slate-50 text-slate-600 border-slate-200',
  partially_refunded: 'bg-slate-50 text-slate-700 border-slate-200',
  fully_refunded: 'bg-slate-100 text-slate-700 border-slate-200',
  return_pending: 'bg-amber-50 text-amber-700 border-amber-100',
  return_approved: 'bg-indigo-50 text-indigo-700 border-indigo-100',
};

const SALE_STATUS_LABELS: Record<PosSaleStatus, string> = {
  completed: 'Completed',
  pending: 'Pending',
  failed: 'Failed',
  cancelled: 'Cancelled',
  partially_refunded: 'Partially refunded',
  fully_refunded: 'Fully refunded',
  return_pending: 'Return pending',
  return_approved: 'Return approved',
};

const PAYMENT_STATUS_LABELS: Record<PosPaymentStatus, string> = {
  completed: 'Completed',
  pending: 'Pending',
  failed: 'Failed',
  refunded: 'Refunded',
  partial_refund: 'Partial refund',
};

const PAYMENT_METHOD_LABELS: Record<PosPaymentMethod, string> = {
  cash: 'Cash',
  mpesa: 'M-Pesa',
  mpesa_stk: 'M-Pesa STK',
  mpesa_manual: 'M-Pesa Ref',
};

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

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function fmtRelative(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return fmtDate(iso);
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

function toWaNumber(raw?: string | null): string {
  if (!raw) return '';
  return raw.replace(/[^\d]/g, '').replace(/^0/, '254');
}

function makeReceiptUrl(receiptNumber: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/admin/transactions?tab=pos&receipt=${encodeURIComponent(receiptNumber)}`;
}

function refundableUnitPrice(it: PosTxItem): number {
  if (it.quantity <= 0) return Math.max(0, it.unitPrice);
  const perUnit = (it.subtotal - it.discount) / it.quantity;
  return Math.max(0, perUnit);
}

function canReturnTx(tx: PosTransaction): boolean {
  if (tx.saleStatus !== 'completed' && tx.saleStatus !== 'partially_refunded') return false;
  return tx.items.some((it) => it.quantity - (it.returnedQuantity || 0) > 0);
}

type UiRange = 'today' | '7d' | '30d' | '90d' | 'custom';

type PosFilterState = {
  search: string;
  paymentMethod: 'all' | PosPaymentMethod;
  paymentStatus: 'all' | PosPaymentStatus;
  saleStatus: 'all' | PosSaleStatus;
  cashierId: 'all' | string;
  refundStatus: 'all' | RefundStatus;
  from: string;
  to: string;
  range: UiRange;
  page: number;
  pageSize: number;
  sort: 'recent' | 'oldest' | 'highest' | 'lowest';
};

const DEFAULT_POS_FILTERS: PosFilterState = {
  search: '',
  paymentMethod: 'all',
  paymentStatus: 'all',
  saleStatus: 'all',
  cashierId: 'all',
  refundStatus: 'all',
  range: '7d',
  from: daysAgoISO(7),
  to: toISODate(new Date()),
  page: 1,
  pageSize: 20,
  sort: 'recent',
};

/* -------------------------------------------------------------------------- */
/*  Thermal Print Components                                                  */
/* -------------------------------------------------------------------------- */

function PrintStyles({ mode }: { mode: PrintMode }) {
  const pageSize =
    !mode
      ? 'A4'
      : mode === 'receipt'
        ? `${THERMAL_LABEL_WIDTH_MM}mm auto`
        : `${THERMAL_LABEL_WIDTH_MM}mm ${THERMAL_LABEL_HEIGHT_MM}mm`;

  return (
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
                .no-print {
                    display: none !important;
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
                .thermal-total-row {
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                    padding: 1mm 0;
                    font-size: 10pt;
                    font-weight: 700;
                    border-top: 1pt solid #000000;
                    margin-top: 1mm;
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
                    flex-direction: column;
                    align-items: center;
                    padding: 1.5mm 0;
                }
                .thermal-footer {
                    font-size: 7.5pt;
                    line-height: 1.5;
                    margin-top: 0.5mm;
                }
                @page {
                    size: ${pageSize};
                    margin: 0;
                }
            }
        `}</style>
  );
}

function TxThermalSticker({ tx, qrValue }: { tx: PosTransaction; qrValue: string }) {
  return (
    <div className="thermal-sticker">
      <div className="thermal-header">
        <div className="thermal-header-title">{SHOP.displayName}</div>
        <div className="thermal-header-sub">Official Warranty Sticker</div>
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row">
          <span className="thermal-label">RECEIPT:</span>
          <span className="thermal-value thermal-value-mono">#{tx.receiptNumber}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">CUSTOMER:</span>
          <span className="thermal-value">{tx.customerName || 'Walk-in'}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">DATE BOUGHT:</span>
          <span className="thermal-value">{fmtDate(tx.createdAt)}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">TOTAL:</span>
          <span className="thermal-value thermal-value-mono">{money(tx.total)}</span>
        </div>
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row">
          <span className="thermal-label">PRODUCTS ({tx.itemsCount}):</span>
          <span className="thermal-value" />
        </div>
        <div className="thermal-products">
          {tx.items.map((item) => (
            <div key={item.id} className="thermal-product-item">
              <span className="thermal-product-name">
                {item.name}
                {item.sku ? ` · ${item.sku}` : ''}
              </span>
              <span className="thermal-product-qty">×{item.quantity}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="thermal-divider" />
      <div className="thermal-qr">
        <QRCodeSVG value={qrValue} size={120} level="M" bgColor="#ffffff" fgColor="#000000" />
      </div>
      <div className="thermal-divider" />
      <div className="thermal-footer">
        <div><strong>WARRANTY:</strong> {SHOP.warranty}</div>
        <div><strong>SECURITY:</strong> {SHOP.security}</div>
        <div><strong>SUPPORT:</strong> {SHOP.email}</div>
      </div>
    </div>
  );
}

function TxThermalReceipt({ tx, qrValue }: { tx: PosTransaction; qrValue: string }) {
  return (
    <div className="thermal-receipt">
      <div className="thermal-header">
        <div className="thermal-header-title">{SHOP.displayName}</div>
        <div className="thermal-header-sub">{SHOP.address}</div>
        <div className="thermal-header-sub">
          {SHOP.phone} · PIN: {SHOP.vatPin}
        </div>
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row">
          <span className="thermal-label">RECEIPT:</span>
          <span className="thermal-value thermal-value-mono">#{tx.receiptNumber}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">DATE:</span>
          <span className="thermal-value">{fmtDateTime(tx.createdAt)}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">CASHIER:</span>
          <span className="thermal-value">{tx.cashierName}</span>
        </div>
        {tx.customerName && (
          <div className="thermal-row">
            <span className="thermal-label">CUSTOMER:</span>
            <span className="thermal-value">
              {tx.customerName}
              {tx.customerPhone ? ` · ${tx.customerPhone}` : ''}
            </span>
          </div>
        )}
      </div>
      <div className="thermal-divider" />
      <div className="thermal-products">
        {tx.items.map((item) => (
          <div key={item.id} className="thermal-product-item">
            <span className="thermal-product-name">
              {item.name}
              <div style={{ fontSize: '7pt' }}>
                {item.quantity} × {money(item.unitPrice)}
                {item.sku ? ` · ${item.sku}` : ''}
              </div>
            </span>
            <span className="thermal-product-qty">{money(item.subtotal)}</span>
          </div>
        ))}
      </div>
      <div className="thermal-divider" />
      <div>
        <div className="thermal-row">
          <span>Subtotal</span>
          <span className="thermal-value">{money(tx.subtotal)}</span>
        </div>
        {tx.itemDiscounts > 0 && (
          <div className="thermal-row">
            <span>Item discounts</span>
            <span className="thermal-value">-{money(tx.itemDiscounts)}</span>
          </div>
        )}
        {tx.wholeDiscount > 0 && (
          <div className="thermal-row">
            <span>Discount</span>
            <span className="thermal-value">-{money(tx.wholeDiscount)}</span>
          </div>
        )}
        <div className="thermal-total-row">
          <span>TOTAL</span>
          <span>{money(tx.total)}</span>
        </div>
        <div className="thermal-row">
          <span className="thermal-label">PAYMENT:</span>
          <span className="thermal-value">
            {PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
          </span>
        </div>
        {tx.paymentReference && (
          <div className="thermal-row">
            <span className="thermal-label">REF:</span>
            <span className="thermal-value thermal-value-mono">{tx.paymentReference}</span>
          </div>
        )}
      </div>
      <div className="thermal-divider" />
      <div className="thermal-qr">
        <QRCodeSVG value={qrValue} size={110} level="M" bgColor="#ffffff" fgColor="#000000" />
        <div className="thermal-header-sub" style={{ marginTop: '1mm' }}>
          Scan to verify transaction
        </div>
      </div>
      <div className="thermal-divider" />
      <div className="thermal-footer" style={{ textAlign: 'center' }}>
        <div>{SHOP.warranty}</div>
        <div>Thank you for shopping with {SHOP.name}!</div>
        <div>{SHOP.website} · {SHOP.email}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Small UI Helpers                                                          */
/* -------------------------------------------------------------------------- */

function StatusPill({ kind, status }: { kind: 'sale' | 'payment'; status: PosSaleStatus | PosPaymentStatus }) {
  const cls =
    kind === 'sale'
      ? SALE_STATUS_STYLES[status as PosSaleStatus]
      : PAYMENT_STATUS_STYLES[status as PosPaymentStatus];
  const label =
    kind === 'sale'
      ? SALE_STATUS_LABELS[status as PosSaleStatus]
      : PAYMENT_STATUS_LABELS[status as PosPaymentStatus];
  const Icon =
    kind === 'sale'
      ? status === 'completed' || status === 'return_approved'
        ? FiCheckCircle
        : status === 'pending' || status === 'return_pending'
          ? FiClock
          : status === 'failed' || status === 'cancelled'
            ? FiXCircle
            : FiRotateCcw
      : status === 'completed'
        ? FiCheckCircle
        : status === 'pending'
          ? FiClock
          : status === 'failed'
            ? FiXCircle
            : FiRotateCcw;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border whitespace-nowrap ${cls}`}>
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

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
  const Icon = kind === 'error' ? FiAlertCircle : kind === 'success' ? FiCheckCircle : FiAlertCircle;
  return (
    <div className={`${palette} border rounded p-2 text-[13px] flex items-center gap-2`}>
      <Icon className="w-4 h-4 shrink-0" />
      <span className="flex-1 min-w-0">{message}</span>
    </div>
  );
}

function RevenueChart({ series, loading }: { series: DailyPoint[]; loading: boolean }) {
  if (loading) {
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
        <FiActivity className="w-5 h-5 text-slate-300 mb-1" />
        No transactions in this period.
      </div>
    );
  }
  const data = series.map((p) => ({ ...p, shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date }));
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
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -14, bottom: 0 }} barGap={2} barCategoryGap="15%">
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="shortDate" stroke="#94a3b8" fontSize={11} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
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
  );
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | null;
  options: string[];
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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1 border rounded px-2.5 py-1.5 text-[13px] font-medium transition whitespace-nowrap ${isActive
            ? 'bg-blue-50 border-blue-950 text-blue-950'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
      >
        {value ?? label}
        <ChevronDown className={`w-3 h-3 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full mt-1 left-0 w-52 rounded border border-slate-200 bg-white shadow-lg z-50 p-1">
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            className={`w-full text-left px-2 py-1.5 rounded text-[13px] ${!isActive ? 'bg-blue-50 text-blue-950 font-medium' : 'text-slate-700 hover:bg-slate-50'
              }`}
          >
            All {label.toLowerCase()}
          </button>
          <div className="border-t border-slate-100 my-1" />
          {options.map((opt) => {
            const selected = value === opt;
            return (
              <button
                type="button"
                key={opt}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-2 py-1.5 rounded text-[13px] flex items-center justify-between ${selected ? 'bg-blue-50 text-blue-950 font-medium' : 'text-slate-700 hover:bg-slate-50'
                  }`}
              >
                <span className="truncate">{opt}</span>
                {selected && <Check className="w-3 h-3" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  mono,
  icon,
}: {
  label: string;
  value: string;
  mono?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded p-2">
      <p className="text-[13px] font-medium text-slate-500 flex items-center gap-1">
        {icon}
        {label}
      </p>
      <p className={`text-[13px] font-semibold text-slate-900 mt-0.5 truncate ${mono ? 'font-mono' : ''}`}>
        {value}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Unified Transactions Page                                                 */
/* -------------------------------------------------------------------------- */

function UnifiedTransactionsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const receiptParam = searchParams.get('receipt');

  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    receiptParam || tabParam === 'pos' ? 'pos' : 'ledger',
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (receiptParam || tabParam === 'pos') {
      setActiveTab('pos');
    } else if (tabParam === 'ledger') {
      setActiveTab('ledger');
    }
  }, [receiptParam, tabParam]);

  const switchTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      if (tab === 'ledger') {
        url.searchParams.delete('receipt');
      }
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  /* ---------------------------------------------------------------------- */
  /*  State: Payment Ledger (adminApi.transactions.*)                       */
  /* ---------------------------------------------------------------------- */
  const [ledgerTransactions, setLedgerTransactions] = useState<AdminTransaction[]>([]);
  const [summary, setSummary] = useState<AdminTransactionSummary | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<AdminTransactionStatus | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<AdminTransactionMethod | null>(null);
  const [dateRange, setDateRange] = useState<(typeof DATE_RANGES)[number]>('Today');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [activeTx, setActiveTx] = useState<AdminTransaction | null>(null);
  const [reconcileTx, setReconcileTx] = useState<AdminTransaction | null>(null);
  const [reconcileStatus, setReconcileStatus] = useState<'Matched' | 'Unmatched'>('Matched');
  const [reconcileOrder, setReconcileOrder] = useState('');
  const [reconcileNote, setReconcileNote] = useState('');
  const [ledgerBusy, setLedgerBusy] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const ledgerFilters: AdminTransactionFilters = useMemo(() => {
    const f: AdminTransactionFilters = {};
    if (debouncedSearch) f.q = debouncedSearch;
    if (selectedStatus) f.status = selectedStatus;
    if (selectedMethod) f.method = selectedMethod;
    if (dateRange) f.dateRange = dateRange;
    if (minAmount) f.minAmount = minAmount;
    if (maxAmount) f.maxAmount = maxAmount;
    return f;
  }, [debouncedSearch, selectedStatus, selectedMethod, dateRange, minAmount, maxAmount]);

  const fetchLedger = useCallback(
    async (signal?: AbortSignal) => {
      setLedgerLoading(true);
      setLedgerError(null);
      try {
        const [list, sum] = await Promise.all([
          adminApi.transactions.list(ledgerFilters, signal),
          adminApi.transactions.summary(ledgerFilters, signal),
        ]);
        if (signal?.aborted) return;
        setLedgerTransactions(list);
        setSummary(sum);
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
        const message = err instanceof Error ? err.message : 'Failed to load transactions.';
        setLedgerError(message);
      } finally {
        if (!signal?.aborted) setLedgerLoading(false);
      }
    },
    [ledgerFilters],
  );

  useEffect(() => {
    if (activeTab !== 'ledger') return;
    const controller = new AbortController();
    void fetchLedger(controller.signal);
    return () => controller.abort();
  }, [activeTab, fetchLedger]);

  const totalSuccessful = summary?.totalSuccessful ?? '0';
  const totalPending = summary?.totalPending ?? '0';
  const totalFailed = summary?.totalFailed ?? '0';
  const totalFees = summary?.totalFees ?? '0';
  const netAmount = summary?.netAmount ?? '0';

  const allSelected =
    ledgerTransactions.length > 0 && selectedIds.length === ledgerTransactions.length;
  const toggleSelectAll = () =>
    setSelectedIds(allSelected ? [] : ledgerTransactions.map((t) => t.id));
  const toggleRow = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );

  const handleRetry = async (tx: AdminTransaction) => {
    if (ledgerBusy) return;
    setLedgerBusy(true);
    try {
      const fresh = await adminApi.transactions.retry(tx.id);
      showToast(`Retry initiated · new attempt ${fresh.checkoutRequestId || fresh.id}`);
      await fetchLedger();
      setActiveTx(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setLedgerBusy(false);
    }
  };

  const saveReconciliation = async () => {
    if (!reconcileTx || ledgerBusy) return;
    setLedgerBusy(true);
    try {
      await adminApi.transactions.reconcile(reconcileTx.id, {
        status: reconcileStatus,
        orderNumber: reconcileOrder || undefined,
        note: reconcileNote || undefined,
      });
      showToast(`Transaction ${reconcileTx.ref || reconcileTx.id} reconciled`);
      setReconcileTx(null);
      setReconcileNote('');
      setReconcileOrder('');
      await fetchLedger();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reconcile failed.');
    } finally {
      setLedgerBusy(false);
    }
  };

  const handleExportFiltered = async () => {
    try {
      await adminApi.transactions.exportFiltered(ledgerFilters);
      showToast(`Exported ${ledgerTransactions.length} transactions`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleExportSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      await adminApi.transactions.exportBulk({ ids: selectedIds });
      showToast(`Exported ${selectedIds.length} transactions`);
      setSelectedIds([]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const activeFilterCount =
    (selectedStatus ? 1 : 0) +
    (selectedMethod ? 1 : 0) +
    (minAmount || maxAmount ? 1 : 0);

  const clearLedgerFilters = () => {
    setSearchQuery('');
    setSelectedStatus(null);
    setSelectedMethod(null);
    setMinAmount('');
    setMaxAmount('');
  };

  const statusBadge = (s: AdminTransactionStatus) =>
    s === 'Success'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : s === 'Failed'
        ? 'bg-red-50 text-red-600 border-red-100'
        : s === 'Reversed'
          ? 'bg-purple-50 text-purple-700 border-purple-100'
          : 'bg-amber-50 text-amber-700 border-amber-100';

  /* ---------------------------------------------------------------------- */
  /*  State: POS Sales & Receipts (adminApi.pos.transactions.*)             */
  /* ---------------------------------------------------------------------- */
  const [posFilters, setPosFilters] = useState<PosFilterState>(DEFAULT_POS_FILTERS);
  const [posSearchInput, setPosSearchInput] = useState('');
  const [posData, setPosData] = useState<TransactionsListResponse | null>(null);
  const [posLoading, setPosLoading] = useState(true);
  const [posError, setPosError] = useState<string | null>(null);
  const [showPosFilters, setShowPosFilters] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(posFilters.from);
  const [customTo, setCustomTo] = useState(posFilters.to);

  const [qrInput, setQrInput] = useState('');
  const [qrBusy, setQrBusy] = useState(false);

  const [selectedPosTx, setSelectedPosTx] = useState<PosTransaction | null>(null);
  const [posDetailOpen, setPosDetailOpen] = useState(false);
  const [posDetailLoading, setPosDetailLoading] = useState(false);
  const [posDetailError, setPosDetailError] = useState<string | null>(null);

  const [printTx, setPrintTx] = useState<PosTransaction | null>(null);
  const [printMode, setPrintMode] = useState<PrintMode>(null);
  const [printBusy, setPrintBusy] = useState(false);

  const [returnOpen, setReturnOpen] = useState(false);
  const [returnTx, setReturnTx] = useState<PosTransaction | null>(null);
  const [returnItems, setReturnItems] = useState<
    Record<string, { qty: number; condition: string; restock: boolean }>
  >({});
  const [returnReason, setReturnReason] = useState('');
  const [returnRefundMethod, setReturnRefundMethod] = useState<'cash' | 'mpesa'>('cash');
  const [returnRefundReference, setReturnRefundReference] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  const loadPos = useCallback(
    async (signal?: AbortSignal) => {
      setPosLoading(true);
      setPosError(null);
      try {
        const query: Record<string, unknown> = {
          search: posFilters.search || undefined,
          from: posFilters.from,
          to: posFilters.to,
          paymentMethod: posFilters.paymentMethod === 'all' ? undefined : posFilters.paymentMethod,
          paymentStatus: posFilters.paymentStatus === 'all' ? undefined : posFilters.paymentStatus,
          saleStatus: posFilters.saleStatus === 'all' ? undefined : posFilters.saleStatus,
          cashierId: posFilters.cashierId === 'all' ? undefined : posFilters.cashierId,
          refundStatus: posFilters.refundStatus === 'all' ? undefined : posFilters.refundStatus,
          page: posFilters.page,
          pageSize: posFilters.pageSize,
          sort: posFilters.sort,
          channel: 'walk_in',
        };
        const res = (await adminApi.pos.transactions.list(
          query,
          signal,
        )) as TransactionsListResponse;
        if (signal?.aborted) return;
        setPosData(res);
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
        setPosError('Could not load POS transactions.');
        setPosData(null);
      } finally {
        if (!signal?.aborted) setPosLoading(false);
      }
    },
    [posFilters],
  );

  useEffect(() => {
    if (activeTab !== 'pos') return;
    const c = new AbortController();
    void loadPos(c.signal);
    return () => c.abort();
  }, [activeTab, loadPos]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setPosFilters((f) => ({ ...f, search: posSearchInput.trim(), page: 1 }));
    }, 300);
    return () => window.clearTimeout(t);
  }, [posSearchInput]);

  const handleRangePick = (r: UiRange) => {
    setRangeOpen(false);
    if (r === 'custom') {
      setPosFilters((f) => ({ ...f, range: 'custom', page: 1 }));
      return;
    }
    const from =
      r === 'today'
        ? toISODate(new Date())
        : r === '7d'
          ? daysAgoISO(7)
          : r === '30d'
            ? daysAgoISO(30)
            : daysAgoISO(90);
    const to = toISODate(new Date());
    setPosFilters((f) => ({ ...f, from, to, range: r, page: 1 }));
    setCustomFrom(from);
    setCustomTo(to);
  };

  const applyCustomRange = () => {
    if (!customFrom || !customTo) {
      showToast('Select both start and end dates.');
      return;
    }
    setPosFilters((f) => ({ ...f, range: 'custom', from: customFrom, to: customTo, page: 1 }));
    setRangeOpen(false);
  };

  const rangeLabel = (() => {
    if (posFilters.range === 'custom') return `${posFilters.from} → ${posFilters.to}`;
    switch (posFilters.range) {
      case 'today':
        return 'Today';
      case '7d':
        return 'Last 7 days';
      case '30d':
        return 'Last 30 days';
      case '90d':
        return 'Last 90 days';
      default:
        return 'Last 7 days';
    }
  })();

  const openPosDetail = useCallback(async (txIdOrReceipt: string) => {
    setPosDetailOpen(true);
    setPosDetailLoading(true);
    setPosDetailError(null);
    setSelectedPosTx(null);
    try {
      const res = (await adminApi.pos.transactions.get(txIdOrReceipt)) as PosTransaction;
      setSelectedPosTx(res);
    } catch {
      setPosDetailError('Could not load transaction details.');
    } finally {
      setPosDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (receiptParam) {
      void openPosDetail(receiptParam);
    }
  }, [receiptParam, openPosDetail]);

  useEffect(() => {
    if (!posDetailOpen && !returnOpen && !activeTx && !reconcileTx) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (returnOpen) {
        setReturnOpen(false);
        setReturnTx(null);
        return;
      }
      if (reconcileTx) {
        setReconcileTx(null);
        return;
      }
      if (posDetailOpen) {
        setPosDetailOpen(false);
        setSelectedPosTx(null);
        setPosDetailError(null);
        return;
      }
      if (activeTx) {
        setActiveTx(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [posDetailOpen, returnOpen, activeTx, reconcileTx]);

  const handleLookupQr = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const code = qrInput.trim();
      if (!code) return;
      setQrBusy(true);
      try {
        const res = await adminApi.pos.transactions.lookupQr(code);
        if (res?.transactionId) {
          setQrInput('');
          if (activeTab !== 'pos') switchTab('pos');
          await openPosDetail(res.transactionId);
        } else {
          showToast('No transaction matches this QR.');
        }
      } catch {
        showToast('Could not look up this QR code.');
      } finally {
        setQrBusy(false);
      }
    },
    [activeTab, openPosDetail, qrInput, showToast, switchTab],
  );

  const triggerPrint = useCallback(
    (tx: PosTransaction, mode: Exclude<PrintMode, null>) => {
      if (printBusy) return;
      setPrintBusy(true);
      setPrintTx(tx);
      setPrintMode(mode);
    },
    [printBusy],
  );

  useEffect(() => {
    if (!printMode || !printTx) return;

    let cancelled = false;
    const activeMode = printMode;
    const txToLog = printTx;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      window.print();
    }, 250);

    const onAfterPrint = () => {
      if (cancelled) return;
      setPrintMode(null);
      setPrintTx(null);
      setPrintBusy(false);
      showToast(activeMode === 'sticker' ? 'Warranty sticker printed' : 'Receipt printed');
      void adminApi.pos.transactions.reprint(txToLog.id).catch(() => { });
    };

    window.addEventListener('afterprint', onAfterPrint);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [printMode, printTx, showToast]);

  const handleShareWhatsApp = useCallback(
    (tx: PosTransaction) => {
      if (!tx.customerPhone) {
        showToast('Customer phone number not available.');
        return;
      }
      const phone = toWaNumber(tx.customerPhone);
      const url = makeReceiptUrl(tx.receiptNumber);
      const lines = [
        `*${SHOP.name}* — POS Receipt`,
        `Receipt: #${tx.receiptNumber}`,
        `Date: ${fmtDateTime(tx.createdAt)}`,
        '',
        ...tx.items.map((i) => `• ${i.quantity} × ${i.name} — ${money(i.subtotal)}`),
        '',
        `Subtotal: ${money(tx.subtotal)}`,
        tx.itemDiscounts > 0 ? `Item discounts: -${money(tx.itemDiscounts)}` : '',
        tx.wholeDiscount > 0 ? `Discount: -${money(tx.wholeDiscount)}` : '',
        `*Total: ${money(tx.total)}*`,
        `Payment: ${PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}`,
        tx.paymentReference ? `Ref: ${tx.paymentReference}` : '',
        '',
        `View receipt: ${url}`,
        `Support: ${SHOP.phone}`,
      ]
        .filter(Boolean)
        .join('\n');
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines)}`, '_blank', 'noopener,noreferrer');
    },
    [showToast],
  );

  const detailReceiptUrl = useMemo(
    () => (selectedPosTx ? makeReceiptUrl(selectedPosTx.receiptNumber) : ''),
    [selectedPosTx],
  );

  const printReceiptUrl = useMemo(
    () => (printTx ? makeReceiptUrl(printTx.receiptNumber) : ''),
    [printTx],
  );

  const printStickerQrValue = useMemo(() => {
    if (!printTx) return '';
    return JSON.stringify({
      ref: printTx.receiptNumber,
      saleId: printTx.id,
      items: printTx.items.map((i) => ({
        name: i.name,
        sku: i.sku,
        qty: i.quantity,
      })),
      total: printTx.total,
      verify: printReceiptUrl || `https://${SHOP.website}/verify/${printTx.receiptNumber}`,
    });
  }, [printTx, printReceiptUrl]);

  const openReturn = useCallback(
    (tx: PosTransaction) => {
      if (!canReturnTx(tx)) {
        showToast('Returns are only available for completed sales with items remaining.');
        return;
      }
      setReturnTx(tx);
      const initial: Record<string, { qty: number; condition: string; restock: boolean }> = {};
      tx.items.forEach((it) => {
        const remaining = it.quantity - (it.returnedQuantity || 0);
        initial[it.id] = { qty: 0, condition: 'sellable', restock: remaining > 0 };
      });
      setReturnItems(initial);
      setReturnReason('');
      setReturnRefundMethod(tx.paymentMethod === 'cash' ? 'cash' : 'mpesa');
      setReturnRefundReference('');
      setReturnError(null);
      setReturnOpen(true);
    },
    [showToast],
  );

  const returnTotal = useMemo(() => {
    if (!returnTx) return 0;
    return returnTx.items.reduce((s, it) => {
      const r = returnItems[it.id];
      if (!r || !r.qty) return s;
      const remaining = it.quantity - (it.returnedQuantity || 0);
      const q = Math.min(r.qty, remaining);
      return s + q * refundableUnitPrice(it);
    }, 0);
  }, [returnItems, returnTx]);

  const submitReturn = useCallback(async () => {
    if (!returnTx) return;
    const payloadItems = Object.entries(returnItems)
      .filter(([, v]) => v.qty > 0)
      .map(([itemId, v]) => ({ itemId, quantity: v.qty, condition: v.condition, restock: v.restock }));
    if (payloadItems.length === 0) {
      setReturnError('Select at least one item to return.');
      return;
    }
    if (!returnReason.trim()) {
      setReturnError('Enter a reason for the return.');
      return;
    }
    if (returnRefundMethod === 'mpesa' && !returnRefundReference.trim()) {
      setReturnError('Enter the M-Pesa refund reference.');
      return;
    }
    if (returnTotal <= 0) {
      setReturnError('Refund amount must be greater than zero.');
      return;
    }
    setReturnBusy(true);
    setReturnError(null);
    try {
      const res = await adminApi.pos.transactions.createReturn(returnTx.id, {
        items: payloadItems,
        reason: returnReason.trim(),
        refundMethod: returnRefundMethod,
        refundReference: returnRefundMethod === 'mpesa' ? returnRefundReference.trim() : null,
        refundAmount: returnTotal,
      });
      if (!res?.ok) {
        setReturnError(res?.error || 'Could not record the return.');
        return;
      }
      showToast('Return recorded successfully.');
      setReturnOpen(false);
      setReturnTx(null);
      await loadPos();
      if (posDetailOpen && selectedPosTx) {
        void openPosDetail(selectedPosTx.id);
      }
    } catch {
      setReturnError('Could not record the return.');
    } finally {
      setReturnBusy(false);
    }
  }, [
    loadPos,
    openPosDetail,
    posDetailOpen,
    returnItems,
    returnReason,
    returnRefundMethod,
    returnRefundReference,
    returnTotal,
    returnTx,
    selectedPosTx,
    showToast,
  ]);

  const posStats = posData?.stats;
  const posItems = posData?.items ?? [];
  const posSeries = posData?.series ?? [];
  const cashiers = posData?.cashiers ?? [];
  const posTotal = posData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(posTotal / posFilters.pageSize));

  const handleSortToggle = () => {
    setPosFilters((f) => ({
      ...f,
      sort: f.sort === 'recent' ? 'oldest' : 'recent',
      page: 1,
    }));
  };

  return (
    <>
      <PrintStyles mode={printMode} />

      {printMode && printTx && (
        <div className="thermal-page">
          {printMode === 'sticker' ? (
            <TxThermalSticker tx={printTx} qrValue={printStickerQrValue} />
          ) : (
            <TxThermalReceipt tx={printTx} qrValue={printReceiptUrl || printStickerQrValue} />
          )}
        </div>
      )}

      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12 relative no-print">
        {toastMessage && (
          <div className="fixed bottom-4 right-4 z-[120] bg-slate-900 text-white px-3 py-2 rounded shadow-lg flex items-center gap-2 text-[12px]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-[1700px] mx-auto px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-[14px] font-semibold text-slate-900">Transactions</h1>
              <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                Financial payment ledger, POS walk-in sales, receipts, returns &amp; reconciliation
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded border border-slate-200 bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => switchTab('ledger')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] font-medium transition ${activeTab === 'ledger'
                      ? 'bg-white text-blue-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Payment Ledger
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
                  POS Sales &amp; Receipts
                </button>
              </div>

              {activeTab === 'ledger' ? (
                <>
                  <button
                    type="button"
                    onClick={() => void fetchLedger()}
                    disabled={ledgerLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-[12px] font-medium"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ledgerLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFiltered}
                    disabled={ledgerLoading || ledgerTransactions.length === 0}
                    className="inline-flex items-center gap-1 bg-blue-950 hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium px-2.5 py-1.5 rounded text-[12px] transition shrink-0"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export CSV</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setRangeOpen((o) => !o)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-[12px] text-slate-700 hover:bg-slate-50"
                    >
                      <FiCalendar className="w-3.5 h-3.5 text-slate-500" />
                      {rangeLabel}
                      <FiChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {rangeOpen && (
                      <>
                        <div className="fixed inset-0 z-[60]" onClick={() => setRangeOpen(false)} />
                        <div className="absolute right-0 mt-1 w-60 bg-white border border-slate-200 rounded shadow-xl z-[70] py-1 text-[13px]">
                          {(['today', '7d', '30d', '90d', 'custom'] as UiRange[]).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => handleRangePick(r)}
                              className={`w-full text-left px-3 py-2 hover:bg-slate-50 ${posFilters.range === r
                                  ? 'text-blue-950 font-medium'
                                  : 'text-slate-700'
                                }`}
                            >
                              {r === 'today'
                                ? 'Today'
                                : r === '7d'
                                  ? 'Last 7 days'
                                  : r === '30d'
                                    ? 'Last 30 days'
                                    : r === '90d'
                                      ? 'Last 90 days'
                                      : 'Custom range…'}
                            </button>
                          ))}
                          {posFilters.range === 'custom' && (
                            <div className="border-t border-slate-100 p-2 space-y-2">
                              <div>
                                <label className="block text-[12px] font-medium text-slate-600 mb-1">
                                  From
                                </label>
                                <input
                                  type="date"
                                  value={customFrom}
                                  onChange={(e) => setCustomFrom(e.target.value)}
                                  className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900"
                                />
                              </div>
                              <div>
                                <label className="block text-[12px] font-medium text-slate-600 mb-1">
                                  To
                                </label>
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
                    onClick={() => void loadPos()}
                    disabled={posLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-[12px] font-medium"
                  >
                    {posLoading ? (
                      <FiLoader className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FiRefreshCw className="w-3.5 h-3.5" />
                    )}
                    Refresh
                  </button>
                </>
              )}

              <Link
                href="/admin/pos/sales"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[12px] font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                New POS Sale
              </Link>
            </div>
          </div>
        </header>

        {/* ============================================================== */}
        {/*  TAB 1: PAYMENT LEDGER                                         */}
        {/* ============================================================== */}
        {activeTab === 'ledger' && (
          <main className="max-w-[1700px] mx-auto px-3 py-2.5 space-y-2">
            {ledgerError && (
              <div className="bg-red-50 border border-red-200 rounded p-2 flex items-start justify-between gap-2">
                <div className="text-[12px]">
                  <p className="font-medium text-red-800">Could not load the ledger</p>
                  <p className="text-red-700 mt-0.5">{ledgerError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchLedger()}
                  className="text-[13px] font-medium text-red-800 hover:underline whitespace-nowrap"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-1.5">
              <div className="bg-white border border-slate-200 rounded p-2 flex items-start gap-2">
                <span className="w-7 h-7 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500 truncate">Successful</p>
                  <p className="text-[14px] font-semibold text-slate-900 truncate">
                    {fmtMoney(totalSuccessful)}
                  </p>
                  <p className="text-[12px] text-emerald-600 mt-0.5 inline-flex items-center gap-0.5">
                    <ArrowUpRight className="w-3 h-3" /> Completed
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 flex items-start gap-2">
                <span className="w-7 h-7 rounded bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500 truncate">Pending</p>
                  <p className="text-[14px] font-semibold text-slate-900 truncate">
                    {fmtMoney(totalPending)}
                  </p>
                  <p className="text-[13px] text-amber-600 mt-0.5">Awaiting callback</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 flex items-start gap-2">
                <span className="w-7 h-7 rounded bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <XCircle className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500 truncate">Failed</p>
                  <p className="text-[14px] font-semibold text-slate-900 truncate">
                    {fmtMoney(totalFailed)}
                  </p>
                  <p className="text-[13px] text-red-600 mt-0.5 inline-flex items-center gap-0.5">
                    <ArrowDownRight className="w-3 h-3" /> Declined
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 flex items-start gap-2">
                <span className="w-7 h-7 rounded bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <DollarSign className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500 truncate">Gateway Fees</p>
                  <p className="text-[14px] font-semibold text-slate-900 truncate">
                    {fmtMoney(totalFees)}
                  </p>
                  <p className="text-[13px] text-indigo-600 mt-0.5">Deductions</p>
                </div>
              </div>

              <div className="bg-blue-950 text-white border border-blue-900 rounded p-2 flex items-start gap-2 col-span-2 lg:col-span-1">
                <span className="w-7 h-7 rounded bg-blue-900 text-blue-100 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-blue-300 truncate">Net settled</p>
                  <p className="text-[14px] font-semibold text-white truncate">
                    {fmtMoney(netAmount)}
                  </p>
                  <p className="text-[12px] text-emerald-400 mt-0.5">Ledger balance</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-1.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search ref, order #, phone, customer…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded pl-8 pr-2.5 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <FilterDropdown
                  label="Status"
                  value={selectedStatus}
                  options={STATUS_OPTIONS as unknown as string[]}
                  onChange={(v) => setSelectedStatus(v as AdminTransactionStatus | null)}
                />
                <FilterDropdown
                  label="Method"
                  value={
                    selectedMethod
                      ? METHOD_OPTIONS.find((m) => m.value === selectedMethod)?.label ?? null
                      : null
                  }
                  options={METHOD_OPTIONS.map((m) => m.label)}
                  onChange={(label) => {
                    if (label === null) {
                      setSelectedMethod(null);
                      return;
                    }
                    const match = METHOD_OPTIONS.find((m) => m.label === label);
                    setSelectedMethod(match ? match.value : null);
                  }}
                />
                <FilterDropdown
                  label={dateRange}
                  value={null}
                  options={DATE_RANGES as unknown as string[]}
                  onChange={(v) => setDateRange((v ?? 'Today') as (typeof DATE_RANGES)[number])}
                />

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    placeholder="Min"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    className="w-16 bg-white border border-slate-200 rounded px-2 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                  />
                  <span className="text-slate-400 text-[12px]">–</span>
                  <input
                    type="number"
                    placeholder="Max"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    className="w-16 bg-white border border-slate-200 rounded px-2 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                  />
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearLedgerFilters}
                    className="text-[13px] text-red-600 hover:underline font-medium px-1.5 py-1.5"
                  >
                    Clear ({activeFilterCount})
                  </button>
                )}
              </div>
            </div>

            {selectedIds.length > 0 && (
              <div className="bg-blue-950 text-white rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium">{selectedIds.length} selected</span>
                <button
                  type="button"
                  onClick={handleExportSelected}
                  disabled={ledgerBusy}
                  className="bg-blue-900 hover:bg-blue-800 disabled:opacity-50 px-2.5 py-1.5 rounded text-[13px] font-medium transition"
                >
                  Export selected
                </button>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <span className="text-[13px] font-medium text-slate-700">
                  Ledger entries · {ledgerTransactions.length}
                  {ledgerLoading && <span className="text-slate-400 ml-2">loading…</span>}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-1.5 px-2 w-8">
                        <button
                          type="button"
                          onClick={toggleSelectAll}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          {allSelected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-blue-950" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </th>
                      <th className="py-1.5 px-2 font-medium">Ref</th>
                      <th className="py-1.5 px-2 font-medium">Order #</th>
                      <th className="py-1.5 px-2 font-medium text-right">Amount</th>
                      <th className="py-1.5 px-2 font-medium text-right">Fee</th>
                      <th className="py-1.5 px-2 font-medium">Phone</th>
                      <th className="py-1.5 px-2 font-medium">Status</th>
                      <th className="py-1.5 px-2 font-medium">Code</th>
                      <th className="py-1.5 px-2 font-medium">Date</th>
                      <th className="py-1.5 px-2 w-28"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerLoading && ledgerTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-10 text-center text-slate-400 text-[13px]">
                          Loading transactions…
                        </td>
                      </tr>
                    ) : ledgerTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-10 text-center text-slate-400 text-[13px]">
                          No transactions match your filters.
                        </td>
                      </tr>
                    ) : (
                      ledgerTransactions.map((tx) => {
                        const isSelected = selectedIds.includes(tx.id);
                        return (
                          <tr
                            key={tx.id}
                            onClick={() => setActiveTx(tx)}
                            className={`hover:bg-slate-50 transition-colors cursor-pointer ${isSelected ? 'bg-blue-50/50' : ''
                              }`}
                          >
                            <td className="py-1.5 px-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => toggleRow(tx.id)}
                                className="text-slate-400 hover:text-slate-700"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-blue-950" />
                                ) : (
                                  <Square className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>
                            <td className="py-1.5 px-2 font-mono font-medium text-blue-950">
                              {tx.ref || <span className="text-slate-300">—</span>}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-slate-700">
                              {tx.orderNumber || '—'}
                            </td>
                            <td className="py-1.5 px-2 text-right font-medium text-slate-900">
                              {fmtNumber(tx.amount)}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-500">
                              {fmtNumber(tx.fee)}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-slate-500">
                              {tx.phoneNumber}
                            </td>
                            <td className="py-1.5 px-2">
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[13px] font-medium border ${statusBadge(
                                  tx.status,
                                )}`}
                              >
                                {tx.status === 'Success' && <Check className="w-2.5 h-2.5" />}
                                {tx.status === 'Failed' && <X className="w-2.5 h-2.5" />}
                                {tx.status === 'Pending' && <Clock className="w-2.5 h-2.5" />}
                                {tx.status === 'Reversed' && <RefreshCw className="w-2.5 h-2.5" />}
                                {tx.status}
                              </span>
                            </td>
                            <td className="py-1.5 px-2">
                              <span className="font-mono bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[13px]">
                                {tx.responseCode || '—'}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 font-mono text-slate-400 text-[13px]">
                              {tx.date}
                            </td>
                            <td className="py-1.5 px-2" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => setActiveTx(tx)}
                                  title="View"
                                  className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                {tx.status === 'Failed' && tx.method === 'MPESA' && (
                                  <button
                                    type="button"
                                    onClick={() => handleRetry(tx)}
                                    disabled={ledgerBusy}
                                    title="Retry"
                                    className="p-1 rounded bg-blue-950 hover:bg-blue-900 disabled:opacity-50 text-white transition"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReconcileTx(tx);
                                    setReconcileOrder(tx.orderNumber ?? '');
                                    setReconcileStatus('Matched');
                                    setReconcileNote('');
                                  }}
                                  title="Reconcile"
                                  className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-medium transition text-[13px]"
                                >
                                  Reconcile
                                </button>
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
        )}

        {/* ============================================================== */}
        {/*  TAB 2: POS SALES & RECEIPTS                                   */}
        {/* ============================================================== */}
        {activeTab === 'pos' && (
          <main className="max-w-[1700px] mx-auto px-3 py-2.5 space-y-2">
            <div className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center gap-2">
              <form
                onSubmit={handleLookupQr}
                className="flex items-center gap-2 flex-1 min-w-[220px] bg-slate-50 border border-slate-200 rounded px-3 py-2.5"
              >
                <FiTag className="w-4 h-4 text-blue-950 shrink-0" />
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Scan or enter receipt QR reference"
                  className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900 font-mono placeholder:text-slate-400"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={qrBusy || !qrInput.trim()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium disabled:opacity-50"
                >
                  {qrBusy ? (
                    <FiLoader className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FiMaximize2 className="w-3.5 h-3.5" />
                  )}
                  Look up
                </button>
              </form>

              <div className="flex items-center gap-2 flex-1 min-w-[220px] bg-white border border-slate-200 rounded px-3 py-2.5">
                <FiSearch className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={posSearchInput}
                  onChange={(e) => setPosSearchInput(e.target.value)}
                  placeholder="Receipt, customer, phone, product, SKU or M-Pesa ref"
                  className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900 placeholder:text-slate-400"
                />
                {posSearchInput && (
                  <button
                    type="button"
                    onClick={() => setPosSearchInput('')}
                    className="text-slate-400 hover:text-slate-900 p-1 rounded hover:bg-slate-100"
                    aria-label="Clear search"
                  >
                    <FiX className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowPosFilters((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-2.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
              >
                <FiFilter className="w-4 h-4" />
                Filters
              </button>
            </div>

            {showPosFilters && (
              <div className="bg-white border border-slate-200 rounded p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-slate-600">Payment method</label>
                  <select
                    value={posFilters.paymentMethod}
                    onChange={(e) =>
                      setPosFilters((f) => ({
                        ...f,
                        paymentMethod: e.target.value as PosFilterState['paymentMethod'],
                        page: 1,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                  >
                    <option value="all">All</option>
                    <option value="cash">Cash</option>
                    <option value="mpesa">M-Pesa</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-slate-600">Payment status</label>
                  <select
                    value={posFilters.paymentStatus}
                    onChange={(e) =>
                      setPosFilters((f) => ({
                        ...f,
                        paymentStatus: e.target.value as PosFilterState['paymentStatus'],
                        page: 1,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                  >
                    <option value="all">All</option>
                    <option value="completed">Completed</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-slate-600">Sale status</label>
                  <select
                    value={posFilters.saleStatus}
                    onChange={(e) =>
                      setPosFilters((f) => ({
                        ...f,
                        saleStatus: e.target.value as PosFilterState['saleStatus'],
                        page: 1,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                  >
                    <option value="all">All</option>
                    <option value="completed">Completed</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="partially_refunded">Partially refunded</option>
                    <option value="fully_refunded">Fully refunded</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-slate-600">Cashier</label>
                  <select
                    value={posFilters.cashierId}
                    onChange={(e) =>
                      setPosFilters((f) => ({ ...f, cashierId: e.target.value, page: 1 }))
                    }
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                  >
                    <option value="all">All cashiers</option>
                    {cashiers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-slate-600">Refund status</label>
                  <select
                    value={posFilters.refundStatus}
                    onChange={(e) =>
                      setPosFilters((f) => ({
                        ...f,
                        refundStatus: e.target.value as PosFilterState['refundStatus'],
                        page: 1,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                  >
                    <option value="all">All</option>
                    <option value="none">None</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="processed">Processed</option>
                  </select>
                </div>
              </div>
            )}

            {posError && <Banner kind="error" message={posError} />}

            {posLoading && !posData ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[92px] bg-white border border-slate-200 rounded animate-pulse" />
                ))}
              </div>
            ) : posStats ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <KpiCard
                    label="Completed"
                    value={num(posStats.completedCount)}
                    hint="Transactions"
                    icon={FiCheckCircle}
                  />
                  <KpiCard
                    label="Revenue"
                    value={money(posStats.totalRevenue)}
                    hint="Completed sales"
                    icon={FiDollarSign}
                  />
                  <KpiCard
                    label="Pending"
                    value={money(posStats.pendingAmount)}
                    hint={`${num(posStats.pendingCount)} awaiting`}
                    icon={FiClock}
                  />
                  <KpiCard
                    label="Failed / cancelled"
                    value={num(posStats.failedCount)}
                    hint="Transactions"
                    icon={FiXCircle}
                  />
                  <KpiCard
                    label="Refunded count"
                    value={num(posStats.refundedCount)}
                    hint="Transactions"
                    icon={FiRotateCcw}
                  />
                  <KpiCard
                    label="Refunded amount"
                    value={money(posStats.refundedAmount)}
                    hint="Total refunds"
                    icon={FiCreditCard}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                  <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-[13px] font-semibold text-slate-800">
                        POS revenue over time
                      </h3>
                      <span className="text-[12px] text-slate-500">{rangeLabel}</span>
                    </div>
                    <RevenueChart series={posSeries} loading={posLoading} />
                  </div>
                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                    <h3 className="text-[13px] font-semibold text-slate-800">Payment mix</h3>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-sm bg-blue-950" />
                          <span className="text-slate-600">Cash</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {money(posStats.cashRevenue)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                          <span className="text-slate-600">M-Pesa</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {money(posStats.mpesaRevenue)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px] pt-1 border-t border-slate-100">
                        <span className="text-slate-500">Total revenue</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {money(posStats.totalRevenue)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                  <div className="px-2 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FiList className="w-3.5 h-3.5 text-blue-950" />
                      <span className="text-[13px] font-medium text-slate-700">
                        POS Transactions
                      </span>
                      <span className="text-[12px] text-slate-500">
                        {num(posTotal)} record{posTotal === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSortToggle}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium"
                      >
                        {posFilters.sort === 'recent' ? (
                          <FiTrendingDown className="w-3.5 h-3.5" />
                        ) : (
                          <FiTrendingUp className="w-3.5 h-3.5" />
                        )}
                        {posFilters.sort === 'recent' ? 'Newest first' : 'Oldest first'}
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[1080px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-2 px-2 font-medium">Receipt</th>
                          <th className="py-2 px-2 font-medium">Date &amp; time</th>
                          <th className="py-2 px-2 font-medium">Customer</th>
                          <th className="py-2 px-2 font-medium text-right">Items</th>
                          <th className="py-2 px-2 font-medium text-right">Total</th>
                          <th className="py-2 px-2 font-medium">Payment</th>
                          <th className="py-2 px-2 font-medium">Status</th>
                          <th className="py-2 px-2 font-medium">Cashier</th>
                          <th className="py-2 px-2 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {posItems.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-8 text-center text-slate-400 text-[13px]">
                              No POS transactions match these filters.
                            </td>
                          </tr>
                        ) : (
                          posItems.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50">
                              <td className="py-2 px-2 font-mono font-medium text-blue-950 whitespace-nowrap">
                                {tx.receiptNumber}
                              </td>
                              <td className="py-2 px-2 text-slate-600 whitespace-nowrap">
                                {fmtDateTime(tx.createdAt)}
                              </td>
                              <td className="py-2 px-2 min-w-0">
                                <p className="text-[13px] text-slate-900 truncate max-w-[160px]">
                                  {tx.customerName || 'Walk-in Customer'}
                                </p>
                                {tx.customerPhone && (
                                  <p className="text-[11px] text-slate-400 font-mono truncate max-w-[160px]">
                                    {tx.customerPhone}
                                  </p>
                                )}
                              </td>
                              <td className="py-2 px-2 text-right font-mono text-slate-700">
                                {tx.itemsCount}
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                                {money(tx.total)}
                              </td>
                              <td className="py-2 px-2">
                                <div className="flex flex-col gap-1">
                                  <span className="text-[12px] text-slate-600">
                                    {PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
                                  </span>
                                  {tx.paymentReference && (
                                    <span className="text-[11px] text-slate-400 font-mono truncate max-w-[110px]">
                                      {tx.paymentReference}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-2">
                                <div className="flex flex-col gap-1">
                                  <StatusPill kind="sale" status={tx.saleStatus} />
                                  <StatusPill kind="payment" status={tx.paymentStatus} />
                                </div>
                              </td>
                              <td className="py-2 px-2 text-slate-600 truncate max-w-[120px]">
                                {tx.cashierName}
                              </td>
                              <td className="py-2 px-2 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void openPosDetail(tx.id)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700"
                                  >
                                    <FiEye className="w-3.5 h-3.5" />
                                    View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => triggerPrint(tx, 'receipt')}
                                    disabled={printBusy}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
                                    title="Print receipt"
                                  >
                                    <FiPrinter className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => triggerPrint(tx, 'sticker')}
                                    disabled={printBusy}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
                                    title="Print warranty sticker"
                                  >
                                    <FiTag className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="px-2 py-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] text-slate-500">
                      Page {posFilters.page} of {totalPages} · {num(posTotal)} total
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setPosFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))
                        }
                        disabled={posFilters.page <= 1}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
                      >
                        <FiChevronLeft className="w-3.5 h-3.5" />
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPosFilters((f) => ({
                            ...f,
                            page: Math.min(totalPages, f.page + 1),
                          }))
                        }
                        disabled={posFilters.page >= totalPages}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
                      >
                        Next
                        <FiChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : null}
          </main>
        )}

        {/* ============================================================== */}
        {/*  LEDGER INSPECTOR DRAWER & RECONCILE MODAL                     */}
        {/* ============================================================== */}
        {activeTx && (
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex justify-end"
            onClick={() => setActiveTx(null)}
          >
            <div
              className="bg-white border-l border-slate-200 w-full max-w-xl h-full flex flex-col shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between px-3 py-2 border-b border-slate-200 bg-slate-50 shrink-0">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Transaction inspector</p>
                  <h2 className="text-[13px] font-semibold font-mono text-blue-950 mt-0.5 truncate">
                    {activeTx.ref || activeTx.id}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTx(null)}
                  className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 text-[13px]">
                <div className="grid grid-cols-2 gap-1.5">
                  <Stat
                    label="Order linked"
                    value={activeTx.orderNumber || '—'}
                    mono
                    icon={<Link2 className="w-3 h-3" />}
                  />
                  <Stat
                    label="Amount"
                    value={fmtMoney(activeTx.amount)}
                    icon={<DollarSign className="w-3 h-3" />}
                  />
                  <Stat label="Gateway fee" value={fmtMoney(activeTx.fee)} />
                  <Stat label="Response code" value={activeTx.responseCode || '—'} mono />
                  <Stat label="Customer" value={activeTx.customerName} icon={<User className="w-3 h-3" />} />
                  <Stat label="Phone" value={activeTx.phoneNumber} mono icon={<Phone className="w-3 h-3" />} />
                  <Stat label="Merchant Request ID" value={activeTx.merchantRequestId || '—'} mono />
                  <Stat label="Checkout Request ID" value={activeTx.checkoutRequestId || '—'} mono />
                </div>

                <div
                  className={`rounded p-2 border ${activeTx.status === 'Success'
                      ? 'bg-emerald-50 border-emerald-200'
                      : activeTx.status === 'Failed'
                        ? 'bg-red-50 border-red-200'
                        : activeTx.status === 'Reversed'
                          ? 'bg-purple-50 border-purple-200'
                          : 'bg-amber-50 border-amber-200'
                    }`}
                >
                  <p className="font-medium text-slate-700 mb-0.5 text-[13px]">Result description</p>
                  <p className="text-slate-800 text-[13px]">{activeTx.responseDesc || '—'}</p>
                </div>

                <div>
                  <p className="font-medium text-slate-700 mb-1.5 text-[13px]">Lifecycle timeline</p>
                  {activeTx.timeline.length === 0 ? (
                    <p className="text-slate-400 text-[13px]">No events recorded.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {activeTx.timeline.map((item, idx) => {
                        const dot =
                          item.status === 'completed'
                            ? 'bg-emerald-500'
                            : item.status === 'failed'
                              ? 'bg-red-500'
                              : 'bg-amber-500';
                        return (
                          <li
                            key={idx}
                            className="bg-slate-50 border border-slate-200 rounded p-2 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
                              <span className="font-medium text-slate-800 truncate text-[13px]">
                                {item.title}
                              </span>
                            </div>
                            <span className="font-mono text-slate-400 shrink-0 text-[13px]">
                              {item.time}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="font-medium text-slate-700 text-[13px]">
                      Raw gateway callback payload
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          JSON.stringify(activeTx.payload, null, 2),
                        );
                        showToast('Copied JSON');
                      }}
                      className="text-blue-950 hover:underline font-medium inline-flex items-center gap-1 text-[13px]"
                    >
                      <Copy className="w-3 h-3" />
                      Copy JSON
                    </button>
                  </div>
                  <div className="bg-slate-900 text-slate-100 p-2.5 rounded font-mono text-[13px] overflow-x-auto">
                    <pre>{JSON.stringify(activeTx.payload ?? {}, null, 2)}</pre>
                  </div>
                </div>
              </div>

              <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setReconcileTx(activeTx);
                    setReconcileOrder(activeTx.orderNumber ?? '');
                    setReconcileStatus('Matched');
                    setReconcileNote('');
                    setActiveTx(null);
                  }}
                  className="bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-medium px-2.5 py-1.5 rounded text-[13px]"
                >
                  Reconcile
                </button>
                {activeTx.status === 'Failed' && activeTx.method === 'MPESA' && (
                  <button
                    type="button"
                    onClick={() => handleRetry(activeTx)}
                    disabled={ledgerBusy}
                    className="bg-blue-950 hover:bg-blue-900 disabled:opacity-50 text-white font-medium px-2.5 py-1.5 rounded text-[13px] inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry payment
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {reconcileTx && (
          <div
            className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3"
            onClick={() => setReconcileTx(null)}
          >
            <div
              className="bg-white border border-slate-200 rounded max-w-md w-full p-3 shadow-xl space-y-2 text-[13px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">Manual reconciliation</p>
                  <h3 className="text-[13px] font-semibold font-mono text-slate-900 mt-0.5 truncate">
                    {reconcileTx.ref || reconcileTx.id}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReconcileTx(null)}
                  className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded p-2 flex items-center justify-between gap-2 text-[13px]">
                <div>
                  <p className="text-slate-500">Amount</p>
                  <p className="font-medium text-slate-900">{fmtMoney(reconcileTx.amount)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Phone</p>
                  <p className="font-mono font-medium text-slate-900">{reconcileTx.phoneNumber}</p>
                </div>
                <div>
                  <p className="text-slate-500">Date</p>
                  <p className="font-mono font-medium text-slate-900">{reconcileTx.date}</p>
                </div>
              </div>

              <div>
                <p className="font-medium text-slate-700 mb-1 text-[13px]">Reconciliation status</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReconcileStatus('Matched')}
                    className={`py-1.5 rounded font-medium border transition text-[13px] ${reconcileStatus === 'Matched'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    Mark matched
                  </button>
                  <button
                    type="button"
                    onClick={() => setReconcileStatus('Unmatched')}
                    className={`py-1.5 rounded-md font-medium border transition text-[13px] ${reconcileStatus === 'Unmatched'
                        ? 'bg-red-50 text-red-700 border-red-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    Mark unmatched
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1 text-[13px]">
                  Attach to order
                </label>
                <input
                  type="text"
                  value={reconcileOrder}
                  onChange={(e) => setReconcileOrder(e.target.value)}
                  placeholder="ORD-YYYYMMDD-XXXXXXXX"
                  className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] font-mono focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1 text-[13px]">Audit note</label>
                <textarea
                  rows={3}
                  value={reconcileNote}
                  onChange={(e) => setReconcileNote(e.target.value)}
                  placeholder="Explain manual match or discrepancy…"
                  className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
                />
              </div>

              <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReconcileTx(null)}
                  disabled={ledgerBusy}
                  className="bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 font-medium px-2.5 py-1.5 rounded text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveReconciliation}
                  disabled={ledgerBusy}
                  className="bg-blue-950 hover:bg-blue-900 disabled:opacity-50 text-white font-medium px-2.5 py-1.5 rounded text-[13px]"
                >
                  {ledgerBusy ? 'Saving…' : 'Save reconciliation'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/*  POS DETAIL DRAWER & RETURN/REFUND MODAL                       */}
        {/* ============================================================== */}
        {posDetailOpen && (
          <div
            className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-sm flex justify-end"
            onClick={() => {
              setPosDetailOpen(false);
              setSelectedPosTx(null);
              setPosDetailError(null);
            }}
          >
            <div
              className="bg-white w-full max-w-xl h-full overflow-y-auto p-3 space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <h2 className="text-[13px] font-semibold text-slate-900 truncate">
                    POS Transaction details
                  </h2>
                  {selectedPosTx && (
                    <p className="text-[12px] text-slate-500 font-mono truncate">
                      {selectedPosTx.receiptNumber}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPosDetailOpen(false);
                    setSelectedPosTx(null);
                    setPosDetailError(null);
                  }}
                  className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                  aria-label="Close details"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              {posDetailError && <Banner kind="error" message={posDetailError} />}

              {posDetailLoading ? (
                <div className="space-y-2">
                  <div className="h-24 bg-slate-100 rounded animate-pulse" />
                  <div className="h-40 bg-slate-100 rounded animate-pulse" />
                  <div className="h-32 bg-slate-100 rounded animate-pulse" />
                </div>
              ) : selectedPosTx ? (
                <>
                  <div className="bg-white border border-slate-200 rounded p-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[12px] text-slate-500">Receipt</p>
                        <p className="text-[13px] font-semibold text-slate-900 font-mono">
                          {selectedPosTx.receiptNumber}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[12px] text-slate-500">Date</p>
                        <p className="text-[13px] text-slate-900">
                          {fmtDateTime(selectedPosTx.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="bg-slate-50 border border-slate-200 rounded p-2">
                        <p className="text-[11px] text-slate-500">Cashier</p>
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {selectedPosTx.cashierName}
                        </p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2">
                        <p className="text-[11px] text-slate-500">Customer</p>
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {selectedPosTx.customerName || 'Walk-in Customer'}
                        </p>
                        {selectedPosTx.customerPhone && (
                          <p className="text-[11px] text-slate-500 font-mono truncate">
                            {selectedPosTx.customerPhone}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                    <h3 className="text-[12px] font-semibold text-slate-900">Items</h3>
                    <div className="space-y-2">
                      {selectedPosTx.items.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded p-2"
                        >
                          {it.image ? (
                            <img
                              src={it.image}
                              alt={it.name}
                              className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0 bg-white"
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
                              {it.name}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono truncate">
                              {it.sku}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {it.quantity} × {money(it.unitPrice)}
                              {it.returnedQuantity > 0
                                ? ` · ${it.returnedQuantity} returned`
                                : ''}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[13px] font-semibold text-slate-900 font-mono">
                              {money(it.subtotal)}
                            </p>
                            {it.discount > 0 && (
                              <p className="text-[11px] text-rose-600 font-mono">
                                -{money(it.discount)}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 pt-1 border-t border-slate-100 text-[13px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Subtotal</span>
                        <span className="text-slate-900 font-mono">
                          {money(selectedPosTx.subtotal)}
                        </span>
                      </div>
                      {selectedPosTx.itemDiscounts > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Item discounts</span>
                          <span className="text-rose-600 font-mono">
                            -{money(selectedPosTx.itemDiscounts)}
                          </span>
                        </div>
                      )}
                      {selectedPosTx.wholeDiscount > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Discount</span>
                          <span className="text-rose-600 font-mono">
                            -{money(selectedPosTx.wholeDiscount)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-100">
                        <span className="text-slate-900 font-semibold">Total</span>
                        <span className="text-slate-900 font-semibold font-mono">
                          {money(selectedPosTx.total)}
                        </span>
                      </div>
                      {selectedPosTx.refundedAmount > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Refunded</span>
                          <span className="text-rose-600 font-mono">
                            -{money(selectedPosTx.refundedAmount)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                    <h3 className="text-[12px] font-semibold text-slate-900">Payment</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                        <p className="text-[11px] text-slate-500">Method</p>
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {PAYMENT_METHOD_LABELS[selectedPosTx.paymentMethod] ??
                            selectedPosTx.paymentMethod}
                        </p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                        <p className="text-[11px] text-slate-500">Status</p>
                        <StatusPill kind="payment" status={selectedPosTx.paymentStatus} />
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                        <p className="text-[11px] text-slate-500">Reference</p>
                        <p className="text-[13px] font-mono text-slate-900 truncate">
                          {selectedPosTx.paymentReference || '—'}
                        </p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                        <p className="text-[11px] text-slate-500">Verified</p>
                        <p
                          className={`text-[13px] font-medium ${selectedPosTx.mpesaVerified === true
                              ? 'text-emerald-600'
                              : selectedPosTx.mpesaVerified === false
                                ? 'text-rose-600'
                                : 'text-slate-500'
                            }`}
                        >
                          {selectedPosTx.mpesaVerified === true
                            ? 'Yes'
                            : selectedPosTx.mpesaVerified === false
                              ? 'No'
                              : '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                    <h3 className="text-[12px] font-semibold text-slate-900">Sale status</h3>
                    <StatusPill kind="sale" status={selectedPosTx.saleStatus} />
                    {selectedPosTx.notes && (
                      <div className="bg-amber-50 border border-amber-200 rounded p-2">
                        <p className="text-[11px] text-amber-700 font-medium">Notes</p>
                        <p className="text-[12px] text-amber-900 whitespace-pre-wrap">
                          {selectedPosTx.notes}
                        </p>
                      </div>
                    )}
                    {selectedPosTx.refunds.length > 0 && (
                      <div className="space-y-2 pt-1 border-t border-slate-100">
                        <p className="text-[12px] font-medium text-slate-700">
                          Returns &amp; refunds
                        </p>
                        {selectedPosTx.refunds.map((r) => (
                          <div
                            key={r.id}
                            className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-medium text-slate-900 truncate">
                                {r.reason}
                              </span>
                              <span
                                className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${r.status === 'processed' || r.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                    : r.status === 'pending'
                                      ? 'bg-amber-50 text-amber-700 border-amber-100'
                                      : r.status === 'rejected'
                                        ? 'bg-rose-50 text-rose-700 border-rose-100'
                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                              >
                                {r.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {fmtDateTime(r.createdAt)} · Refund {money(r.refundAmount)}{' '}
                              via {r.refundMethod}
                              {r.refundReference ? ` (${r.refundReference})` : ''}
                            </p>
                            <div className="space-y-0.5">
                              {r.items.map((ri, idx) => (
                                <p key={idx} className="text-[11px] text-slate-600">
                                  {ri.quantity} × {ri.name} · {ri.condition}
                                  {ri.restocked ? ' · restocked' : ''}
                                </p>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                    <h3 className="text-[12px] font-semibold text-slate-900">
                      Receipt, Sticker &amp; QR
                    </h3>
                    <div className="flex flex-col items-center">
                      <div className="p-2 rounded border border-slate-200 bg-white">
                        <QRCodeSVG
                          value={detailReceiptUrl}
                          size={132}
                          level="M"
                          bgColor="#ffffff"
                          fgColor="#0f172a"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 text-center">
                        Scan to open this transaction.
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => triggerPrint(selectedPosTx, 'receipt')}
                        disabled={printBusy}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                      >
                        <FiPrinter className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerPrint(selectedPosTx, 'sticker')}
                        disabled={printBusy}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                      >
                        <FiTag className="w-3.5 h-3.5" />
                        Sticker
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareWhatsApp(selectedPosTx)}
                        disabled={!selectedPosTx.customerPhone}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-medium disabled:opacity-50"
                      >
                        <FiShare2 className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                    </div>
                  </div>

                  {selectedPosTx.audit.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                      <h3 className="text-[12px] font-semibold text-slate-900">Audit trail</h3>
                      <ul className="space-y-1">
                        {selectedPosTx.audit.map((a) => (
                          <li
                            key={a.id}
                            className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded p-2"
                          >
                            <FiActivity className="w-3.5 h-3.5 text-blue-950 mt-0.5 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-medium text-slate-900">
                                {a.action}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {a.actor} · {fmtRelative(a.at)}
                              </p>
                              {a.note && (
                                <p className="text-[11px] text-slate-500 truncate">
                                  {a.note}
                                </p>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openReturn(selectedPosTx)}
                      disabled={!canReturnTx(selectedPosTx)}
                      className="inline-flex items-center gap-2 px-3 py-2.5 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                    >
                      <FiCornerDownLeft className="w-4 h-4" />
                      Create Return
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPosDetailOpen(false);
                        setSelectedPosTx(null);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-2.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                    >
                      <FiArrowRight className="w-4 h-4" />
                      Back to list
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}

        {returnOpen && returnTx && (
          <div
            className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2"
            onClick={() => {
              setReturnOpen(false);
              setReturnTx(null);
            }}
          >
            <div
              className="bg-white border border-slate-200 rounded max-w-2xl w-full max-h-[92vh] overflow-y-auto p-3 space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <h2 className="text-[13px] font-semibold text-slate-900">Return &amp; refund</h2>
                  <p className="text-[12px] text-slate-500 truncate font-mono">
                    {returnTx.receiptNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReturnOpen(false);
                    setReturnTx(null);
                  }}
                  className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                  aria-label="Close"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              {returnError && <Banner kind="error" message={returnError} />}

              <div className="bg-slate-50 border border-slate-200 rounded p-2 space-y-2">
                <h3 className="text-[12px] font-semibold text-slate-900">Select items</h3>
                <div className="space-y-2">
                  {returnTx.items.map((it) => {
                    const remaining = it.quantity - (it.returnedQuantity || 0);
                    const sel = returnItems[it.id] || {
                      qty: 0,
                      condition: 'sellable',
                      restock: true,
                    };
                    const unitRefund = refundableUnitPrice(it);
                    return (
                      <div
                        key={it.id}
                        className="bg-white border border-slate-200 rounded p-2 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-slate-900 truncate">
                              {it.name}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono truncate">
                              {it.sku} · {remaining} of {it.quantity} available
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[13px] font-mono text-slate-900">
                              {money(unitRefund)}
                            </p>
                            {it.discount > 0 && (
                              <p className="text-[11px] text-slate-400 font-mono">
                                was {money(it.unitPrice)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Qty to return
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={remaining}
                              value={sel.qty || ''}
                              onChange={(e) =>
                                setReturnItems((prev) => ({
                                  ...prev,
                                  [it.id]: {
                                    ...sel,
                                    qty: Math.max(
                                      0,
                                      Math.min(
                                        remaining,
                                        Number(e.target.value) || 0,
                                      ),
                                    ),
                                  },
                                }))
                              }
                              className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Condition
                            </label>
                            <select
                              value={sel.condition}
                              onChange={(e) =>
                                setReturnItems((prev) => ({
                                  ...prev,
                                  [it.id]: {
                                    ...sel,
                                    condition: e.target.value,
                                    restock: e.target.value === 'sellable',
                                  },
                                }))
                              }
                              className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                            >
                              <option value="sellable">Sellable</option>
                              <option value="damaged">Damaged</option>
                              <option value="defective">Defective</option>
                              <option value="expired">Expired</option>
                            </select>
                          </div>
                          <div className="flex items-end">
                            <label className="flex items-center gap-2 text-[12px] text-slate-700">
                              <input
                                type="checkbox"
                                checked={sel.restock}
                                onChange={(e) =>
                                  setReturnItems((prev) => ({
                                    ...prev,
                                    [it.id]: { ...sel, restock: e.target.checked },
                                  }))
                                }
                                disabled={sel.condition !== 'sellable'}
                                className="w-4 h-4 rounded border-slate-300 text-blue-950"
                              />
                              Restock
                            </label>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded p-2 space-y-2">
                <label className="block text-[12px] font-medium text-slate-600">Reason for return</label>
                <textarea
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900 min-h-[72px]"
                  placeholder="e.g. Customer changed mind, wrong item, defect"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 mb-1">
                      Refund method
                    </label>
                    <select
                      value={returnRefundMethod}
                      onChange={(e) =>
                        setReturnRefundMethod(e.target.value as 'cash' | 'mpesa')
                      }
                      className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900"
                    >
                      <option value="cash">Cash</option>
                      <option value="mpesa">M-Pesa</option>
                    </select>
                  </div>
                  {returnRefundMethod === 'mpesa' && (
                    <div className="sm:col-span-2">
                      <label className="block text-[12px] font-medium text-slate-600 mb-1">
                        M-Pesa reference
                      </label>
                      <input
                        type="text"
                        value={returnRefundReference}
                        onChange={(e) => setReturnRefundReference(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900 font-mono"
                        placeholder="e.g. QGH7Y3"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 flex items-center justify-between">
                <span className="text-[12px] text-slate-500">Refund amount</span>
                <span className="text-[15px] font-semibold text-slate-900 font-mono">
                  {money(returnTotal)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setReturnOpen(false);
                    setReturnTx(null);
                  }}
                  className="px-3 py-2.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitReturn}
                  disabled={returnBusy || returnTotal <= 0}
                  className="inline-flex items-center gap-2 px-3 py-2.5 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                >
                  {returnBusy ? (
                    <FiLoader className="w-4 h-4 animate-spin" />
                  ) : (
                    <FiRepeat className="w-4 h-4" />
                  )}
                  Record Return
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
          <FiLoader className="w-4 h-4 animate-spin mr-2" />
          Loading transactions…
        </div>
      }
    >
      <UnifiedTransactionsContent />
    </Suspense>
  );
}
