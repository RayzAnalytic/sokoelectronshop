'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
    FiAlertCircle,
    FiArrowLeft,
    FiCheckCircle,
    FiClock,
    FiFileText,
    FiLoader,
    FiPrinter,
    FiRefreshCw,
    FiSearch,
    FiShare2,
    FiTag,
    FiUser,
} from 'react-icons/fi';
import { QRCodeSVG } from '@/components/admin/QRScannerModal';
import { adminApi } from '@/lib/admin-api';
import { useOptionalSettings, getShopInfo, type ShopInfo } from '@/components/admin/_settings-context';

type PosTxSummary = {
    id: string;
    posSaleId: string | null;
    receiptNumber: string;
    orderNumber: string;
    createdAt: string;
    customerName: string | null;
    customerPhone: string | null;
    totalAmount: number;
    paymentMethod: string;
    paymentReference: string | null;
    paymentStatus: string;
    cashierName: string;
};

type ReceiptItem = {
    name: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
};

type ReceiptData = {
    receiptNumber: string;
    saleId: string;
    createdAt: string;
    cashierName: string;
    customerName: string | null;
    customerPhone: string | null;
    items: ReceiptItem[];
    subtotal: number;
    itemDiscounts: number;
    wholeDiscount: number;
    total: number;
    paymentMethod: string;
    mpesaReference: string | null;
};

type PrintMode = 'receipt' | 'sticker' | null;

const LABEL_WIDTH_MM = 80;
const LABEL_HEIGHT_MM = 100;

function money(v: number): string {
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 0,
    }).format(v || 0);
}

