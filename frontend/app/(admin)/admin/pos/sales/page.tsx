'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
    FiSearch,
    FiPlus,
    FiMinus,
    FiTrash2,
    FiUserPlus,
    FiPhone,
    FiDollarSign,
    FiCheckCircle,
    FiLoader,
    FiAlertCircle,
    FiPackage,
    FiRefreshCw,
    FiX,
    FiPrinter,
    FiShare2,
    FiShoppingCart,
    FiClock,
    FiTag,
    FiPercent,
    FiFileText,
    FiSave,
    FiRotateCcw,
    FiMonitor,
    FiHash,
    FiBriefcase,
    FiBox,
    FiCamera,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import { QRCodeSVG } from '@/components/admin/QRScannerModal';
import { adminApi } from '@/lib/admin-api';

const SHOP = {
    name: 'RazeStore',
    displayName: 'RAZESTORE KENYA',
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

type PosProduct = {
    id: string;
    name: string;
    sku: string;
    barcode: string | null;
    price: number;
    image: string | null;
    category: string | null;
    brand: string | null;
    stock: number;
};

type CartItem = {
    productId: string;
    name: string;
    sku: string;
    barcode: string | null;
    unitPrice: number;
    quantity: number;
    stock: number;
    image: string | null;
    itemDiscount: number;
};

type PosCustomer = {
    id: string;
    name: string;
    phone: string;
    email: string | null;
};

type CustomerMode = 'walkin' | 'search' | 'new';

type PaymentMethod = 'cash' | 'mpesa_stk' | 'mpesa_manual';

type PaymentState = 'idle' | 'pending' | 'success' | 'failed';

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

function money(v: number): string {
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 0,
    }).format(v);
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

function todayStr(): string {
    return new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
}

function toWaNumber(raw?: string | null): string {
    if (!raw) return '';
    return raw.replace(/[^\d]/g, '').replace(/^0/, '254');
}

