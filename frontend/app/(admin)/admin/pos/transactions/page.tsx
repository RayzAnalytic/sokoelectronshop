'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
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
    FiPlus,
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
type PosSaleStatus = 'completed' | 'pending' | 'failed' | 'cancelled' | 'partially_refunded' | 'fully_refunded' | 'return_pending' | 'return_approved';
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
    return `${origin}/admin/pos/transactions?receipt=${encodeURIComponent(receiptNumber)}`;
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

type FilterState = {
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

const DEFAULT_FILTERS: FilterState = {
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

function TxThermalSticker({
    tx,
    qrValue,
}: {
    tx: PosTransaction;
    qrValue: string;
}) {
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
                <div><strong>WARRANTY:</strong> {SHOP.warranty}</div>
                <div><strong>SECURITY:</strong> {SHOP.security}</div>
                <div><strong>SUPPORT:</strong> {SHOP.email}</div>
            </div>
        </div>
    );
}

function TxThermalReceipt({
    tx,
    qrValue,
}: {
    tx: PosTransaction;
    qrValue: string;
}) {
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
                <QRCodeSVG
                    value={qrValue}
                    size={110}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#000000"
                />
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

function StatusPill({ kind, status }: { kind: 'sale' | 'payment'; status: PosSaleStatus | PosPaymentStatus }) {
    const cls = kind === 'sale' ? SALE_STATUS_STYLES[status as PosSaleStatus] : PAYMENT_STATUS_STYLES[status as PosPaymentStatus];
    const label = kind === 'sale' ? SALE_STATUS_LABELS[status as PosSaleStatus] : PAYMENT_STATUS_LABELS[status as PosPaymentStatus];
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

function PosTransactionsContent() {
    const searchParams = useSearchParams();
    const receiptParam = searchParams.get('receipt');

    const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
    const [searchInput, setSearchInput] = useState('');
    const [data, setData] = useState<TransactionsListResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showFilters, setShowFilters] = useState(false);
    const [rangeOpen, setRangeOpen] = useState(false);
    const [customFrom, setCustomFrom] = useState(filters.from);
    const [customTo, setCustomTo] = useState(filters.to);
    const [toast, setToast] = useState<string | null>(null);

    const [qrInput, setQrInput] = useState('');
    const [qrBusy, setQrBusy] = useState(false);

    const [selectedTx, setSelectedTx] = useState<PosTransaction | null>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);

    const [printTx, setPrintTx] = useState<PosTransaction | null>(null);
    const [printMode, setPrintMode] = useState<PrintMode>(null);
    const [printBusy, setPrintBusy] = useState(false);

    const [returnOpen, setReturnOpen] = useState(false);
    const [returnTx, setReturnTx] = useState<PosTransaction | null>(null);
    const [returnItems, setReturnItems] = useState<Record<string, { qty: number; condition: string; restock: boolean }>>({});
    const [returnReason, setReturnReason] = useState('');
    const [returnRefundMethod, setReturnRefundMethod] = useState<'cash' | 'mpesa'>('cash');
    const [returnRefundReference, setReturnRefundReference] = useState('');
    const [returnBusy, setReturnBusy] = useState(false);
    const [returnError, setReturnError] = useState<string | null>(null);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        window.setTimeout(() => setToast(null), 2800);
    }, []);

    const load = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError(null);
            try {
                const query: Record<string, unknown> = {
                    search: filters.search || undefined,
                    from: filters.from,
                    to: filters.to,
                    paymentMethod: filters.paymentMethod === 'all' ? undefined : filters.paymentMethod,
                    paymentStatus: filters.paymentStatus === 'all' ? undefined : filters.paymentStatus,
                    saleStatus: filters.saleStatus === 'all' ? undefined : filters.saleStatus,
                    cashierId: filters.cashierId === 'all' ? undefined : filters.cashierId,
                    refundStatus: filters.refundStatus === 'all' ? undefined : filters.refundStatus,
                    page: filters.page,
                    pageSize: filters.pageSize,
                    sort: filters.sort,
                    channel: 'walk_in',
                };
                const res = (await adminApi.pos.transactions.list(query, signal)) as TransactionsListResponse;
                setData(res);
            } catch (err) {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setError('Could not load POS transactions.');
                setData(null);
            } finally {
                setLoading(false);
            }
        },
        [filters],
    );

    useEffect(() => {
        const c = new AbortController();
        void load(c.signal);
        return () => c.abort();
    }, [load]);

    useEffect(() => {
        const t = window.setTimeout(() => {
            setFilters((f) => ({ ...f, search: searchInput.trim(), page: 1 }));
        }, 300);
        return () => window.clearTimeout(t);
    }, [searchInput]);

    const handleRangePick = (r: UiRange) => {
        setRangeOpen(false);
        if (r === 'custom') {
            setFilters((f) => ({ ...f, range: 'custom', page: 1 }));
            return;
        }
        const from =
            r === 'today' ? toISODate(new Date()) : r === '7d' ? daysAgoISO(7) : r === '30d' ? daysAgoISO(30) : daysAgoISO(90);
        const to = toISODate(new Date());
        setFilters((f) => ({ ...f, from, to, range: r, page: 1 }));
        setCustomFrom(from);
        setCustomTo(to);
    };

    const applyCustomRange = () => {
        if (!customFrom || !customTo) {
            showToast('Select both start and end dates.');
            return;
        }
        setFilters((f) => ({ ...f, range: 'custom', from: customFrom, to: customTo, page: 1 }));
        setRangeOpen(false);
    };

    const rangeLabel = (() => {
        if (filters.range === 'custom') return `${filters.from} → ${filters.to}`;
        switch (filters.range) {
            case 'today': return 'Today';
            case '7d': return 'Last 7 days';
            case '30d': return 'Last 30 days';
            case '90d': return 'Last 90 days';
        }
        return 'Last 7 days';
    })();

    const openDetail = useCallback(async (txIdOrReceipt: string) => {
        setDetailOpen(true);
        setDetailLoading(true);
        setDetailError(null);
        setSelectedTx(null);
        try {
            const res = (await adminApi.pos.transactions.get(txIdOrReceipt)) as PosTransaction;
            setSelectedTx(res);
        } catch {
            setDetailError('Could not load transaction details.');
        } finally {
            setDetailLoading(false);
        }
    }, []);

    useEffect(() => {
        if (receiptParam) {
            void openDetail(receiptParam);
        }
    }, [receiptParam, openDetail]);

    useEffect(() => {
        if (!detailOpen && !returnOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (returnOpen) {
                setReturnOpen(false);
                setReturnTx(null);
                return;
            }
            if (detailOpen) {
                setDetailOpen(false);
                setSelectedTx(null);
                setDetailError(null);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [detailOpen, returnOpen]);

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
                    await openDetail(res.transactionId);
                } else {
                    showToast('No transaction matches this QR.');
                }
            } catch {
                showToast('Could not look up this QR code.');
            } finally {
                setQrBusy(false);
            }
        },
        [openDetail, qrInput, showToast],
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
            ].filter(Boolean).join('\n');
            window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines)}`, '_blank', 'noopener,noreferrer');
        },
        [showToast],
    );

    const detailReceiptUrl = useMemo(
        () => (selectedTx ? makeReceiptUrl(selectedTx.receiptNumber) : ''),
        [selectedTx],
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
            await load();
            if (detailOpen && selectedTx) {
                void openDetail(selectedTx.id);
            }
        } catch {
            setReturnError('Could not record the return.');
        } finally {
            setReturnBusy(false);
        }
    }, [detailOpen, load, openDetail, returnItems, returnReason, returnRefundMethod, returnRefundReference, returnTotal, returnTx, selectedTx, showToast]);

    const stats = data?.stats;
    const items = data?.items ?? [];
    const series = data?.series ?? [];
    const cashiers = data?.cashiers ?? [];
    const total = data?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));

    const handleSortToggle = () => {
        setFilters((f) => ({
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

            <div className="space-y-2 no-print">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-[15px] font-semibold text-slate-900">POS Transactions</h1>
                        <p className="text-[12px] text-slate-500">Walk-in sales history, receipts, returns and refunds.</p>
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
                                    {(['today', '7d', '30d', '90d', 'custom'] as UiRange[]).map((r) => (
                                        <button
                                            key={r}
                                            type="button"
                                            onClick={() => handleRangePick(r)}
                                            className={`w-full text-left px-3 py-2 hover:bg-slate-50 ${filters.range === r ? 'text-blue-950 font-medium' : 'text-slate-700'
                                                }`}
                                        >
                                            {r === 'today' ? 'Today' : r === '7d' ? 'Last 7 days' : r === '30d' ? 'Last 30 days' : r === '90d' ? 'Last 90 days' : 'Custom range…'}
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

                    <Link
                        href="/admin/pos/sales"
                        className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                    >
                        <FiPlus className="w-4 h-4" />
                        New Sale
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
                    <form onSubmit={handleLookupQr} className="flex items-center gap-2 flex-1 min-w-[220px] bg-slate-50 border border-slate-200 rounded px-3 py-3">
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
                            {qrBusy ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiMaximize2 className="w-3.5 h-3.5" />}
                            Look up
                        </button>
                    </form>

                    <div className="flex items-center gap-2 flex-1 min-w-[220px] bg-white border border-slate-200 rounded px-3 py-3">
                        <FiSearch className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Receipt, customer, phone, product, SKU or M-Pesa ref"
                            className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900 placeholder:text-slate-400"
                        />
                        {searchInput && (
                            <button
                                type="button"
                                onClick={() => setSearchInput('')}
                                className="text-slate-400 hover:text-slate-900 p-1 rounded hover:bg-slate-100"
                                aria-label="Clear search"
                            >
                                <FiX className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowFilters((v) => !v)}
                        className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                    >
                        <FiFilter className="w-4 h-4" />
                        Filters
                    </button>
                </div>

                {showFilters && (
                    <div className="bg-white border border-slate-200 rounded p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                        <div className="space-y-1">
                            <label className="block text-[12px] font-medium text-slate-600">Payment method</label>
                            <select
                                value={filters.paymentMethod}
                                onChange={(e) => setFilters((f) => ({ ...f, paymentMethod: e.target.value as FilterState['paymentMethod'], page: 1 }))}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                            >
                                <option value="all">All</option>
                                <option value="cash">Cash</option>
                                <option value="mpesa">M-Pesa</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="block text-[12px] font-medium text-slate-600">Payment status</label>
                            <select
                                value={filters.paymentStatus}
                                onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value as FilterState['paymentStatus'], page: 1 }))}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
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
                                value={filters.saleStatus}
                                onChange={(e) => setFilters((f) => ({ ...f, saleStatus: e.target.value as FilterState['saleStatus'], page: 1 }))}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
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
                                value={filters.cashierId}
                                onChange={(e) => setFilters((f) => ({ ...f, cashierId: e.target.value, page: 1 }))}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                            >
                                <option value="all">All cashiers</option>
                                {cashiers.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="block text-[12px] font-medium text-slate-600">Refund status</label>
                            <select
                                value={filters.refundStatus}
                                onChange={(e) => setFilters((f) => ({ ...f, refundStatus: e.target.value as FilterState['refundStatus'], page: 1 }))}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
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

                {error && <Banner kind="error" message={error} />}

                {loading && !data ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="h-[92px] bg-white border border-slate-200 rounded animate-pulse" />
                        ))}
                    </div>
                ) : stats ? (
                    <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                            <KpiCard label="Completed" value={num(stats.completedCount)} hint="Transactions" icon={FiCheckCircle} />
                            <KpiCard label="Revenue" value={money(stats.totalRevenue)} hint="Completed sales" icon={FiDollarSign} />
                            <KpiCard label="Pending" value={money(stats.pendingAmount)} hint={`${num(stats.pendingCount)} awaiting`} icon={FiClock} />
                            <KpiCard label="Failed / cancelled" value={num(stats.failedCount)} hint="Transactions" icon={FiXCircle} />
                            <KpiCard label="Refunded count" value={num(stats.refundedCount)} hint="Transactions" icon={FiRotateCcw} />
                            <KpiCard label="Refunded amount" value={money(stats.refundedAmount)} hint="Total refunds" icon={FiCreditCard} />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                            <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-2">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-[13px] font-semibold text-slate-800">Revenue over time</h3>
                                    <span className="text-[12px] text-slate-500">{rangeLabel}</span>
                                </div>
                                <RevenueChart series={series} loading={loading} />
                            </div>
                            <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                                <h3 className="text-[13px] font-semibold text-slate-800">Payment mix</h3>
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[13px]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-sm bg-blue-950" />
                                            <span className="text-slate-600">Cash</span>
                                        </span>
                                        <span className="font-mono font-semibold text-slate-900">{money(stats.cashRevenue)}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[13px]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                                            <span className="text-slate-600">M-Pesa</span>
                                        </span>
                                        <span className="font-mono font-semibold text-slate-900">{money(stats.mpesaRevenue)}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[13px] pt-1 border-t border-slate-100">
                                        <span className="text-slate-500">Total revenue</span>
                                        <span className="font-mono font-semibold text-slate-900">{money(stats.totalRevenue)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded overflow-hidden">
                            <div className="px-2 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <FiList className="w-3.5 h-3.5 text-blue-950" />
                                    <span className="text-[13px] font-medium text-slate-700">Transactions</span>
                                    <span className="text-[12px] text-slate-500">
                                        {num(total)} record{total === 1 ? '' : 's'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleSortToggle}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium"
                                    >
                                        {filters.sort === 'recent' ? <FiTrendingDown className="w-3.5 h-3.5" /> : <FiTrendingUp className="w-3.5 h-3.5" />}
                                        {filters.sort === 'recent' ? 'Newest first' : 'Oldest first'}
                                    </button>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-[13px] min-w-[1080px]">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                            <th className="py-2 px-2 font-medium">Receipt</th>
                                            <th className="py-2 px-2 font-medium">Date & time</th>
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
                                        {items.length === 0 ? (
                                            <tr>
                                                <td colSpan={9} className="py-8 text-center text-slate-400 text-[13px]">
                                                    No POS transactions match these filters.
                                                </td>
                                            </tr>
                                        ) : (
                                            items.map((tx) => (
                                                <tr key={tx.id} className="hover:bg-slate-50">
                                                    <td className="py-2 px-2 font-mono font-medium text-blue-950 whitespace-nowrap">{tx.receiptNumber}</td>
                                                    <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{fmtDateTime(tx.createdAt)}</td>
                                                    <td className="py-2 px-2 min-w-0">
                                                        <p className="text-[13px] text-slate-900 truncate max-w-[160px]">
                                                            {tx.customerName || 'Walk-in Customer'}
                                                        </p>
                                                        {tx.customerPhone && (
                                                            <p className="text-[11px] text-slate-400 font-mono truncate max-w-[160px]">{tx.customerPhone}</p>
                                                        )}
                                                    </td>
                                                    <td className="py-2 px-2 text-right font-mono text-slate-700">{tx.itemsCount}</td>
                                                    <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">{money(tx.total)}</td>
                                                    <td className="py-2 px-2">
                                                        <div className="flex flex-col gap-1">
                                                            <span className="text-[12px] text-slate-600">{PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}</span>
                                                            {tx.paymentReference && (
                                                                <span className="text-[11px] text-slate-400 font-mono truncate max-w-[110px]">{tx.paymentReference}</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <div className="flex flex-col gap-1">
                                                            <StatusPill kind="sale" status={tx.saleStatus} />
                                                            <StatusPill kind="payment" status={tx.paymentStatus} />
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2 text-slate-600 truncate max-w-[120px]">{tx.cashierName}</td>
                                                    <td className="py-2 px-2 text-right">
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => void openDetail(tx.id)}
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
                                    Page {filters.page} of {totalPages} · {num(total)} total
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                                        disabled={filters.page <= 1}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
                                    >
                                        <FiChevronLeft className="w-3.5 h-3.5" />
                                        Prev
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFilters((f) => ({ ...f, page: Math.min(totalPages, f.page + 1) }))}
                                        disabled={filters.page >= totalPages}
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

                {detailOpen && (
                    <div className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-sm flex justify-end">
                        <div className="bg-white w-full max-w-xl h-full overflow-y-auto p-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="min-w-0">
                                    <h2 className="text-[13px] font-semibold text-slate-900 truncate">Transaction details</h2>
                                    {selectedTx && (
                                        <p className="text-[12px] text-slate-500 font-mono truncate">{selectedTx.receiptNumber}</p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDetailOpen(false);
                                        setSelectedTx(null);
                                        setDetailError(null);
                                    }}
                                    className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                    aria-label="Close details"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            </div>

                            {detailError && <Banner kind="error" message={detailError} />}

                            {detailLoading ? (
                                <div className="space-y-2">
                                    <div className="h-24 bg-slate-100 rounded animate-pulse" />
                                    <div className="h-40 bg-slate-100 rounded animate-pulse" />
                                    <div className="h-32 bg-slate-100 rounded animate-pulse" />
                                </div>
                            ) : selectedTx ? (
                                <>
                                    <div className="bg-white border border-slate-200 rounded p-2 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <p className="text-[12px] text-slate-500">Receipt</p>
                                                <p className="text-[13px] font-semibold text-slate-900 font-mono">{selectedTx.receiptNumber}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[12px] text-slate-500">Date</p>
                                                <p className="text-[13px] text-slate-900">{fmtDateTime(selectedTx.createdAt)}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 pt-1">
                                            <div className="bg-slate-50 border border-slate-200 rounded p-2">
                                                <p className="text-[11px] text-slate-500">Cashier</p>
                                                <p className="text-[13px] font-medium text-slate-900 truncate">{selectedTx.cashierName}</p>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded p-2">
                                                <p className="text-[11px] text-slate-500">Customer</p>
                                                <p className="text-[13px] font-medium text-slate-900 truncate">
                                                    {selectedTx.customerName || 'Walk-in Customer'}
                                                </p>
                                                {selectedTx.customerPhone && (
                                                    <p className="text-[11px] text-slate-500 font-mono truncate">{selectedTx.customerPhone}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                                        <h3 className="text-[12px] font-semibold text-slate-900">Items</h3>
                                        <div className="space-y-2">
                                            {selectedTx.items.map((it) => (
                                                <div key={it.id} className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded p-2">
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
                                                        <p className="text-[13px] font-medium text-slate-900 truncate">{it.name}</p>
                                                        <p className="text-[11px] text-slate-500 font-mono truncate">{it.sku}</p>
                                                        <p className="text-[11px] text-slate-500">
                                                            {it.quantity} × {money(it.unitPrice)}
                                                            {it.returnedQuantity > 0 ? ` · ${it.returnedQuantity} returned` : ''}
                                                        </p>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <p className="text-[13px] font-semibold text-slate-900 font-mono">{money(it.subtotal)}</p>
                                                        {it.discount > 0 && (
                                                            <p className="text-[11px] text-rose-600 font-mono">-{money(it.discount)}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="space-y-1 pt-1 border-t border-slate-100 text-[13px]">
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">Subtotal</span>
                                                <span className="text-slate-900 font-mono">{money(selectedTx.subtotal)}</span>
                                            </div>
                                            {selectedTx.itemDiscounts > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Item discounts</span>
                                                    <span className="text-rose-600 font-mono">-{money(selectedTx.itemDiscounts)}</span>
                                                </div>
                                            )}
                                            {selectedTx.wholeDiscount > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Discount</span>
                                                    <span className="text-rose-600 font-mono">-{money(selectedTx.wholeDiscount)}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between pt-1 border-t border-slate-100">
                                                <span className="text-slate-900 font-semibold">Total</span>
                                                <span className="text-slate-900 font-semibold font-mono">{money(selectedTx.total)}</span>
                                            </div>
                                            {selectedTx.refundedAmount > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Refunded</span>
                                                    <span className="text-rose-600 font-mono">-{money(selectedTx.refundedAmount)}</span>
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
                                                    {PAYMENT_METHOD_LABELS[selectedTx.paymentMethod] ?? selectedTx.paymentMethod}
                                                </p>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                                                <p className="text-[11px] text-slate-500">Status</p>
                                                <StatusPill kind="payment" status={selectedTx.paymentStatus} />
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                                                <p className="text-[11px] text-slate-500">Reference</p>
                                                <p className="text-[13px] font-mono text-slate-900 truncate">
                                                    {selectedTx.paymentReference || '—'}
                                                </p>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded p-2 min-w-0">
                                                <p className="text-[11px] text-slate-500">Verified</p>
                                                <p className={`text-[13px] font-medium ${selectedTx.mpesaVerified === true
                                                    ? 'text-emerald-600'
                                                    : selectedTx.mpesaVerified === false
                                                        ? 'text-rose-600'
                                                        : 'text-slate-500'
                                                    }`}>
                                                    {selectedTx.mpesaVerified === true ? 'Yes' : selectedTx.mpesaVerified === false ? 'No' : '—'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                                        <h3 className="text-[12px] font-semibold text-slate-900">Sale status</h3>
                                        <StatusPill kind="sale" status={selectedTx.saleStatus} />
                                        {selectedTx.notes && (
                                            <div className="bg-amber-50 border border-amber-200 rounded p-2">
                                                <p className="text-[11px] text-amber-700 font-medium">Notes</p>
                                                <p className="text-[12px] text-amber-900 whitespace-pre-wrap">{selectedTx.notes}</p>
                                            </div>
                                        )}
                                        {selectedTx.refunds.length > 0 && (
                                            <div className="space-y-2 pt-1 border-t border-slate-100">
                                                <p className="text-[12px] font-medium text-slate-700">Returns & refunds</p>
                                                {selectedTx.refunds.map((r) => (
                                                    <div key={r.id} className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-[12px] font-medium text-slate-900 truncate">{r.reason}</span>
                                                            <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${r.status === 'processed' || r.status === 'approved'
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                                                : r.status === 'pending'
                                                                    ? 'bg-amber-50 text-amber-700 border-amber-100'
                                                                    : r.status === 'rejected'
                                                                        ? 'bg-rose-50 text-rose-700 border-rose-100'
                                                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                                                }`}>
                                                                {r.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500">
                                                            {fmtDateTime(r.createdAt)} · Refund {money(r.refundAmount)} via {r.refundMethod}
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
                                        <h3 className="text-[12px] font-semibold text-slate-900">Receipt, Sticker & QR</h3>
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
                                                onClick={() => triggerPrint(selectedTx, 'receipt')}
                                                disabled={printBusy}
                                                className="inline-flex items-center justify-center gap-1.5 px-2 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                                            >
                                                <FiPrinter className="w-3.5 h-3.5" />
                                                Receipt
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => triggerPrint(selectedTx, 'sticker')}
                                                disabled={printBusy}
                                                className="inline-flex items-center justify-center gap-1.5 px-2 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                                            >
                                                <FiTag className="w-3.5 h-3.5" />
                                                Sticker
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleShareWhatsApp(selectedTx)}
                                                disabled={!selectedTx.customerPhone}
                                                className="inline-flex items-center justify-center gap-1.5 px-2 py-3 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-medium disabled:opacity-50"
                                            >
                                                <FiShare2 className="w-3.5 h-3.5" />
                                                WhatsApp
                                            </button>
                                        </div>
                                    </div>

                                    {selectedTx.audit.length > 0 && (
                                        <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                                            <h3 className="text-[12px] font-semibold text-slate-900">Audit trail</h3>
                                            <ul className="space-y-1">
                                                {selectedTx.audit.map((a) => (
                                                    <li key={a.id} className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded p-2">
                                                        <FiActivity className="w-3.5 h-3.5 text-blue-950 mt-0.5 shrink-0" />
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-[12px] font-medium text-slate-900">{a.action}</p>
                                                            <p className="text-[11px] text-slate-500">
                                                                {a.actor} · {fmtRelative(a.at)}
                                                            </p>
                                                            {a.note && <p className="text-[11px] text-slate-500 truncate">{a.note}</p>}
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openReturn(selectedTx)}
                                            disabled={!canReturnTx(selectedTx)}
                                            className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                                        >
                                            <FiCornerDownLeft className="w-4 h-4" />
                                            Create Return
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDetailOpen(false);
                                                setSelectedTx(null);
                                            }}
                                            className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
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
                    <div className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2">
                        <div className="bg-white border border-slate-200 rounded max-w-2xl w-full max-h-[92vh] overflow-y-auto p-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="min-w-0">
                                    <h2 className="text-[13px] font-semibold text-slate-900">Return & refund</h2>
                                    <p className="text-[12px] text-slate-500 truncate font-mono">{returnTx.receiptNumber}</p>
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
                                        const sel = returnItems[it.id] || { qty: 0, condition: 'sellable', restock: true };
                                        const unitRefund = refundableUnitPrice(it);
                                        return (
                                            <div key={it.id} className="bg-white border border-slate-200 rounded p-2 space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="text-[13px] font-medium text-slate-900 truncate">{it.name}</p>
                                                        <p className="text-[11px] text-slate-500 font-mono truncate">
                                                            {it.sku} · {remaining} of {it.quantity} available
                                                        </p>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <p className="text-[13px] font-mono text-slate-900">{money(unitRefund)}</p>
                                                        {it.discount > 0 && (
                                                            <p className="text-[11px] text-slate-400 font-mono">was {money(it.unitPrice)}</p>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                    <div>
                                                        <label className="block text-[11px] font-medium text-slate-600 mb-1">Qty to return</label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={remaining}
                                                            value={sel.qty || ''}
                                                            onChange={(e) =>
                                                                setReturnItems((prev) => ({
                                                                    ...prev,
                                                                    [it.id]: { ...sel, qty: Math.max(0, Math.min(remaining, Number(e.target.value) || 0)) },
                                                                }))
                                                            }
                                                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[11px] font-medium text-slate-600 mb-1">Condition</label>
                                                        <select
                                                            value={sel.condition}
                                                            onChange={(e) =>
                                                                setReturnItems((prev) => ({
                                                                    ...prev,
                                                                    [it.id]: { ...sel, condition: e.target.value, restock: e.target.value === 'sellable' },
                                                                }))
                                                            }
                                                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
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
                                    className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 min-h-[72px]"
                                    placeholder="e.g. Customer changed mind, wrong item, defect"
                                />

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <div>
                                        <label className="block text-[12px] font-medium text-slate-600 mb-1">Refund method</label>
                                        <select
                                            value={returnRefundMethod}
                                            onChange={(e) => setReturnRefundMethod(e.target.value as 'cash' | 'mpesa')}
                                            className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                        >
                                            <option value="cash">Cash</option>
                                            <option value="mpesa">M-Pesa</option>
                                        </select>
                                    </div>
                                    {returnRefundMethod === 'mpesa' && (
                                        <div className="sm:col-span-2">
                                            <label className="block text-[12px] font-medium text-slate-600 mb-1">M-Pesa reference</label>
                                            <input
                                                type="text"
                                                value={returnRefundReference}
                                                onChange={(e) => setReturnRefundReference(e.target.value)}
                                                className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 font-mono"
                                                placeholder="e.g. QGH7Y3"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="bg-white border border-slate-200 rounded p-2 flex items-center justify-between">
                                <span className="text-[12px] text-slate-500">Refund amount</span>
                                <span className="text-[15px] font-semibold text-slate-900 font-mono">{money(returnTotal)}</span>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setReturnOpen(false);
                                        setReturnTx(null);
                                    }}
                                    className="px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={submitReturn}
                                    disabled={returnBusy || returnTotal <= 0}
                                    className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                                >
                                    {returnBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiRepeat className="w-4 h-4" />}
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

export default function PosTransactionsPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
                    <FiLoader className="w-4 h-4 animate-spin mr-2" />
                    Loading POS transactions…
                </div>
            }
        >
            <PosTransactionsContent />
        </Suspense>
    );
}