function ts(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function dateShort(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function toWaNumber(raw?: string | null): string {
    if (!raw) return '';
    return raw.replace(/[^\d]/g, '').replace(/^0/, '254');
}

function PrintStyles({ mode, widthMm = LABEL_WIDTH_MM, heightMm = LABEL_HEIGHT_MM }: { mode: PrintMode; widthMm?: number; heightMm?: number }) {
    const pageSize = mode === 'receipt' ? `${widthMm}mm auto` : `${widthMm}mm ${heightMm}mm`;
    return (
        <style jsx global>{`
            .thermal-page { display: none; }
            @media print {
                html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
                body * { visibility: hidden !important; }
                .no-print { display: none !important; }
                .thermal-page, .thermal-page * { visibility: visible !important; }
                .thermal-page { display: block !important; position: static !important; width: auto !important; height: auto !important; background: #ffffff; }
                .thermal-sticker {
                    width: ${widthMm}mm;
                    height: ${heightMm}mm;
                    padding: 3mm 4mm;
                    box-sizing: border-box;
                    page-break-after: always;
                    break-after: page;
                    display: flex;
                    flex-direction: column;
                    color: #000000;
                    background: #ffffff;
                    font-family: 'Courier New', ui-monospace, monospace;
                    overflow: hidden;
                }
                .thermal-receipt {
                    width: ${widthMm}mm;
                    padding: 3mm 4mm;
                    box-sizing: border-box;
                    display: flex;
                    flex-direction: column;
                    color: #000000;
                    background: #ffffff;
                    font-family: 'Courier New', ui-monospace, monospace;
                }
                .thermal-divider { border-top: 1pt dashed #000000; margin: 1.5mm 0; }
                .thermal-header { text-align: center; }
                .thermal-header-title { font-size: 12pt; font-weight: 700; letter-spacing: 0.5px; }
                .thermal-header-sub { font-size: 8pt; margin-top: 0.5mm; }
                .thermal-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 2mm; padding: 0.5mm 0; font-size: 8.5pt; }
                .thermal-label { font-weight: 700; flex-shrink: 0; }
                .thermal-value { text-align: right; word-break: break-word; }
                .thermal-value-mono { font-weight: 700; letter-spacing: 0.5px; }
                .thermal-total-row { display: flex; justify-content: space-between; align-items: baseline; padding: 1mm 0; font-size: 10pt; font-weight: 700; border-top: 1pt solid #000000; margin-top: 1mm; }
                .thermal-products { font-size: 8pt; }
                .thermal-product-item { display: flex; justify-content: space-between; align-items: flex-start; gap: 2mm; padding: 0.6mm 0; border-bottom: 0.5pt dotted #000000; }
                .thermal-product-item:last-child { border-bottom: none; }
                .thermal-product-name { flex: 1; word-break: break-word; }
                .thermal-product-qty { flex-shrink: 0; font-weight: 700; }
                .thermal-qr { display: flex; flex-direction: column; align-items: center; padding: 1.5mm 0; }
                .thermal-footer { font-size: 7.5pt; line-height: 1.5; margin-top: 0.5mm; }
                @page { size: ${pageSize}; margin: 0; }
            }
        `}</style>
    );
}

function ThermalSticker({ receipt, qrValue, shop }: { receipt: ReceiptData; qrValue: string; shop: ShopInfo }) {
    const totalUnits = receipt.items.reduce((s, it) => s + it.quantity, 0);
    return (
        <div className="thermal-sticker">
            <div className="thermal-header">
                <div className="thermal-header-title">{shop.displayName}</div>
                <div className="thermal-header-sub">{shop.address} · {shop.phone}</div>
                <div className="thermal-header-sub">Official Warranty Sticker</div>
            </div>
            <div className="thermal-divider" />
            <div>
                <div className="thermal-row"><span className="thermal-label">RECEIPT:</span><span className="thermal-value thermal-value-mono">#{receipt.receiptNumber}</span></div>
                <div className="thermal-row"><span className="thermal-label">CUSTOMER:</span><span className="thermal-value">{receipt.customerName || 'Walk-in'}</span></div>
                <div className="thermal-row"><span className="thermal-label">DATE BOUGHT:</span><span className="thermal-value">{dateShort(receipt.createdAt)}</span></div>
                <div className="thermal-row"><span className="thermal-label">TOTAL:</span><span className="thermal-value thermal-value-mono">{money(receipt.total)}</span></div>
            </div>
            <div className="thermal-divider" />
            <div>
                <div className="thermal-row"><span className="thermal-label">PRODUCTS ({totalUnits}):</span><span className="thermal-value" /></div>
                <div className="thermal-products">
                    {receipt.items.map((item, idx) => (
                        <div key={idx} className="thermal-product-item">
                            <span className="thermal-product-name">{item.name}{item.sku ? ` · ${item.sku}` : ''}</span>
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
                <div><strong>WARRANTY:</strong> {shop.warranty}</div>
                <div><strong>SECURITY:</strong> {shop.security}</div>
                <div><strong>SUPPORT:</strong> {shop.email}</div>
            </div>
        </div>
    );
}

function ThermalReceipt({ receipt, qrValue, shop, footerNote }: { receipt: ReceiptData; qrValue: string; shop: ShopInfo; footerNote?: string }) {
    return (
        <div className="thermal-receipt">
            <div className="thermal-header">
                <div className="thermal-header-title">{shop.displayName}</div>
                <div className="thermal-header-sub">{shop.address}</div>
                <div className="thermal-header-sub">{shop.phone} · PIN: {shop.vatPin}</div>
            </div>
            <div className="thermal-divider" />
            <div>
                <div className="thermal-row"><span className="thermal-label">RECEIPT:</span><span className="thermal-value thermal-value-mono">#{receipt.receiptNumber}</span></div>
                <div className="thermal-row"><span className="thermal-label">DATE:</span><span className="thermal-value">{ts(receipt.createdAt)}</span></div>
                <div className="thermal-row"><span className="thermal-label">CASHIER:</span><span className="thermal-value">{receipt.cashierName}</span></div>
                {receipt.customerName && (
                    <div className="thermal-row"><span className="thermal-label">CUSTOMER:</span><span className="thermal-value">{receipt.customerName}{receipt.customerPhone ? ` · ${receipt.customerPhone}` : ''}</span></div>
                )}
            </div>
            <div className="thermal-divider" />
            <div className="thermal-products">
                {receipt.items.map((item, idx) => (
                    <div key={idx} className="thermal-product-item">
                        <span className="thermal-product-name">
                            {item.name}
                            <div style={{ fontSize: '7pt' }}>{item.quantity} × {money(item.unitPrice)}{item.sku ? ` · ${item.sku}` : ''}</div>
                        </span>
                        <span className="thermal-product-qty">{money(item.subtotal)}</span>
                    </div>
                ))}
            </div>
            <div className="thermal-divider" />
            <div>
                <div className="thermal-row"><span>Subtotal</span><span className="thermal-value">{money(receipt.subtotal)}</span></div>
                {receipt.itemDiscounts > 0 && <div className="thermal-row"><span>Item discounts</span><span className="thermal-value">-{money(receipt.itemDiscounts)}</span></div>}
                {receipt.wholeDiscount > 0 && <div className="thermal-row"><span>Discount</span><span className="thermal-value">-{money(receipt.wholeDiscount)}</span></div>}
                <div className="thermal-total-row"><span>TOTAL</span><span>{money(receipt.total)}</span></div>
                <div className="thermal-row"><span className="thermal-label">PAYMENT:</span><span className="thermal-value">{receipt.paymentMethod}</span></div>
                {receipt.mpesaReference && <div className="thermal-row"><span className="thermal-label">M-PESA REF:</span><span className="thermal-value thermal-value-mono">{receipt.mpesaReference}</span></div>}
            </div>
            <div className="thermal-divider" />
            <div className="thermal-qr">
                <QRCodeSVG value={qrValue} size={110} level="M" bgColor="#ffffff" fgColor="#000000" />
                <div className="thermal-header-sub" style={{ marginTop: '1mm' }}>Scan to verify transaction</div>
            </div>
            <div className="thermal-divider" />
            <div className="thermal-footer" style={{ textAlign: 'center' }}>
                <div>{footerNote || shop.warranty}</div>
                <div>Thank you for shopping with {shop.name}!</div>
                <div>{shop.website} · {shop.email}</div>
            </div>
        </div>
    );
}

function PosReceiptsAreaContent() {
    const searchParams = useSearchParams();
    const initialReceipt = searchParams.get('receipt') || '';
    const settingsCtx = useOptionalSettings();

    const [posConfig, setPosConfig] = useState<{
        labelWidth: number;
        labelHeight: number;
        receiptFooter: string;
        shopName: string;
        shopAddress: string;
        shopPhone: string;
        shopEmail: string;
    } | null>(null);

    const [search, setSearch] = useState(initialReceipt);
    const [sales, setSales] = useState<PosTxSummary[]>([]);
    const [listLoading, setListLoading] = useState(true);
    const [listError, setListError] = useState('');

    const [selectedRef, setSelectedRef] = useState<string>(initialReceipt);
    const [receipt, setReceipt] = useState<ReceiptData | null>(null);
    const [receiptLoading, setReceiptLoading] = useState(false);
    const [receiptError, setReceiptError] = useState('');

    const [previewMode, setPreviewMode] = useState<'receipt' | 'sticker'>('receipt');
    const [printMode, setPrintMode] = useState<PrintMode>(null);
    const [printBusy, setPrintBusy] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        window.setTimeout(() => setToast(null), 2600);
    }, []);

    useEffect(() => {
        adminApi.pos.management.get()
            .then((res: any) => {
                if (!res) return;
                setPosConfig({
                    labelWidth: res.device?.labelWidth || LABEL_WIDTH_MM,
                    labelHeight: res.device?.labelHeight || LABEL_HEIGHT_MM,
                    receiptFooter: res.receipt?.footer || '',
                    shopName: res.receipt?.shopName || '',
                    shopAddress: res.receipt?.shopAddress || '',
                    shopPhone: res.receipt?.shopPhone || '',
                    shopEmail: res.receipt?.shopEmail || '',
                });
            })
            .catch(() => {});
    }, []);

    const shop = useMemo<ShopInfo>(() => {
        const base = getShopInfo(settingsCtx?.settings);
        if (!posConfig) return base;
        const name = posConfig.shopName.trim() || base.name;
        return {
            ...base,
            name,
            displayName: name.toUpperCase(),
            address: posConfig.shopAddress.trim() || base.address,
            phone: posConfig.shopPhone.trim() || base.phone,
            email: posConfig.shopEmail.trim() || base.email,
        };
    }, [settingsCtx?.settings, posConfig]);

    const loadSales = useCallback(async (signal?: AbortSignal) => {
        setListLoading(true);
        setListError('');
        try {
            const res = await adminApi.pos.transactions.list(
                { page: 1, pageSize: 30, ...(search.trim() ? { search: search.trim() } : {}) },
                signal,
            );
            const items: PosTxSummary[] = Array.isArray(res?.items) ? res.items : [];
            setSales(items);
            setSelectedRef((prev) => prev || (items[0]?.receiptNumber ?? ''));
        } catch (err) {
            if ((err as { name?: string })?.name === 'AbortError') return;
            setListError('Could not load POS sales.');
        } finally {
            setListLoading(false);
        }
    }, [search]);

    useEffect(() => {
        const c = new AbortController();
        const t = window.setTimeout(() => void loadSales(c.signal), 250);
        return () => {
            window.clearTimeout(t);
            c.abort();
        };
    }, [loadSales]);

    useEffect(() => {
        if (!selectedRef) {
            setReceipt(null);
            return;
        }
        const c = new AbortController();
        setReceiptLoading(true);
        setReceiptError('');
        adminApi.pos.transactions.getReceipt(selectedRef, c.signal)
            .then((res) => setReceipt(res?.receiptData ?? null))
            .catch((err) => {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setReceipt(null);
                setReceiptError('Could not load receipt details.');
            })
            .finally(() => setReceiptLoading(false));
        return () => c.abort();
    }, [selectedRef]);

    const receiptUrl = useMemo(() => {
        if (!receipt || typeof window === 'undefined') return '';
        return `${window.location.origin}/admin/pos/receipts?receipt=${encodeURIComponent(receipt.receiptNumber)}`;
    }, [receipt]);

    const stickerQrValue = useMemo(() => {
        if (!receipt) return '';
        return JSON.stringify({
            ref: receipt.receiptNumber,
            saleId: receipt.saleId,
            items: receipt.items.map((i) => ({ name: i.name, sku: i.sku, qty: i.quantity })),
            total: receipt.total,
            verify: receiptUrl || `https://${shop.website}/verify/${receipt.receiptNumber}`,
        });
    }, [receipt, receiptUrl, shop.website]);

    const triggerPrint = useCallback((mode: Exclude<PrintMode, null>) => {
        if (!receipt || printBusy) return;
        setPrintBusy(true);
        setPrintMode(mode);
        adminApi.pos.transactions.reprint(receipt.receiptNumber).catch(() => {});
    }, [printBusy, receipt]);

    useEffect(() => {
        if (!printMode || !receipt) return;
        let cancelled = false;
        const activeMode = printMode;
        const timer = window.setTimeout(() => {
            if (!cancelled) window.print();
        }, 250);
        const onAfterPrint = () => {
            if (cancelled) return;
            setPrintMode(null);
            setPrintBusy(false);
            showToast(activeMode === 'sticker' ? 'Warranty sticker printed' : 'Receipt printed');
        };
        window.addEventListener('afterprint', onAfterPrint);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            window.removeEventListener('afterprint', onAfterPrint);
        };
    }, [printMode, receipt, showToast]);

    const handleShareWhatsApp = useCallback(() => {
        if (!receipt) return;
        const phone = toWaNumber(receipt.customerPhone);
        const lines = [
            `*${shop.name}* — POS Receipt`,
            `Receipt: #${receipt.receiptNumber}`,
            `Date: ${ts(receipt.createdAt)}`,
            '',
            ...receipt.items.map((i) => `• ${i.quantity} × ${i.name} — ${money(i.subtotal)}`),
            '',
            `*Total: ${money(receipt.total)}*`,
            `Payment: ${receipt.paymentMethod}`,
            receipt.mpesaReference ? `M-Pesa Ref: ${receipt.mpesaReference}` : '',
            '',
            `Support: ${shop.phone}`,
        ].filter(Boolean).join('\n');
        const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(lines)}` : `https://wa.me/?text=${encodeURIComponent(lines)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    }, [receipt, shop.name, shop.phone]);

    return (
        <>
            <PrintStyles mode={printMode} widthMm={posConfig?.labelWidth} heightMm={posConfig?.labelHeight} />

            {printMode && receipt && (
                <div className="thermal-page">
                    {printMode === 'sticker' ? (
                        <ThermalSticker receipt={receipt} qrValue={stickerQrValue} shop={shop} />
                    ) : (
                        <ThermalReceipt receipt={receipt} qrValue={receiptUrl || stickerQrValue} shop={shop} footerNote={posConfig?.receiptFooter} />
                    )}
                </div>
            )}

            <div className="space-y-2 no-print">
                {toast && (
                    <div className="fixed bottom-3 right-3 z-[110] bg-slate-900 text-white px-3 py-2 rounded shadow-lg flex items-center gap-2 text-[13px]">
                        <FiCheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{toast}</span>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Link href="/admin/pos" className="p-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
                            <FiArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <h1 className="text-[15px] font-semibold text-slate-900">Receipts &amp; Print Area</h1>
                            <p className="text-[12px] text-slate-500">Preview and reprint POS receipts and warranty stickers with full shop details.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadSales()}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                    >
                        <FiRefreshCw className={`w-4 h-4 ${listLoading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                    <div className="lg:col-span-4 bg-white border border-slate-200 rounded p-2 space-y-2">
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search receipt #, customer, phone, M-Pesa…"
                                className="w-full bg-white border border-slate-200 rounded pl-9 pr-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-950"
                            />
                        </div>

                        {listLoading ? (
                            <div className="py-8 flex items-center justify-center text-[13px] text-slate-500">
                                <FiLoader className="w-4 h-4 animate-spin mr-2" /> Loading receipts…
                            </div>
                        ) : listError ? (
                            <div className="p-2 text-[13px] text-rose-600 flex items-center gap-2">
                                <FiAlertCircle className="w-4 h-4" /> {listError}
                            </div>
                        ) : sales.length === 0 ? (
                            <div className="py-8 text-center text-[13px] text-slate-500">No POS receipts found.</div>
                        ) : (
                            <div className="divide-y divide-slate-100 max-h-[650px] overflow-y-auto">
                                {sales.map((s) => {
                                    const active = selectedRef === s.receiptNumber;
                                    return (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => setSelectedRef(s.receiptNumber)}
                                            className={`w-full text-left p-2 transition ${active ? 'bg-blue-50/70' : 'hover:bg-slate-50'}`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[13px] font-mono font-semibold text-slate-900">#{s.receiptNumber}</span>
                                                <span className="text-[13px] font-semibold text-slate-900">{money(s.totalAmount)}</span>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 text-[12px] text-slate-500 mt-0.5">
                                                <span className="truncate">{s.customerName || 'Walk-in Customer'}</span>
                                                <span className="shrink-0">{s.paymentMethod}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                                                <FiClock className="w-3 h-3" />
                                                <span>{ts(s.createdAt)}</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-8 bg-white border border-slate-200 rounded p-3 space-y-3">
                        {!selectedRef ? (
                            <div className="py-16 text-center text-[13px] text-slate-500">
                                <FiFileText className="w-6 h-6 text-slate-300 mx-auto mb-1" />
                                Select a sale on the left to open the receipt &amp; sticker printing area.
                            </div>
                        ) : receiptLoading ? (
                            <div className="py-16 flex items-center justify-center text-[13px] text-slate-500">
                                <FiLoader className="w-4 h-4 animate-spin mr-2" /> Loading receipt…
                            </div>
                        ) : receiptError || !receipt ? (
                            <div className="py-12 text-center text-[13px] text-rose-600">
                                {receiptError || 'Receipt not found.'}
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                    <div className="inline-flex bg-slate-100 p-1 rounded">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewMode('receipt')}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[13px] font-medium transition ${previewMode === 'receipt' ? 'bg-white text-blue-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                                        >
                                            <FiFileText className="w-3.5 h-3.5" /> Receipt Area
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPreviewMode('sticker')}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[13px] font-medium transition ${previewMode === 'sticker' ? 'bg-white text-blue-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                                        >
                                            <FiTag className="w-3.5 h-3.5" /> Warranty Sticker
                                        </button>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => triggerPrint('receipt')}
                                            disabled={printBusy}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                                        >
                                            <FiPrinter className="w-4 h-4" /> Print Receipt
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => triggerPrint('sticker')}
                                            disabled={printBusy}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-medium disabled:opacity-50"
                                        >
                                            <FiTag className="w-4 h-4" /> Print Sticker
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleShareWhatsApp}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium"
                                        >
                                            <FiShare2 className="w-4 h-4" /> WhatsApp
                                        </button>
                                    </div>
                                </div>

                                {previewMode === 'receipt' ? (
                                    <div className="max-w-2xl mx-auto border border-slate-200 rounded overflow-hidden">
                                        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 bg-white">
                                            <div className="flex items-center gap-3 min-w-0">
                                                {shop.logo ? (
                                                    <img src={shop.logo} alt={shop.name} className="w-11 h-11 rounded object-contain shrink-0" />
                                                ) : (
                                                    <div className="w-10 h-10 rounded bg-blue-950 text-white flex items-center justify-center font-bold">{shop.name.charAt(0)}</div>
                                                )}
                                                <div className="min-w-0">
                                                    <h2 className="text-[15px] font-semibold text-slate-900 truncate">{shop.name}</h2>
                                                    <p className="text-[12px] text-slate-500 truncate">{shop.tagline}</p>
                                                    <p className="text-[11px] text-slate-400 truncate">{shop.address} · {shop.phone}</p>
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-[11px] uppercase text-slate-400 font-semibold">POS Receipt</p>
                                                <p className="text-[14px] font-mono font-semibold text-slate-900">#{receipt.receiptNumber}</p>
                                                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">Paid</span>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-slate-100 text-[13px]">
                                            <div className="p-3 border-b sm:border-b-0 sm:border-r border-slate-100">
                                                <p className="text-[11px] uppercase text-slate-400 font-semibold mb-1">Customer</p>
                                                <p className="font-semibold text-slate-900 flex items-center gap-1.5"><FiUser className="w-3.5 h-3.5 text-slate-400" /> {receipt.customerName || 'Walk-in Customer'}</p>
                                                {receipt.customerPhone && <p className="text-slate-600 font-mono text-[12px] mt-0.5">{receipt.customerPhone}</p>}
                                            </div>
                                            <div className="p-3 space-y-1">
                                                <p className="text-[11px] uppercase text-slate-400 font-semibold mb-1">Details</p>
                                                <div className="flex justify-between"><span className="text-slate-500">Date</span><span className="text-slate-900 font-medium">{ts(receipt.createdAt)}</span></div>
                                                <div className="flex justify-between"><span className="text-slate-500">Cashier</span><span className="text-slate-900 font-medium">{receipt.cashierName}</span></div>
                                                <div className="flex justify-between"><span className="text-slate-500">Payment</span><span className="text-slate-900 font-medium">{receipt.paymentMethod}</span></div>
                                                {receipt.mpesaReference && <div className="flex justify-between"><span className="text-slate-500">M-Pesa Ref</span><span className="text-blue-950 font-mono font-semibold">{receipt.mpesaReference}</span></div>}
                                            </div>
                                        </div>

                                        <div className="p-3 space-y-2">
                                            <p className="text-[11px] uppercase text-slate-400 font-semibold">Items Purchased</p>
                                            <ul className="space-y-1.5">
                                                {receipt.items.map((item, idx) => (
                                                    <li key={idx} className="flex items-center justify-between gap-2 p-2 rounded bg-slate-50 border border-slate-100 text-[13px]">
                                                        <div className="min-w-0">
                                                            <p className="font-medium text-slate-900 truncate">{item.name}</p>
                                                            <p className="text-[11px] text-slate-500 font-mono">{item.quantity} × {money(item.unitPrice)}{item.sku ? ` · ${item.sku}` : ''}</p>
                                                        </div>
                                                        <span className="font-semibold text-slate-900 font-mono shrink-0">{money(item.subtotal)}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div className="p-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-3 items-center">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 border border-slate-200 rounded bg-white">
                                                    <QRCodeSVG value={receiptUrl || stickerQrValue} size={84} level="M" bgColor="#ffffff" fgColor="#0f172a" />
                                                </div>
                                                <div className="text-[12px] text-slate-500 space-y-0.5">
                                                    <p className="font-semibold text-slate-800">Scan to verify</p>
                                                    <p>{shop.address}</p>
                                                    <p>VAT PIN: {shop.vatPin}</p>
                                                </div>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-100 rounded p-2.5 space-y-1 text-[13px]">
                                                <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="font-mono">{money(receipt.subtotal)}</span></div>
                                                {receipt.itemDiscounts > 0 && <div className="flex justify-between"><span className="text-slate-500">Item discounts</span><span className="text-rose-600 font-mono">-{money(receipt.itemDiscounts)}</span></div>}
                                                {receipt.wholeDiscount > 0 && <div className="flex justify-between"><span className="text-slate-500">Discount</span><span className="text-rose-600 font-mono">-{money(receipt.wholeDiscount)}</span></div>}
                                                <div className="flex justify-between pt-1 border-t border-slate-200 font-bold text-slate-900"><span>TOTAL</span><span className="font-mono">{money(receipt.total)}</span></div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 border-t border-slate-100 px-3 py-2 text-center text-[11px] text-slate-500 space-y-0.5">
                                            <p className="font-medium text-slate-700">Thank you for shopping with {shop.name}!</p>
                                            <p>{posConfig?.receiptFooter || shop.warranty}</p>
                                            <p className="font-mono text-[10px] text-slate-400">{shop.website} · {shop.email}</p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="max-w-sm mx-auto bg-white border border-dashed border-slate-300 rounded p-4 font-mono text-[12px] text-slate-900 space-y-2">
                                        <div className="text-center">
                                            <p className="text-[14px] font-bold">{shop.displayName}</p>
                                            <p className="text-[11px] text-slate-600">{shop.address} · {shop.phone}</p>
                                            <p className="text-[11px] font-semibold">Official Warranty Sticker</p>
                                        </div>
                                        <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
                                            <div className="flex justify-between"><span className="font-bold">RECEIPT:</span><span>#{receipt.receiptNumber}</span></div>
                                            <div className="flex justify-between"><span className="font-bold">CUSTOMER:</span><span>{receipt.customerName || 'Walk-in'}</span></div>
                                            <div className="flex justify-between"><span className="font-bold">DATE BOUGHT:</span><span>{dateShort(receipt.createdAt)}</span></div>
                                            <div className="flex justify-between"><span className="font-bold">TOTAL:</span><span>{money(receipt.total)}</span></div>
                                        </div>
                                        <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
                                            <p className="font-bold">PRODUCTS ({receipt.items.reduce((s, it) => s + it.quantity, 0)}):</p>
                                            {receipt.items.map((item, idx) => (
                                                <div key={idx} className="flex justify-between gap-2">
                                                    <span className="truncate">{item.name}{item.sku ? ` · ${item.sku}` : ''}</span>
                                                    <span className="font-bold shrink-0">×{item.quantity}</span>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="border-t border-dashed border-slate-300 pt-2 flex justify-center">
                                            <QRCodeSVG value={stickerQrValue} size={120} level="M" bgColor="#ffffff" fgColor="#000000" />
                                        </div>
                                        <div className="border-t border-dashed border-slate-300 pt-2 text-[10px] space-y-0.5">
                                            <p><strong>WARRANTY:</strong> {shop.warranty}</p>
                                            <p><strong>SECURITY:</strong> {shop.security}</p>
                                            <p><strong>SUPPORT:</strong> {shop.email}</p>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

export default function PosReceiptsPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
                    <FiLoader className="w-4 h-4 animate-spin mr-2" />
                    Loading POS receipts…
                </div>
            }
        >
            <PosReceiptsAreaContent />
        </Suspense>
    );
}