function PrintStyles({ mode }: { mode: PrintMode }) {
    const pageSize =
        mode === 'receipt'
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

function PosThermalSticker({
    receipt,
    qrValue,
}: {
    receipt: ReceiptData;
    qrValue: string;
}) {
    const totalUnits = receipt.items.reduce((s, it) => s + it.quantity, 0);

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
                    <span className="thermal-value thermal-value-mono">#{receipt.receiptNumber}</span>
                </div>
                <div className="thermal-row">
                    <span className="thermal-label">CUSTOMER:</span>
                    <span className="thermal-value">{receipt.customerName || 'Walk-in'}</span>
                </div>
                <div className="thermal-row">
                    <span className="thermal-label">DATE BOUGHT:</span>
                    <span className="thermal-value">{dateShort(receipt.createdAt)}</span>
                </div>
                <div className="thermal-row">
                    <span className="thermal-label">TOTAL:</span>
                    <span className="thermal-value thermal-value-mono">{money(receipt.total)}</span>
                </div>
            </div>
            <div className="thermal-divider" />
            <div>
                <div className="thermal-row">
                    <span className="thermal-label">PRODUCTS ({totalUnits}):</span>
                    <span className="thermal-value" />
                </div>
                <div className="thermal-products">
                    {receipt.items.map((item, idx) => (
                        <div key={idx} className="thermal-product-item">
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

function PosThermalReceipt({
    receipt,
    qrValue,
}: {
    receipt: ReceiptData;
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
                    <span className="thermal-value thermal-value-mono">#{receipt.receiptNumber}</span>
                </div>
                <div className="thermal-row">
                    <span className="thermal-label">DATE:</span>
                    <span className="thermal-value">{ts(receipt.createdAt)}</span>
                </div>
                <div className="thermal-row">
                    <span className="thermal-label">CASHIER:</span>
                    <span className="thermal-value">{receipt.cashierName}</span>
                </div>
                {receipt.customerName && (
                    <div className="thermal-row">
                        <span className="thermal-label">CUSTOMER:</span>
                        <span className="thermal-value">
                            {receipt.customerName}
                            {receipt.customerPhone ? ` · ${receipt.customerPhone}` : ''}
                        </span>
                    </div>
                )}
            </div>
            <div className="thermal-divider" />
            <div className="thermal-products">
                {receipt.items.map((item, idx) => (
                    <div key={idx} className="thermal-product-item">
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
                    <span className="thermal-value">{money(receipt.subtotal)}</span>
                </div>
                {receipt.itemDiscounts > 0 && (
                    <div className="thermal-row">
                        <span>Item discounts</span>
                        <span className="thermal-value">-{money(receipt.itemDiscounts)}</span>
                    </div>
                )}
                {receipt.wholeDiscount > 0 && (
                    <div className="thermal-row">
                        <span>Discount</span>
                        <span className="thermal-value">-{money(receipt.wholeDiscount)}</span>
                    </div>
                )}
                <div className="thermal-total-row">
                    <span>TOTAL</span>
                    <span>{money(receipt.total)}</span>
                </div>
                <div className="thermal-row">
                    <span className="thermal-label">PAYMENT:</span>
                    <span className="thermal-value">{receipt.paymentMethod}</span>
                </div>
                {receipt.mpesaReference && (
                    <div className="thermal-row">
                        <span className="thermal-label">M-PESA REF:</span>
                        <span className="thermal-value thermal-value-mono">{receipt.mpesaReference}</span>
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

function SkeletonTile() {
    return <div className="h-24 bg-white border border-slate-200 rounded animate-pulse" />;
}

function Banner({ kind, message, onRetry }: { kind: 'error' | 'success' | 'info'; message: string; onRetry?: () => void }) {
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
            {onRetry && (
                <button
                    type="button"
                    onClick={onRetry}
                    className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium px-3 py-1.5 rounded text-[12px]"
                >
                    Retry
                </button>
            )}
        </div>
    );
}

function PosSalesContent() {
    const barcodeRef = useRef<HTMLInputElement | null>(null);
    const searchTimeout = useRef<number | null>(null);
    const pollTimer = useRef<number | null>(null);

    const [barcodeValue, setBarcodeValue] = useState('');
    const [barcodeBusy, setBarcodeBusy] = useState(false);
    const [barcodeError, setBarcodeError] = useState<string | null>(null);

    const [scanOpen, setScanOpen] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);
    const scanVideoRef = useRef<HTMLVideoElement | null>(null);
    const scanStreamRef = useRef<MediaStream | null>(null);
    const scanAnimRef = useRef<number | null>(null);
    const scanLockRef = useRef<boolean>(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<PosProduct[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [catalogueLoading, setCatalogueLoading] = useState(true);
    const [catalogue, setCatalogue] = useState<PosProduct[]>([]);

    const [cart, setCart] = useState<CartItem[]>([]);

    const [customerMode, setCustomerMode] = useState<CustomerMode>('walkin');
    const [customerQuery, setCustomerQuery] = useState('');
    const [customerResults, setCustomerResults] = useState<PosCustomer[]>([]);
    const [customerLoading, setCustomerLoading] = useState(false);
    const [customerError, setCustomerError] = useState<string | null>(null);
    const [selectedCustomer, setSelectedCustomer] = useState<PosCustomer | null>(null);
    const [newCustomerName, setNewCustomerName] = useState('');
    const [newCustomerPhone, setNewCustomerPhone] = useState('');
    const [newCustomerEmail, setNewCustomerEmail] = useState('');
    const [newCustomerBusy, setNewCustomerBusy] = useState(false);

    const [wholeDiscountInput, setWholeDiscountInput] = useState('');
    const [wholeDiscountType, setWholeDiscountType] = useState<'amount' | 'percent'>('amount');

    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
    const [paymentState, setPaymentState] = useState<PaymentState>('idle');
    const [paymentError, setPaymentError] = useState<string | null>(null);
    const [cashReceived, setCashReceived] = useState('');
    const [mpesaPhone, setMpesaPhone] = useState('');
    const [mpesaRef, setMpesaRef] = useState('');
    const [stkCheckoutId, setStkCheckoutId] = useState<string | null>(null);
    const [stkReceipt, setStkReceipt] = useState<string | null>(null);
    const [stkSecondsLeft, setStkSecondsLeft] = useState(0);

    const [isCompleting, setIsCompleting] = useState(false);
    const [completionError, setCompletionError] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<ReceiptData | null>(null);
    const [printMode, setPrintMode] = useState<PrintMode>(null);
    const [printBusy, setPrintBusy] = useState(false);

    const [showRegister, setShowRegister] = useState(false);
    const [reg, setReg] = useState({
        name: '',
        description: '',
        category: '',
        brand: '',
        sku: '',
        barcode: '',
        price: '',
        initialStock: '',
    });
    const [regBusy, setRegBusy] = useState(false);
    const [regError, setRegError] = useState<string | null>(null);

    const [cartPanelOpen, setCartPanelOpen] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        window.setTimeout(() => setToast(null), 2500);
    }, []);

    const focusBarcode = useCallback(() => {
        if (barcodeRef.current) {
            barcodeRef.current.focus();
            barcodeRef.current.select();
        }
    }, []);

    useEffect(() => {
        const el = barcodeRef.current;
        if (!el) return;
        const t = window.setTimeout(() => el.focus(), 150);
        return () => window.clearTimeout(t);
    }, []);

    const loadCatalogue = useCallback(async (signal?: AbortSignal) => {
        setCatalogueLoading(true);
        setSearchError(null);
        try {
            const res = await adminApi.pos.sales.searchProducts({ q: '', limit: 60 }, signal);
            setCatalogue((res.products ?? []) as PosProduct[]);
        } catch (err) {
            if ((err as { name?: string })?.name === 'AbortError') return;
            setSearchError('Could not load products.');
        } finally {
            setCatalogueLoading(false);
        }
    }, []);

    useEffect(() => {
        const c = new AbortController();
        void loadCatalogue(c.signal);
        return () => c.abort();
    }, [loadCatalogue]);

    useEffect(() => {
        if (searchTimeout.current) window.clearTimeout(searchTimeout.current);
        const q = searchQuery.trim();
        if (!q) {
            setSearchResults([]);
            setSearchLoading(false);
            return;
        }
        setSearchLoading(true);
        searchTimeout.current = window.setTimeout(async () => {
            try {
                const res = await adminApi.pos.sales.searchProducts({ q, limit: 40 });
                setSearchResults((res?.products ?? []) as PosProduct[]);
                setSearchError(null);
            } catch {
                setSearchError('Search failed.');
                setSearchResults([]);
            } finally {
                setSearchLoading(false);
            }
        }, 250);
        return () => {
            if (searchTimeout.current) window.clearTimeout(searchTimeout.current);
        };
    }, [searchQuery]);

    const addToCart = useCallback(
        (p: PosProduct) => {
            if (p.stock <= 0) {
                showToast(`${p.name} is out of stock.`);
                return;
            }
            setCart((prev) => {
                const existing = prev.find((it) => it.productId === p.id);
                if (existing) {
                    if (existing.quantity >= p.stock) {
                        showToast(`Only ${p.stock} units of ${p.name} available.`);
                        return prev;
                    }
                    return prev.map((it) =>
                        it.productId === p.id ? { ...it, quantity: it.quantity + 1 } : it,
                    );
                }
                return [
                    ...prev,
                    {
                        productId: p.id,
                        name: p.name,
                        sku: p.sku,
                        barcode: p.barcode,
                        unitPrice: p.price,
                        quantity: 1,
                        stock: p.stock,
                        image: p.image,
                        itemDiscount: 0,
                    },
                ];
            });
            focusBarcode();
        },
        [focusBarcode, showToast],
    );

    const lookupAndAdd = useCallback(
        async (code: string) => {
            const trimmed = code.trim();
            if (!trimmed) return;
            setBarcodeBusy(true);
            setBarcodeError(null);
            try {
                const res = await adminApi.pos.sales.lookupBarcode(trimmed);
                if (!res?.product) {
                    setBarcodeError(`No product found for barcode ${trimmed}.`);
                } else {
                    addToCart(res.product as PosProduct);
                }
            } catch {
                setBarcodeError(`Barcode ${trimmed} is not recognized.`);
            } finally {
                setBarcodeValue('');
                setBarcodeBusy(false);
                focusBarcode();
            }
        },
        [addToCart, focusBarcode],
    );

    const handleBarcodeSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            await lookupAndAdd(barcodeValue);
        },
        [barcodeValue, lookupAndAdd],
    );

    const stopScan = useCallback(() => {
        if (scanAnimRef.current) {
            cancelAnimationFrame(scanAnimRef.current);
            scanAnimRef.current = null;
        }
        if (scanStreamRef.current) {
            scanStreamRef.current.getTracks().forEach((t) => t.stop());
            scanStreamRef.current = null;
        }
        scanLockRef.current = false;
        setScanOpen(false);
        setScanError(null);
    }, []);

    const openScan = useCallback(() => {
        setScanError(null);
        scanLockRef.current = false;
        setScanOpen(true);
    }, []);

    useEffect(() => {
        if (!scanOpen) return;
        let cancelled = false;
        const init = async () => {
            try {
                const BarcodeDetectorApi = (window as unknown as {
                    BarcodeDetector?: new (opts: { formats: string[] }) => {
                        detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
                    };
                }).BarcodeDetector;
                if (!BarcodeDetectorApi) {
                    setScanError('Camera barcode scanning is not supported in this browser. Use a hardware scanner or type the code.');
                    return;
                }
                if (!navigator.mediaDevices?.getUserMedia) {
                    setScanError('Camera access is not available. Use a hardware scanner or type the code.');
                    return;
                }
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'environment' },
                    audio: false,
                });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                scanStreamRef.current = stream;
                if (scanVideoRef.current) {
                    scanVideoRef.current.srcObject = stream;
                    await scanVideoRef.current.play();
                }
                const detector = new BarcodeDetectorApi({
                    formats: ['code_128', 'ean_13', 'ean_8', 'qr_code', 'code_39', 'upc_a', 'upc_e', 'itf', 'codabar', 'data_matrix', 'pdf417', 'aztec'],
                });
                const tick = async () => {
                    if (cancelled || !scanVideoRef.current || !scanStreamRef.current) return;
                    if (scanLockRef.current) return;
                    try {
                        const results = await detector.detect(scanVideoRef.current);
                        if (results && results.length > 0 && results[0].rawValue) {
                            scanLockRef.current = true;
                            const code = results[0].rawValue;
                            stopScan();
                            await lookupAndAdd(code);
                            return;
                        }
                    } catch {
                    }
                    scanAnimRef.current = requestAnimationFrame(tick);
                };
                scanAnimRef.current = requestAnimationFrame(tick);
            } catch {
                if (!cancelled) {
                    setScanError('Could not access camera. Check permissions and try again.');
                }
            }
        };
        void init();
        return () => {
            cancelled = true;
            if (scanStreamRef.current) {
                scanStreamRef.current.getTracks().forEach((t) => t.stop());
                scanStreamRef.current = null;
            }
            if (scanAnimRef.current) {
                cancelAnimationFrame(scanAnimRef.current);
                scanAnimRef.current = null;
            }
        };
    }, [scanOpen, lookupAndAdd, stopScan]);

    const updateQty = useCallback(
        (productId: string, delta: number) => {
            setCart((prev) =>
                prev
                    .map((it) => {
                        if (it.productId !== productId) return it;
                        const next = Math.min(Math.max(0, it.quantity + delta), it.stock);
                        return { ...it, quantity: next };
                    })
                    .filter((it) => it.quantity > 0),
            );
        },
        [],
    );

    const setQty = useCallback((productId: string, qty: number) => {
        setCart((prev) =>
            prev
                .map((it) =>
                    it.productId === productId
                        ? { ...it, quantity: Math.min(Math.max(0, qty), it.stock) }
                        : it,
                )
                .filter((it) => it.quantity > 0),
        );
    }, []);

    const removeItem = useCallback((productId: string) => {
        setCart((prev) => prev.filter((it) => it.productId !== productId));
    }, []);

    const setItemDiscount = useCallback((productId: string, amount: number) => {
        setCart((prev) =>
            prev.map((it) =>
                it.productId === productId
                    ? { ...it, itemDiscount: Math.max(0, Math.min(amount, it.unitPrice * it.quantity)) }
                    : it,
            ),
        );
    }, []);

    const cartCount = cart.reduce((s, it) => s + it.quantity, 0);
    const cartSubtotal = cart.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    const itemDiscountTotal = cart.reduce((s, it) => s + it.itemDiscount, 0);
    const discountBase = Math.max(0, cartSubtotal - itemDiscountTotal);
    const wholeDiscount = useMemo(() => {
        const raw = Number(wholeDiscountInput);
        if (!Number.isFinite(raw) || raw <= 0) return 0;
        if (wholeDiscountType === 'percent') {
            return Math.min(discountBase, (discountBase * Math.min(100, raw)) / 100);
        }
        return Math.min(discountBase, raw);
    }, [discountBase, wholeDiscountInput, wholeDiscountType]);

    const finalTotal = Math.max(0, discountBase - wholeDiscount);
    const changeDue = useMemo(() => {
        const rec = Number(cashReceived);
        if (!Number.isFinite(rec)) return 0;
        return Math.max(0, rec - finalTotal);
    }, [cashReceived, finalTotal]);

    const resetSale = useCallback(() => {
        setCart([]);
        setSelectedCustomer(null);
        setCustomerMode('walkin');
        setCustomerQuery('');
        setCustomerResults([]);
        setWholeDiscountInput('');
        setWholeDiscountType('amount');
        setPaymentMethod('cash');
        setPaymentState('idle');
        setPaymentError(null);
        setCashReceived('');
        setMpesaPhone('');
        setMpesaRef('');
        setStkCheckoutId(null);
        setStkReceipt(null);
        setStkSecondsLeft(0);
        setCompletionError(null);
        setReceipt(null);
        setPrintMode(null);
        setPrintBusy(false);
        setBarcodeValue('');
        setBarcodeError(null);
        focusBarcode();
    }, [focusBarcode]);

    const handleCustomerSearch = useCallback(async () => {
        const q = customerQuery.trim();
        if (!q) return;
        setCustomerLoading(true);
        setCustomerError(null);
        try {
            const res = await adminApi.pos.sales.searchCustomers(q);
            setCustomerResults((res.customers ?? []) as PosCustomer[]);
        } catch {
            setCustomerError('Customer search failed.');
            setCustomerResults([]);
        } finally {
            setCustomerLoading(false);
        }
    }, [customerQuery]);

    const handleCreateCustomer = useCallback(async () => {
        if (!newCustomerName.trim()) {
            setCustomerError('Customer name is required.');
            return;
        }
        if (!newCustomerPhone.trim()) {
            setCustomerError('Customer phone is required.');
            return;
        }
        setNewCustomerBusy(true);
        setCustomerError(null);
        try {
            const res = await adminApi.pos.sales.createCustomer({
                name: newCustomerName.trim(),
                phone: newCustomerPhone.trim(),
                email: newCustomerEmail.trim() || null,
            });
            setSelectedCustomer(res.customer as PosCustomer);
            setCustomerMode('walkin');
            setNewCustomerName('');
            setNewCustomerPhone('');
            setNewCustomerEmail('');
        } catch {
            setCustomerError('Could not save customer.');
        } finally {
            setNewCustomerBusy(false);
        }
    }, [newCustomerEmail, newCustomerName, newCustomerPhone]);

    const handleRegisterProduct = useCallback(async () => {
        if (!reg.name.trim()) {
            setRegError('Product name is required.');
            return;
        }
        if (!reg.price || Number(reg.price) <= 0) {
            setRegError('A valid selling price is required.');
            return;
        }
        setRegBusy(true);
        setRegError(null);
        try {
            const payload: Record<string, unknown> = {
                name: reg.name.trim(),
                description: reg.description.trim() || undefined,
                category: reg.category.trim() || undefined,
                brand: reg.brand.trim() || undefined,
                sku: reg.sku.trim() || undefined,
                barcode: reg.barcode.trim() || undefined,
                price: Number(reg.price),
                initialStock: reg.initialStock ? Number(reg.initialStock) : 0,
            };
            const res = await adminApi.pos.sales.createProduct(payload);
            if (res?.product) {
                const created = res.product as PosProduct;
                showToast(`Added ${created.name} to catalogue.`);
                setCatalogue((prev) => [created, ...prev]);
                setShowRegister(false);
                setReg({ name: '', description: '', category: '', brand: '', sku: '', barcode: '', price: '', initialStock: '' });
            } else {
                setRegError('Could not save product.');
            }
        } catch {
            setRegError('Could not save product.');
        } finally {
            setRegBusy(false);
        }
    }, [reg, showToast]);

    const buildCompletePayload = useCallback(
        (extra: Record<string, unknown>) => ({
            channel: 'walk_in',
            customerId: selectedCustomer?.id ?? null,
            customer: selectedCustomer
                ? { id: selectedCustomer.id, name: selectedCustomer.name, phone: selectedCustomer.phone, email: selectedCustomer.email }
                : null,
            items: cart.map((it) => ({
                productId: it.productId,
                sku: it.sku,
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                discount: it.itemDiscount,
            })),
            subtotal: cartSubtotal,
            itemDiscounts: itemDiscountTotal,
            wholeDiscount,
            total: finalTotal,
            ...extra,
        }),
        [cart, cartSubtotal, finalTotal, itemDiscountTotal, selectedCustomer, wholeDiscount],
    );

    const completeSale = useCallback(
        async (paymentPayload: Record<string, unknown>) => {
            if (cart.length === 0) {
                setCompletionError('Cart is empty.');
                return;
            }
            setIsCompleting(true);
            setCompletionError(null);
            try {
                const res = await adminApi.pos.sales.completeSale(buildCompletePayload(paymentPayload));
                if (!res?.receipt) {
                    setCompletionError('Could not complete sale.');
                    return;
                }
                setReceipt(res.receipt as ReceiptData);
                setPaymentState('success');
                setCartPanelOpen(false);
                void loadCatalogue();
            } catch {
                setCompletionError('Could not complete sale. Please try again.');
            } finally {
                setIsCompleting(false);
            }
        },
        [buildCompletePayload, cart.length, loadCatalogue],
    );

    const handleCashComplete = useCallback(async () => {
        const rec = Number(cashReceived);
        if (!Number.isFinite(rec) || rec < finalTotal) {
            setPaymentError('Amount received is less than total.');
            return;
        }
        setPaymentState('pending');
        setPaymentError(null);
        await completeSale({
            method: 'cash',
            amountReceived: rec,
            change: changeDue,
        });
    }, [cashReceived, changeDue, completeSale, finalTotal]);

    const handleInitiateStk = useCallback(async () => {
        const phone = mpesaPhone.trim() || selectedCustomer?.phone?.trim() || '';
        if (!phone) {
            setPaymentError('Enter the customer M-Pesa phone number.');
            return;
        }
        setPaymentError(null);
        setPaymentState('pending');
        setStkSecondsLeft(90);
        try {
            const res = await adminApi.pos.sales.initiateStk({
                phone,
                amount: finalTotal,
                reference: `POS-${Date.now()}`,
            });
            if (!res?.checkoutRequestId) {
                setPaymentState('failed');
                setPaymentError('Could not initiate STK push.');
                return;
            }
            setStkCheckoutId(res.checkoutRequestId);
        } catch {
            setPaymentState('failed');
            setPaymentError('Could not initiate STK push.');
        }
    }, [finalTotal, mpesaPhone, selectedCustomer]);

    useEffect(() => {
        if (!stkCheckoutId) return;
        if (paymentState !== 'pending') return;
        const startedAt = Date.now();
        const tick = async () => {
            if (!stkCheckoutId) return;
            try {
                const res = await adminApi.pos.sales.checkStk(stkCheckoutId);
                if (res?.status === 'success') {
                    setStkReceipt(res.receipt ?? null);
                    setPaymentState('success');
                    await completeSale({
                        method: 'mpesa',
                        mpesaReference: res.receipt ?? null,
                        mpesaPhone: mpesaPhone || selectedCustomer?.phone || null,
                    });
                    return;
                }
                if (res?.status === 'failed') {
                    setPaymentState('failed');
                    setPaymentError(res.error || 'M-Pesa payment failed.');
                    return;
                }
            } catch {
            }
            const elapsed = (Date.now() - startedAt) / 1000;
            const remaining = Math.max(0, 90 - elapsed);
            setStkSecondsLeft(Math.round(remaining));
            if (remaining <= 0) {
                setPaymentState('failed');
                setPaymentError('M-Pesa confirmation timed out.');
                return;
            }
            pollTimer.current = window.setTimeout(tick, 3000);
        };
        pollTimer.current = window.setTimeout(tick, 3000);
        return () => {
            if (pollTimer.current) window.clearTimeout(pollTimer.current);
        };
    }, [completeSale, mpesaPhone, paymentState, selectedCustomer, stkCheckoutId]);

    const handleManualMpesaComplete = useCallback(async () => {
        if (!mpesaRef.trim()) {
            setPaymentError('Enter the M-Pesa transaction reference.');
            return;
        }
        setPaymentError(null);
        setPaymentState('pending');
        try {
            const res = await adminApi.pos.sales.verifyMpesaRef({
                reference: mpesaRef.trim(),
                phone: mpesaPhone.trim() || selectedCustomer?.phone || undefined,
                amount: finalTotal,
            });
            if (res?.verified) {
                await completeSale({
                    method: 'mpesa',
                    mpesaReference: mpesaRef.trim(),
                    mpesaPhone: mpesaPhone.trim() || selectedCustomer?.phone || null,
                });
                return;
            }
            setPaymentState('failed');
            setPaymentError(res?.error || 'M-Pesa reference could not be verified.');
        } catch {
            setPaymentState('failed');
            setPaymentError('Could not verify M-Pesa reference.');
        }
    }, [completeSale, finalTotal, mpesaPhone, mpesaRef, selectedCustomer]);

    const canComplete = cart.length > 0 && finalTotal > 0 && !isCompleting && !receipt;
    const cashSufficient = Number(cashReceived) >= finalTotal;

    const displayProducts = searchQuery.trim() ? searchResults : catalogue;

    const receiptUrl = useMemo(() => {
        if (!receipt) return '';
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        return `${origin}/admin/pos/transactions?receipt=${encodeURIComponent(receipt.receiptNumber)}`;
    }, [receipt]);

    const stickerQrValue = useMemo(() => {
        if (!receipt) return '';
        return JSON.stringify({
            ref: receipt.receiptNumber,
            saleId: receipt.saleId,
            items: receipt.items.map((i) => ({
                name: i.name,
                sku: i.sku,
                qty: i.quantity,
            })),
            total: receipt.total,
            verify: receiptUrl || `https://${SHOP.website}/verify/${receipt.receiptNumber}`,
        });
    }, [receipt, receiptUrl]);

    const triggerPrint = useCallback(
        (mode: Exclude<PrintMode, null>) => {
            if (!receipt || printBusy) return;
            setPrintBusy(true);
            setPrintMode(mode);
        },
        [printBusy, receipt],
    );

    useEffect(() => {
        if (!printMode || !receipt) return;

        let cancelled = false;
        const activeMode = printMode;

        const timer = window.setTimeout(() => {
            if (cancelled) return;
            window.print();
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
        if (!receipt || !receipt.customerPhone) return;
        const phone = toWaNumber(receipt.customerPhone);
        const lines = [
            `*${SHOP.name}* — POS Receipt`,
            `Receipt: #${receipt.receiptNumber}`,
            `Date: ${ts(receipt.createdAt)}`,
            '',
            ...receipt.items.map(
                (i) => `• ${i.quantity} × ${i.name} — ${money(i.subtotal)}`,
            ),
            '',
            `Subtotal: ${money(receipt.subtotal)}`,
            receipt.itemDiscounts > 0 ? `Item discounts: -${money(receipt.itemDiscounts)}` : '',
            receipt.wholeDiscount > 0 ? `Discount: -${money(receipt.wholeDiscount)}` : '',
            `*Total: ${money(receipt.total)}*`,
            `Payment: ${receipt.paymentMethod}`,
            receipt.mpesaReference ? `M-Pesa Ref: ${receipt.mpesaReference}` : '',
            '',
            `View receipt: ${receiptUrl}`,
            `Support: ${SHOP.phone}`,
        ].filter(Boolean).join('\n');
        const url = phone
            ? `https://wa.me/${phone}?text=${encodeURIComponent(lines)}`
            : `https://wa.me/?text=${encodeURIComponent(lines)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    }, [receipt, receiptUrl]);

    return (
        <>
            <PrintStyles mode={printMode} />

            {printMode && receipt && (
                <div className="thermal-page">
                    {printMode === 'sticker' ? (
                        <PosThermalSticker receipt={receipt} qrValue={stickerQrValue} />
                    ) : (
                        <PosThermalReceipt receipt={receipt} qrValue={receiptUrl || stickerQrValue} />
                    )}
                </div>
            )}

            <div className="space-y-2 no-print">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-[15px] font-semibold text-slate-900">POS Sales & Checkout</h1>
                        <p className="text-[12px] text-slate-500">
                            Walk-in sales · barcode scanning, customer, payments and receipts.
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                        <FiMonitor className="w-3.5 h-3.5 text-blue-950" />
                        POS Terminal
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                        <FiClock className="w-3.5 h-3.5 text-blue-950" />
                        {todayStr()}
                    </span>
                    <button
                        type="button"
                        onClick={resetSale}
                        className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                    >
                        <FiRotateCcw className="w-4 h-4" />
                        New Sale
                    </button>
                    <Link
                        href="/admin/pos/transactions"
                        className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                    >
                        <FiFileText className="w-4 h-4" />
                        Transactions
                    </Link>
                    <button
                        type="button"
                        onClick={() => setCartPanelOpen(true)}
                        className="lg:hidden inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                    >
                        <FiShoppingCart className="w-4 h-4" />
                        Cart · {cartCount}
                    </button>
                </div>

                {toast && (
                    <div className="fixed bottom-3 right-3 left-3 sm:left-auto z-[110] bg-slate-900 text-white px-3 py-2 rounded shadow-lg flex items-center gap-2 text-[13px]">
                        <FiCheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="flex-1">{toast}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                    <div className="lg:col-span-7 space-y-2">
                        <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                            <form onSubmit={handleBarcodeSubmit} className="flex flex-wrap items-stretch gap-2">
                                <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-slate-50 border border-slate-200 rounded px-3 py-3">
                                    <FiPackage className="w-4 h-4 text-blue-950 shrink-0" />
                                    <input
                                        ref={barcodeRef}
                                        type="text"
                                        value={barcodeValue}
                                        onChange={(e) => setBarcodeValue(e.target.value)}
                                        placeholder="Scan barcode or type and press Enter"
                                        className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900 placeholder:text-slate-400 font-mono"
                                        autoComplete="off"
                                        disabled={barcodeBusy}
                                    />
                                    <button
                                        type="button"
                                        onClick={openScan}
                                        disabled={barcodeBusy}
                                        className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                        aria-label="Scan barcode with camera"
                                        title="Scan barcode"
                                    >
                                        <FiCamera className="w-4 h-4" />
                                    </button>
                                </div>
                                <button
                                    type="submit"
                                    disabled={barcodeBusy || !barcodeValue.trim()}
                                    className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                                >
                                    {barcodeBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSearch className="w-4 h-4" />}
                                    Add
                                </button>
                            </form>
                            {barcodeError && <Banner kind="error" message={barcodeError} />}
                        </div>

                        <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-white border border-slate-200 rounded px-3 py-3">
                                    <FiSearch className="w-4 h-4 text-slate-400 shrink-0" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search by name, SKU, barcode, brand or category"
                                        className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900 placeholder:text-slate-400"
                                        autoComplete="off"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="text-slate-400 hover:text-slate-900 p-1 rounded hover:bg-slate-100"
                                            aria-label="Clear search"
                                        >
                                            <FiX className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void loadCatalogue()}
                                    disabled={catalogueLoading}
                                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium disabled:opacity-50"
                                >
                                    {catalogueLoading ? (
                                        <FiLoader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <FiRefreshCw className="w-4 h-4" />
                                    )}
                                    Refresh
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowRegister(true)}
                                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                                >
                                    <FiPlus className="w-4 h-4" />
                                    Register Product
                                </button>
                            </div>

                            {searchError && <Banner kind="error" message={searchError} />}

                            {searchLoading || (catalogueLoading && displayProducts.length === 0) ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {Array.from({ length: 6 }).map((_, i) => (
                                        <SkeletonTile key={i} />
                                    ))}
                                </div>
                            ) : displayProducts.length === 0 ? (
                                <div className="text-center text-[13px] text-slate-500 py-8">
                                    <FiPackage className="w-6 h-6 text-slate-300 mx-auto mb-1" />
                                    {searchQuery.trim()
                                        ? 'No products match your search.'
                                        : 'No products in the catalogue yet.'}
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 max-h-[520px] overflow-y-auto pr-1">
                                    {displayProducts.map((p) => (
                                        <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => addToCart(p)}
                                            disabled={p.stock <= 0}
                                            className="text-left bg-white border border-slate-200 rounded p-2 hover:border-blue-950 hover:bg-blue-50/30 transition disabled:opacity-50 disabled:cursor-not-allowed flex flex-col gap-1 min-w-0"
                                        >
                                            {p.image ? (
                                                <img
                                                    src={p.image}
                                                    alt={p.name}
                                                    className="w-full h-20 rounded object-cover border border-slate-100 bg-slate-50"
                                                    onError={(e) => {
                                                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                                                    }}
                                                />
                                            ) : (
                                                <div className="w-full h-20 rounded bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-300">
                                                    <FiPackage className="w-6 h-6" />
                                                </div>
                                            )}
                                            <p className="text-[12px] font-medium text-slate-900 line-clamp-1">{p.name}</p>
                                            <p className="text-[11px] text-slate-500 font-mono truncate">{p.sku}</p>
                                            <div className="flex items-center justify-between gap-1 pt-0.5">
                                                <span className="text-[13px] font-semibold text-slate-900">{money(p.price)}</span>
                                                <span
                                                    className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${p.stock <= 0
                                                        ? 'bg-rose-50 text-rose-600 border-rose-100'
                                                        : p.stock <= 5
                                                            ? 'bg-amber-50 text-amber-700 border-amber-100'
                                                            : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                                        }`}
                                                >
                                                    {p.stock} left
                                                </span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="hidden lg:block lg:col-span-5">
                        <div className="bg-white border border-slate-200 rounded p-2 space-y-2 sticky top-2">
                            <CartPanel
                                cart={cart}
                                cartCount={cartCount}
                                cartSubtotal={cartSubtotal}
                                itemDiscountTotal={itemDiscountTotal}
                                wholeDiscount={wholeDiscount}
                                wholeDiscountInput={wholeDiscountInput}
                                wholeDiscountType={wholeDiscountType}
                                finalTotal={finalTotal}
                                setWholeDiscountInput={setWholeDiscountInput}
                                setWholeDiscountType={setWholeDiscountType}
                                updateQty={updateQty}
                                setQty={setQty}
                                removeItem={removeItem}
                                setItemDiscount={setItemDiscount}
                                customerMode={customerMode}
                                setCustomerMode={setCustomerMode}
                                selectedCustomer={selectedCustomer}
                                setSelectedCustomer={setSelectedCustomer}
                                customerQuery={customerQuery}
                                setCustomerQuery={setCustomerQuery}
                                customerResults={customerResults}
                                customerLoading={customerLoading}
                                customerError={customerError}
                                onCustomerSearch={handleCustomerSearch}
                                newCustomerName={newCustomerName}
                                setNewCustomerName={setNewCustomerName}
                                newCustomerPhone={newCustomerPhone}
                                setNewCustomerPhone={setNewCustomerPhone}
                                newCustomerEmail={newCustomerEmail}
                                setNewCustomerEmail={setNewCustomerEmail}
                                newCustomerBusy={newCustomerBusy}
                                onCreateCustomer={handleCreateCustomer}
                                paymentMethod={paymentMethod}
                                setPaymentMethod={setPaymentMethod}
                                paymentState={paymentState}
                                paymentError={paymentError}
                                cashReceived={cashReceived}
                                setCashReceived={setCashReceived}
                                changeDue={changeDue}
                                cashSufficient={cashSufficient}
                                mpesaPhone={mpesaPhone}
                                setMpesaPhone={setMpesaPhone}
                                mpesaRef={mpesaRef}
                                setMpesaRef={setMpesaRef}
                                stkSecondsLeft={stkSecondsLeft}
                                stkCheckoutId={stkCheckoutId}
                                stkReceipt={stkReceipt}
                                onInitiateStk={handleInitiateStk}
                                onManualMpesaComplete={handleManualMpesaComplete}
                                onCashComplete={handleCashComplete}
                                isCompleting={isCompleting}
                                completionError={completionError}
                                canComplete={canComplete}
                                resetSale={resetSale}
                            />
                        </div>
                    </div>
                </div>

                {cartPanelOpen && (
                    <div className="lg:hidden fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex justify-end">
                        <div className="bg-white w-full max-w-md h-full overflow-y-auto p-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <h2 className="text-[13px] font-semibold text-slate-900">Cart & Checkout</h2>
                                <button
                                    type="button"
                                    onClick={() => setCartPanelOpen(false)}
                                    className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                    aria-label="Close cart"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            </div>
                            <CartPanel
                                cart={cart}
                                cartCount={cartCount}
                                cartSubtotal={cartSubtotal}
                                itemDiscountTotal={itemDiscountTotal}
                                wholeDiscount={wholeDiscount}
                                wholeDiscountInput={wholeDiscountInput}
                                wholeDiscountType={wholeDiscountType}
                                finalTotal={finalTotal}
                                setWholeDiscountInput={setWholeDiscountInput}
                                setWholeDiscountType={setWholeDiscountType}
                                updateQty={updateQty}
                                setQty={setQty}
                                removeItem={removeItem}
                                setItemDiscount={setItemDiscount}
                                customerMode={customerMode}
                                setCustomerMode={setCustomerMode}
                                selectedCustomer={selectedCustomer}
                                setSelectedCustomer={setSelectedCustomer}
                                customerQuery={customerQuery}
                                setCustomerQuery={setCustomerQuery}
                                customerResults={customerResults}
                                customerLoading={customerLoading}
                                customerError={customerError}
                                onCustomerSearch={handleCustomerSearch}
                                newCustomerName={newCustomerName}
                                setNewCustomerName={setNewCustomerName}
                                newCustomerPhone={newCustomerPhone}
                                setNewCustomerPhone={setNewCustomerPhone}
                                newCustomerEmail={newCustomerEmail}
                                setNewCustomerEmail={setNewCustomerEmail}
                                newCustomerBusy={newCustomerBusy}
                                onCreateCustomer={handleCreateCustomer}
                                paymentMethod={paymentMethod}
                                setPaymentMethod={setPaymentMethod}
                                paymentState={paymentState}
                                paymentError={paymentError}
                                cashReceived={cashReceived}
                                setCashReceived={setCashReceived}
                                changeDue={changeDue}
                                cashSufficient={cashSufficient}
                                mpesaPhone={mpesaPhone}
                                setMpesaPhone={setMpesaPhone}
                                mpesaRef={mpesaRef}
                                setMpesaRef={setMpesaRef}
                                stkSecondsLeft={stkSecondsLeft}
                                stkCheckoutId={stkCheckoutId}
                                stkReceipt={stkReceipt}
                                onInitiateStk={handleInitiateStk}
                                onManualMpesaComplete={handleManualMpesaComplete}
                                onCashComplete={handleCashComplete}
                                isCompleting={isCompleting}
                                completionError={completionError}
                                canComplete={canComplete}
                                resetSale={resetSale}
                            />
                        </div>
                    </div>
                )}

                {showRegister && (
                    <div className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2">
                        <div className="bg-white border border-slate-200 rounded max-w-lg w-full max-h-[92vh] overflow-y-auto p-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <h2 className="text-[13px] font-semibold text-slate-900">Register Product</h2>
                                <button
                                    type="button"
                                    onClick={() => setShowRegister(false)}
                                    className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                    aria-label="Close register product"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            </div>

                            {regError && <Banner kind="error" message={regError} />}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Field label="Product name" icon={FiTag}>
                                    <input
                                        type="text"
                                        value={reg.name}
                                        onChange={(e) => setReg({ ...reg, name: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                        placeholder="e.g. HP Laptop 15"
                                    />
                                </Field>
                                <Field label="SKU (optional)" icon={FiHash}>
                                    <input
                                        type="text"
                                        value={reg.sku}
                                        onChange={(e) => setReg({ ...reg, sku: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 font-mono"
                                        placeholder="Auto-generated if empty"
                                    />
                                </Field>
                                <Field label="Barcode (optional)" icon={FiPackage}>
                                    <input
                                        type="text"
                                        value={reg.barcode}
                                        onChange={(e) => setReg({ ...reg, barcode: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 font-mono"
                                        placeholder="Scan or type barcode"
                                    />
                                </Field>
                                <Field label="Category" icon={FiBriefcase}>
                                    <input
                                        type="text"
                                        value={reg.category}
                                        onChange={(e) => setReg({ ...reg, category: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                        placeholder="e.g. Laptops"
                                    />
                                </Field>
                                <Field label="Brand" icon={FiTag}>
                                    <input
                                        type="text"
                                        value={reg.brand}
                                        onChange={(e) => setReg({ ...reg, brand: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                        placeholder="e.g. HP"
                                    />
                                </Field>
                                <Field label="Selling price (KES)" icon={FiDollarSign}>
                                    <input
                                        type="number"
                                        min={0}
                                        value={reg.price}
                                        onChange={(e) => setReg({ ...reg, price: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                        placeholder="0"
                                    />
                                </Field>
                                <Field label="Initial stock" icon={FiBox}>
                                    <input
                                        type="number"
                                        min={0}
                                        value={reg.initialStock}
                                        onChange={(e) => setReg({ ...reg, initialStock: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                        placeholder="0"
                                    />
                                </Field>
                            </div>

                            <Field label="Description (optional)" icon={FiFileText}>
                                <textarea
                                    value={reg.description}
                                    onChange={(e) => setReg({ ...reg, description: e.target.value })}
                                    className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 min-h-[80px]"
                                    placeholder="Product description"
                                />
                            </Field>

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setShowRegister(false)}
                                    className="px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleRegisterProduct}
                                    disabled={regBusy}
                                    className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                                >
                                    {regBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSave className="w-4 h-4" />}
                                    Save Product
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {scanOpen && (
                    <div className="fixed inset-0 z-[95] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-2">
                        <div className="bg-white border border-slate-200 rounded max-w-md w-full overflow-hidden">
                            <div className="flex items-center justify-between p-2 border-b border-slate-200">
                                <div className="flex items-center gap-2">
                                    <FiCamera className="w-4 h-4 text-blue-950" />
                                    <h2 className="text-[13px] font-semibold text-slate-900">Scan barcode</h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={stopScan}
                                    className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                    aria-label="Close scanner"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="p-2 space-y-2">
                                {scanError ? (
                                    <Banner kind="error" message={scanError} />
                                ) : (
                                    <div className="relative bg-black rounded overflow-hidden">
                                        <video
                                            ref={scanVideoRef}
                                            autoPlay
                                            muted
                                            playsInline
                                            className="w-full h-64 object-cover"
                                        />
                                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                            <div className="w-56 h-32 border-2 border-white/70 rounded" />
                                        </div>
                                    </div>
                                )}
                                <p className="text-[12px] text-slate-500 text-center">
                                    Point the camera at a barcode. Scanning starts automatically.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {receipt && (
                    <div className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2">
                        <div className="bg-white border border-slate-200 rounded max-w-md w-full max-h-[92vh] overflow-y-auto p-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <h2 className="text-[13px] font-semibold text-slate-900">Sale Receipt & Sticker</h2>
                                <button
                                    type="button"
                                    onClick={resetSale}
                                    className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                    aria-label="Close receipt"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="bg-emerald-50 border border-emerald-200 rounded p-2 flex items-center gap-2">
                                <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-[13px] font-semibold text-emerald-800">Payment received · Sale completed</p>
                                    <p className="text-[12px] text-emerald-700 font-mono truncate">
                                        Receipt #{receipt.receiptNumber}
                                    </p>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                                <div className="text-center">
                                    <p className="text-[13px] font-semibold text-slate-900">{SHOP.displayName}</p>
                                    <p className="text-[11px] text-slate-500">{SHOP.address} · {SHOP.phone}</p>
                                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                        Receipt #{receipt.receiptNumber}
                                    </p>
                                    <p className="text-[11px] text-slate-500">{ts(receipt.createdAt)}</p>
                                    <p className="text-[11px] text-slate-500">Cashier: {receipt.cashierName}</p>
                                    {receipt.customerName && (
                                        <p className="text-[11px] text-slate-500">
                                            Customer: {receipt.customerName}
                                            {receipt.customerPhone ? ` · ${receipt.customerPhone}` : ''}
                                        </p>
                                    )}
                                </div>

                                <div className="border-t border-dashed border-slate-200 pt-2 space-y-1">
                                    {receipt.items.map((i, idx) => (
                                        <div key={idx} className="flex items-start justify-between gap-2 text-[12px]">
                                            <div className="min-w-0 flex-1">
                                                <p className="text-slate-800 truncate">{i.name}</p>
                                                <p className="text-[11px] text-slate-400 font-mono truncate">{i.sku}</p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-slate-700 font-mono">
                                                    {i.quantity} × {money(i.unitPrice)}
                                                </p>
                                                <p className="text-slate-900 font-semibold">{money(i.subtotal)}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="border-t border-dashed border-slate-200 pt-2 space-y-1 text-[12px]">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Subtotal</span>
                                        <span className="text-slate-900 font-mono">{money(receipt.subtotal)}</span>
                                    </div>
                                    {receipt.itemDiscounts > 0 && (
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Item discounts</span>
                                            <span className="text-rose-600 font-mono">-{money(receipt.itemDiscounts)}</span>
                                        </div>
                                    )}
                                    {receipt.wholeDiscount > 0 && (
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Discount</span>
                                            <span className="text-rose-600 font-mono">-{money(receipt.wholeDiscount)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between border-t border-slate-200 pt-1">
                                        <span className="text-slate-900 font-semibold">Total</span>
                                        <span className="text-slate-900 font-semibold font-mono">{money(receipt.total)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Payment</span>
                                        <span className="text-slate-900">{receipt.paymentMethod}</span>
                                    </div>
                                    {receipt.mpesaReference && (
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">M-Pesa Ref</span>
                                            <span className="text-slate-900 font-mono">{receipt.mpesaReference}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-col items-center pt-2">
                                    <div className="p-2 rounded border border-slate-200 bg-white">
                                        <QRCodeSVG
                                            value={receiptUrl || stickerQrValue}
                                            size={132}
                                            level="M"
                                            bgColor="#ffffff"
                                            fgColor="#0f172a"
                                        />
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-1 text-center">
                                        Scan to view this transaction.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => triggerPrint('receipt')}
                                    disabled={printBusy}
                                    className="inline-flex items-center justify-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium disabled:opacity-50"
                                >
                                    {printBusy && printMode === 'receipt' ? (
                                        <FiLoader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <FiPrinter className="w-4 h-4" />
                                    )}
                                    Print Receipt
                                </button>
                                <button
                                    type="button"
                                    onClick={() => triggerPrint('sticker')}
                                    disabled={printBusy}
                                    title={`Prints ${THERMAL_LABEL_WIDTH_MM}×${THERMAL_LABEL_HEIGHT_MM}mm warranty sticker to paste on product`}
                                    className="inline-flex items-center justify-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium disabled:opacity-50"
                                >
                                    {printBusy && printMode === 'sticker' ? (
                                        <FiLoader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <FiTag className="w-4 h-4" />
                                    )}
                                    Print Sticker
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={handleShareWhatsApp}
                                    disabled={!receipt.customerPhone}
                                    className="inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium disabled:opacity-50"
                                >
                                    <FiShare2 className="w-4 h-4" />
                                    WhatsApp
                                </button>
                                <button
                                    type="button"
                                    onClick={resetSale}
                                    className="inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                                >
                                    <FiPlus className="w-4 h-4" />
                                    New Sale
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

function Field({ label, icon: Icon, children }: { label: string; icon: IconType; children: React.ReactNode }) {
    return (
        <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-[12px] font-medium text-slate-600">
                <Icon className="w-3.5 h-3.5 text-slate-400" />
                {label}
            </label>
            {children}
        </div>
    );
}

type CartPanelProps = {
    cart: CartItem[];
    cartCount: number;
    cartSubtotal: number;
    itemDiscountTotal: number;
    wholeDiscount: number;
    wholeDiscountInput: string;
    wholeDiscountType: 'amount' | 'percent';
    finalTotal: number;
    setWholeDiscountInput: (v: string) => void;
    setWholeDiscountType: (v: 'amount' | 'percent') => void;
    updateQty: (productId: string, delta: number) => void;
    setQty: (productId: string, qty: number) => void;
    removeItem: (productId: string) => void;
    setItemDiscount: (productId: string, amount: number) => void;
    customerMode: CustomerMode;
    setCustomerMode: (m: CustomerMode) => void;
    selectedCustomer: PosCustomer | null;
    setSelectedCustomer: (c: PosCustomer | null) => void;
    customerQuery: string;
    setCustomerQuery: (v: string) => void;
    customerResults: PosCustomer[];
    customerLoading: boolean;
    customerError: string | null;
    onCustomerSearch: () => void;
    newCustomerName: string;
    setNewCustomerName: (v: string) => void;
    newCustomerPhone: string;
    setNewCustomerPhone: (v: string) => void;
    newCustomerEmail: string;
    setNewCustomerEmail: (v: string) => void;
    newCustomerBusy: boolean;
    onCreateCustomer: () => void;
    paymentMethod: PaymentMethod;
    setPaymentMethod: (m: PaymentMethod) => void;
    paymentState: PaymentState;
    paymentError: string | null;
    cashReceived: string;
    setCashReceived: (v: string) => void;
    changeDue: number;
    cashSufficient: boolean;
    mpesaPhone: string;
    setMpesaPhone: (v: string) => void;
    mpesaRef: string;
    setMpesaRef: (v: string) => void;
    stkSecondsLeft: number;
    stkCheckoutId: string | null;
    stkReceipt: string | null;
    onInitiateStk: () => void;
    onManualMpesaComplete: () => void;
    onCashComplete: () => void;
    isCompleting: boolean;
    completionError: string | null;
    canComplete: boolean;
    resetSale: () => void;
};

function CartPanel(props: CartPanelProps) {
    const {
        cart,
        cartCount,
        cartSubtotal,
        itemDiscountTotal,
        wholeDiscount,
        wholeDiscountInput,
        wholeDiscountType,
        finalTotal,
        setWholeDiscountInput,
        setWholeDiscountType,
        updateQty,
        setQty,
        removeItem,
        setItemDiscount,
        customerMode,
        setCustomerMode,
        selectedCustomer,
        setSelectedCustomer,
        customerQuery,
        setCustomerQuery,
        customerResults,
        customerLoading,
        customerError,
        onCustomerSearch,
        newCustomerName,
        setNewCustomerName,
        newCustomerPhone,
        setNewCustomerPhone,
        newCustomerEmail,
        setNewCustomerEmail,
        newCustomerBusy,
        onCreateCustomer,
        paymentMethod,
        setPaymentMethod,
        paymentState,
        paymentError,
        cashReceived,
        setCashReceived,
        changeDue,
        cashSufficient,
        mpesaPhone,
        setMpesaPhone,
        mpesaRef,
        setMpesaRef,
        stkSecondsLeft,
        stkCheckoutId,
        stkReceipt,
        onInitiateStk,
        onManualMpesaComplete,
        onCashComplete,
        isCompleting,
        completionError,
        canComplete,
        resetSale,
    } = props;

    return (
        <>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded bg-blue-950 text-white flex items-center justify-center">
                        <FiShoppingCart className="w-3.5 h-3.5" />
                    </span>
                    <div>
                        <h2 className="text-[13px] font-semibold text-slate-900">Cart</h2>
                        <p className="text-[11px] text-slate-500">
                            {cartCount} item{cartCount === 1 ? '' : 's'}
                        </p>
                    </div>
                </div>
                {cart.length > 0 && (
                    <button
                        type="button"
                        onClick={() => {
                            if (window.confirm('Clear the cart?')) resetSale();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-[12px] font-medium"
                    >
                        <FiTrash2 className="w-3.5 h-3.5" />
                        Clear
                    </button>
                )}
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {cart.length === 0 ? (
                    <div className="text-center text-[13px] text-slate-500 py-6 bg-slate-50 border border-slate-200 rounded">
                        <FiShoppingCart className="w-5 h-5 text-slate-300 mx-auto mb-1" />
                        Cart is empty. Scan or search products to start.
                    </div>
                ) : (
                    cart.map((item) => (
                        <div key={item.productId} className="bg-white border border-slate-200 rounded p-2 space-y-2">
                            <div className="flex items-start gap-2">
                                {item.image ? (
                                    <img
                                        src={item.image}
                                        alt={item.name}
                                        className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0 bg-slate-50"
                                        onError={(e) => {
                                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                                        }}
                                    />
                                ) : (
                                    <span className="w-10 h-10 rounded bg-slate-50 border border-slate-200 shrink-0 flex items-center justify-center text-slate-400">
                                        <FiPackage className="w-4 h-4" />
                                    </span>
                                )}
                                <div className="min-w-0 flex-1">
                                    <p className="text-[13px] font-medium text-slate-900 truncate">{item.name}</p>
                                    <p className="text-[11px] text-slate-500 font-mono truncate">{item.sku}</p>
                                    <p className="text-[11px] text-slate-500">
                                        {money(item.unitPrice)} × {item.quantity}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removeItem(item.productId)}
                                    className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 shrink-0"
                                    aria-label="Remove item"
                                >
                                    <FiTrash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => updateQty(item.productId, -1)}
                                        className="w-8 h-8 rounded border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                                        aria-label="Decrease quantity"
                                    >
                                        <FiMinus className="w-3.5 h-3.5" />
                                    </button>
                                    <input
                                        type="number"
                                        min={1}
                                        max={item.stock}
                                        value={item.quantity}
                                        onChange={(e) => setQty(item.productId, Number(e.target.value))}
                                        className="w-14 text-center bg-white border border-slate-200 rounded px-2 py-1.5 text-[13px] text-slate-900"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => updateQty(item.productId, 1)}
                                        className="w-8 h-8 rounded border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                                        aria-label="Increase quantity"
                                    >
                                        <FiPlus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="text-[11px] text-slate-500 ml-1">/ {item.stock}</span>
                                </div>
                                <span className="text-[13px] font-semibold text-slate-900">
                                    {money(item.unitPrice * item.quantity - item.itemDiscount)}
                                </span>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-[11px] text-slate-500 shrink-0">Item discount</span>
                                <input
                                    type="number"
                                    min={0}
                                    value={item.itemDiscount || ''}
                                    onChange={(e) => setItemDiscount(item.productId, Number(e.target.value))}
                                    className="w-full bg-white border border-slate-200 rounded px-2 py-1.5 text-[12px] text-slate-900"
                                    placeholder="0"
                                />
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                <div className="flex items-center justify-between">
                    <h3 className="text-[12px] font-semibold text-slate-900">Customer</h3>
                    {selectedCustomer && (
                        <button
                            type="button"
                            onClick={() => setSelectedCustomer(null)}
                            className="text-[11px] font-medium text-blue-950 hover:underline"
                        >
                            Change
                        </button>
                    )}
                </div>

                {selectedCustomer ? (
                    <div className="bg-slate-50 border border-slate-200 rounded p-2 flex items-center gap-2">
                        <span className="w-8 h-8 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                            {selectedCustomer.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((s) => s[0])
                                .join('')
                                .toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-slate-900 truncate">{selectedCustomer.name}</p>
                            <p className="text-[11px] text-slate-500 truncate">{selectedCustomer.phone}</p>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-3 gap-1">
                            {(['walkin', 'search', 'new'] as CustomerMode[]).map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => setCustomerMode(m)}
                                    className={`px-2 py-2 rounded text-[12px] font-medium border transition ${customerMode === m
                                        ? 'bg-blue-950 text-white border-blue-950'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                        }`}
                                >
                                    {m === 'walkin' ? 'Walk-in' : m === 'search' ? 'Search' : 'New'}
                                </button>
                            ))}
                        </div>

                        {customerMode === 'walkin' && (
                            <p className="text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded p-2">
                                Walk-in customer (no registration).
                            </p>
                        )}

                        {customerMode === 'search' && (
                            <div className="space-y-2">
                                <div className="flex gap-1">
                                    <input
                                        type="text"
                                        value={customerQuery}
                                        onChange={(e) => setCustomerQuery(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') onCustomerSearch();
                                        }}
                                        className="flex-1 bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900"
                                        placeholder="Phone, email or name"
                                    />
                                    <button
                                        type="button"
                                        onClick={onCustomerSearch}
                                        disabled={customerLoading}
                                        className="px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium disabled:opacity-50 inline-flex items-center gap-1"
                                    >
                                        {customerLoading ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiSearch className="w-3.5 h-3.5" />}
                                    </button>
                                </div>
                                {customerError && <Banner kind="error" message={customerError} />}
                                {customerResults.length > 0 && (
                                    <ul className="space-y-1 max-h-40 overflow-y-auto">
                                        {customerResults.map((c) => (
                                            <li key={c.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedCustomer(c)}
                                                    className="w-full text-left bg-white border border-slate-200 rounded p-2 hover:border-blue-950 hover:bg-blue-50/30"
                                                >
                                                    <p className="text-[12px] font-medium text-slate-900 truncate">{c.name}</p>
                                                    <p className="text-[11px] text-slate-500 truncate">
                                                        {c.phone}
                                                        {c.email ? ` · ${c.email}` : ''}
                                                    </p>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        {customerMode === 'new' && (
                            <div className="space-y-2">
                                <input
                                    type="text"
                                    value={newCustomerName}
                                    onChange={(e) => setNewCustomerName(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                    placeholder="Customer name"
                                />
                                <input
                                    type="tel"
                                    value={newCustomerPhone}
                                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                    placeholder="Phone number"
                                />
                                <input
                                    type="email"
                                    value={newCustomerEmail}
                                    onChange={(e) => setNewCustomerEmail(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                                    placeholder="Email (optional)"
                                />
                                <button
                                    type="button"
                                    onClick={onCreateCustomer}
                                    disabled={newCustomerBusy}
                                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                                >
                                    {newCustomerBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiUserPlus className="w-4 h-4" />}
                                    Save Customer
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                <h3 className="text-[12px] font-semibold text-slate-900">Discount</h3>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        min={0}
                        value={wholeDiscountInput}
                        onChange={(e) => setWholeDiscountInput(e.target.value)}
                        className="flex-1 bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900"
                        placeholder="0"
                    />
                    <div className="inline-flex rounded border border-slate-200 bg-slate-50">
                        <button
                            type="button"
                            onClick={() => setWholeDiscountType('amount')}
                            className={`px-3 py-3 text-[12px] font-medium ${wholeDiscountType === 'amount' ? 'bg-blue-950 text-white' : 'text-slate-700'
                                }`}
                        >
                            <FiDollarSign className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setWholeDiscountType('percent')}
                            className={`px-3 py-3 text-[12px] font-medium ${wholeDiscountType === 'percent' ? 'bg-blue-950 text-white' : 'text-slate-700'
                                }`}
                        >
                            <FiPercent className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 space-y-1 text-[13px]">
                <div className="flex justify-between">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="text-slate-900 font-mono">{money(cartSubtotal)}</span>
                </div>
                {itemDiscountTotal > 0 && (
                    <div className="flex justify-between">
                        <span className="text-slate-500">Item discounts</span>
                        <span className="text-rose-600 font-mono">-{money(itemDiscountTotal)}</span>
                    </div>
                )}
                {wholeDiscount > 0 && (
                    <div className="flex justify-between">
                        <span className="text-slate-500">Discount</span>
                        <span className="text-rose-600 font-mono">-{money(wholeDiscount)}</span>
                    </div>
                )}
                <div className="flex justify-between pt-1 border-t border-slate-100">
                    <span className="text-slate-900 font-semibold">Total</span>
                    <span className="text-slate-900 font-semibold font-mono">{money(finalTotal)}</span>
                </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-2 space-y-2">
                <h3 className="text-[12px] font-semibold text-slate-900">Payment</h3>
                <div className="grid grid-cols-3 gap-1">
                    {(
                        [
                            { m: 'cash', label: 'Cash', icon: FiDollarSign },
                            { m: 'mpesa_stk', label: 'M-Pesa STK', icon: FiPhone },
                            { m: 'mpesa_manual', label: 'M-Pesa Ref', icon: FiHash },
                        ] as Array<{ m: PaymentMethod; label: string; icon: IconType }>
                    ).map(({ m, label, icon: Icon }) => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => {
                                setPaymentMethod(m);
                            }}
                            className={`px-2 py-3 rounded text-[12px] font-medium border flex items-center justify-center gap-1 transition ${paymentMethod === m
                                ? 'bg-blue-950 text-white border-blue-950'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                        >
                            <Icon className="w-3.5 h-3.5" />
                            {label}
                        </button>
                    ))}
                </div>

                {paymentMethod === 'cash' && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded px-3 py-3">
                            <FiDollarSign className="w-4 h-4 text-slate-400" />
                            <input
                                type="number"
                                min={0}
                                value={cashReceived}
                                onChange={(e) => setCashReceived(e.target.value)}
                                placeholder="Amount received"
                                className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900"
                            />
                        </div>
                        <div className="flex justify-between text-[12px]">
                            <span className="text-slate-500">Change due</span>
                            <span className={`font-semibold ${cashSufficient ? 'text-emerald-600' : 'text-slate-400'}`}>
                                {money(changeDue)}
                            </span>
                        </div>
                    </div>
                )}

                {paymentMethod === 'mpesa_stk' && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded px-3 py-3">
                            <FiPhone className="w-4 h-4 text-slate-400" />
                            <input
                                type="tel"
                                value={mpesaPhone}
                                onChange={(e) => setMpesaPhone(e.target.value)}
                                placeholder="M-Pesa phone (07..)"
                                className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900"
                                disabled={paymentState === 'pending' || !!stkReceipt}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={onInitiateStk}
                            disabled={
                                !!stkCheckoutId && paymentState === 'pending' && stkSecondsLeft > 0
                            }
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                        >
                            {paymentState === 'pending' ? (
                                <>
                                    <FiLoader className="w-4 h-4 animate-spin" />
                                    Waiting for confirmation…
                                </>
                            ) : (
                                <>
                                    <FiPhone className="w-4 h-4" />
                                    Send STK Push
                                </>
                            )}
                        </button>
                        {paymentState === 'pending' && (
                            <div className="text-[12px] text-slate-500 flex items-center gap-1.5">
                                <FiClock className="w-3.5 h-3.5" />
                                Expires in {stkSecondsLeft}s
                            </div>
                        )}
                    </div>
                )}

                {paymentMethod === 'mpesa_manual' && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded px-3 py-3">
                            <FiHash className="w-4 h-4 text-slate-400" />
                            <input
                                type="text"
                                value={mpesaRef}
                                onChange={(e) => setMpesaRef(e.target.value)}
                                placeholder="M-Pesa transaction code (e.g. QGH7...)"
                                className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900 font-mono"
                            />
                        </div>
                        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded px-3 py-3">
                            <FiPhone className="w-4 h-4 text-slate-400" />
                            <input
                                type="tel"
                                value={mpesaPhone}
                                onChange={(e) => setMpesaPhone(e.target.value)}
                                placeholder="M-Pesa phone (optional)"
                                className="flex-1 bg-transparent border-none outline-none text-[13px] text-slate-900"
                            />
                        </div>
                    </div>
                )}

                {paymentError && <Banner kind="error" message={paymentError} />}
                {completionError && <Banner kind="error" message={completionError} />}
            </div>

            {paymentMethod === 'cash' ? (
                <button
                    type="button"
                    onClick={onCashComplete}
                    disabled={!canComplete || !cashSufficient || paymentState === 'pending'}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                >
                    {isCompleting ? (
                        <>
                            <FiLoader className="w-4 h-4 animate-spin" />
                            Completing…
                        </>
                    ) : (
                        <>
                            <FiCheckCircle className="w-4 h-4" />
                            Complete Sale · {money(finalTotal)}
                        </>
                    )}
                </button>
            ) : paymentMethod === 'mpesa_manual' ? (
                <button
                    type="button"
                    onClick={onManualMpesaComplete}
                    disabled={!canComplete || !mpesaRef.trim() || paymentState === 'pending'}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                >
                    {isCompleting ? (
                        <>
                            <FiLoader className="w-4 h-4 animate-spin" />
                            Verifying & Completing…
                        </>
                    ) : (
                        <>
                            <FiCheckCircle className="w-4 h-4" />
                            Verify & Complete
                        </>
                    )}
                </button>
            ) : null}
        </>
    );
}

export default function PosSalesPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
                    <FiLoader className="w-4 h-4 animate-spin mr-2" />
                    Loading POS sales…
                </div>
            }
        >
            <PosSalesContent />
        </Suspense>
    );
}