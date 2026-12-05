'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    Layers,
    Loader2,
    Package,
    Plus,
    RefreshCw,
    Search,
    ShoppingBag,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import type {
    AdminDirectOrder,
    AdminDirectOrderStatus,
    AdminDirectProductStatus,
    AdminDirectProductWrite,
} from '@/lib/admin-types';

const KES = (n: number | string | null | undefined): string => {
    if (n === null || n === undefined) return 'KES —';
    const num = typeof n === 'number' ? n : Number(n);
    if (!Number.isFinite(num)) return 'KES —';
    return `KES ${num.toLocaleString('en-KE')}`;
};

const NUM = (n: number | string | null | undefined): string => {
    const num = typeof n === 'number' ? n : Number(n);
    if (!Number.isFinite(num)) return '—';
    return num.toLocaleString('en-KE');
};

const cn = (...parts: Array<string | false | null | undefined>): string =>
    parts.filter(Boolean).join(' ');

const formatDate = (iso: string | null | undefined): string => {
    if (!iso) return '—';
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return iso;
    try {
        return new Date(ts).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
        return iso;
    }
};

const sourceLabel = (s: string | null | undefined): string => {
    if (s === 'whatsapp') return 'WhatsApp';
    if (s === 'phone') return 'Phone';
    if (s === 'admin') return 'Admin';
    if (s === 'live') return 'TikTok LIVE';
    if (s === 'video_dm') return 'Video DM';
    if (s === 'bio_link') return 'Bio Link';
    if (s === 'tiktok_dm') return 'TikTok DM';
    if (s === 'tiktok_comment') return 'TikTok Comment';
    if (s === 'instagram_dm') return 'Instagram DM';
    if (s === 'email') return 'Email';
    return String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
};

const PRODUCT_STATUS_FILTERS = ['All', 'Active', 'Draft', 'Out of stock', 'Low stock'] as const;
const STOCK_BUCKETS = ['All', 'In stock', 'Low stock', 'Out of stock'] as const;

const SECTIONS = [
    { id: 'products', label: 'Catalogue' },
    { id: 'variations', label: 'Variations' },
    { id: 'sync', label: 'TikTok sync' },
    { id: 'fulfillment', label: 'Fulfillment' },
];

interface CategoryRef {
    id: number;
    name: string;
    slug?: string;
}

interface BrandRef {
    id: number;
    name: string;
}

interface NormalizedProduct {
    id: number | string;
    name: string;
    sku: string;
    image: string;
    price: string;
    compareAtPrice: string | null;
    stockQuantity: number;
    lowStockThreshold: number;
    category: string;
    categoryId: number | undefined;
    brand: string;
    brandId: number | undefined;
    isActive: boolean;
    salesCount: number;
    revenue: string;
    status: AdminDirectProductStatus;
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
    return <div className={cn('bg-white border border-slate-200 rounded overflow-hidden', className)}>{children}</div>;
}

function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-2 px-2.5 py-2 border-b border-slate-200">
            <div className="min-w-0">
                <p className="text-[13px] font-semibold text-slate-900 truncate">{title}</p>
                {subtitle && <p className="text-[13px] text-slate-500 mt-0.5 truncate">{subtitle}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}

function Kpi({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
    return (
        <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 hover:border-slate-300 transition-colors">
            <span className="w-8 h-8 flex items-center justify-center shrink-0 rounded bg-slate-100 text-slate-700">{icon}</span>
            <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-slate-500 truncate">{label}</p>
                <p className="text-[15px] font-bold text-slate-900 truncate tabular-nums">{value}</p>
                {sub && <p className="text-[13px] text-slate-400 truncate">{sub}</p>}
            </div>
        </div>
    );
}

function StatusBadge({ label, variant }: { label: string; variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }) {
    const styles =
        variant === 'success'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
            : variant === 'warning'
                ? 'bg-amber-50 text-amber-700 border-amber-100'
                : variant === 'danger'
                    ? 'bg-red-50 text-red-600 border-red-100'
                    : variant === 'info'
                        ? 'bg-blue-50 text-blue-700 border-blue-100'
                        : 'bg-slate-50 text-slate-600 border-slate-200';
    return <span className={cn('inline-block px-1.5 py-0.5 rounded border text-[13px] font-medium whitespace-nowrap', styles)}>{label}</span>;
}

function Thumb({ src, className, fallback }: { src?: string; className?: string; fallback?: React.ReactNode }) {
    if (!src) {
        return (
            <span className={cn('flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-400 rounded shrink-0', className)}>
                {fallback || <Package className="w-3.5 h-3.5" />}
            </span>
        );
    }
    return <img src={src} alt="" loading="lazy" className={cn('object-cover border border-slate-200 rounded shrink-0 bg-slate-50', className)} />;
}

function EmptyCard({ icon, title, description }: { icon: React.ReactNode; title: string; description?: string }) {
    return (
        <div className="py-8 text-center">
            <span className="w-10 h-10 rounded bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">{icon}</span>
            <p className="mt-2 text-[13px] font-semibold text-slate-900">{title}</p>
            {description && <p className="mt-1 text-[13px] text-slate-500 max-w-xs mx-auto">{description}</p>}
        </div>
    );
}

function Modal({
    onClose,
    title,
    subtitle,
    children,
    widthClass = 'max-w-2xl',
}: {
    onClose: () => void;
    title: string;
    subtitle?: string;
    children: React.ReactNode;
    widthClass?: string;
}) {
    return (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-2" onClick={onClose} role="presentation">
            <div
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                className={cn('bg-white border border-slate-200 w-full rounded max-h-[92vh] flex flex-col', widthClass)}
            >
                <div className="px-2.5 py-2 border-b border-slate-200 flex items-start justify-between gap-2 shrink-0">
                    <div className="min-w-0">
                        <h3 className="text-[13px] font-semibold text-slate-900 truncate">{title}</h3>
                        {subtitle && <p className="text-[13px] text-slate-500 mt-0.5">{subtitle}</p>}
                    </div>
                    <button onClick={onClose} aria-label="Close" className="inline-flex items-center justify-center h-7 w-7 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-2.5 py-2">{children}</div>
            </div>
        </div>
    );
}

const inputCls = 'w-full bg-white border border-slate-200 rounded px-2 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900';
const btnPrimary = 'inline-flex items-center justify-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-2.5 py-1.5 text-[13px] rounded shadow-sm disabled:opacity-60';
const btnSecondary = 'inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1.5 text-[13px] rounded shadow-sm disabled:opacity-60';
const iconBtn = 'inline-flex items-center justify-center h-7 w-7 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100';

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
    return (
        <div className="space-y-1">
            <label className="block text-[13px] font-medium text-slate-700">
                {label}
                {required && <span className="text-red-500 ml-0.5">*</span>}
            </label>
            {children}
        </div>
    );
}

function MiniStat({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-slate-50 border border-slate-200 rounded p-2">
            <p className="text-[13px] text-slate-500 truncate">{label}</p>
            <p className="text-[13px] font-semibold text-slate-900 truncate mt-0.5">{value}</p>
        </div>
    );
}

export default function OrdersProductsFulfillment() {
    const [section, setSection] = useState('products');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState<{ id: number; msg: string; variant: 'success' | 'error' } | null>(null);

    const [orders, setOrders] = useState<AdminDirectOrder[]>([]);
    const [products, setProducts] = useState<NormalizedProduct[]>([]);
    const [categories, setCategories] = useState<CategoryRef[]>([]);
    const [brands, setBrands] = useState<BrandRef[]>([]);

    const [productSearch, setProductSearch] = useState('');
    const [productStatusFilter, setProductStatusFilter] = useState<(typeof PRODUCT_STATUS_FILTERS)[number]>('All');
    const [productStockFilter, setProductStockFilter] = useState<(typeof STOCK_BUCKETS)[number]>('All');
    const [selectedOrder, setSelectedOrder] = useState<AdminDirectOrder | null>(null);
    const [showAddProduct, setShowAddProduct] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const sec = new URLSearchParams(window.location.search).get('section');
        if (sec && SECTIONS.some((s) => s.id === sec)) setSection(sec);
    }, []);

    const showToast = useCallback((msg: string, variant: 'success' | 'error' = 'success') => {
        setToast({ id: Date.now(), msg, variant });
        setTimeout(() => setToast(null), 3200);
    }, []);

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        const results = await Promise.allSettled([
            adminApi.directOrders.orders.list(),
            adminApi.products.list(),
            adminApi.categories.refs(),
            adminApi.brands.refs(),
        ]);

        if (results[0].status === 'fulfilled') setOrders(results[0].value || []);
        if (results[1].status === 'fulfilled') {
            setProducts(
                (results[1].value || []).map((p) => ({
                    id: p.id,
                    name: p.name,
                    sku: p.slug || '',
                    image: p.images?.[0]?.url || '',
                    price: p.price,
                    compareAtPrice: p.compare_at_price,
                    stockQuantity: p.stock_quantity ?? 0,
                    lowStockThreshold: p.low_stock_threshold ?? 5,
                    category: p.category?.name || '',
                    categoryId: p.category?.id,
                    brand: p.brand?.name || '',
                    brandId: p.brand?.id,
                    isActive: p.is_active,
                    salesCount: p.sales_count ?? 0,
                    revenue: p.sales_volume ?? '0',
                    status: p.is_active ? 'Active' : 'Draft',
                })),
            );
        }
        if (results[2].status === 'fulfilled') setCategories(results[2].value || []);
        if (results[3].status === 'fulfilled') setBrands(results[3].value || []);

        if (results.every((r) => r.status === 'rejected')) {
            const first = results[0] as PromiseRejectedResult;
            setError(first.reason instanceof Error ? first.reason.message : 'Failed to load data');
        }
        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        void load(false);
    }, [load]);

    const filteredProducts = useMemo(() => {
        let list = products;
        const q = productSearch.trim().toLowerCase();
        if (q) {
            list = list.filter(
                (p) =>
                    String(p.name || '').toLowerCase().includes(q) ||
                    String(p.sku || '').toLowerCase().includes(q) ||
                    String(p.brand || '').toLowerCase().includes(q) ||
                    String(p.category || '').toLowerCase().includes(q),
            );
        }
        if (productStatusFilter === 'Active') list = list.filter((p) => p.isActive);
        else if (productStatusFilter === 'Draft') list = list.filter((p) => !p.isActive);
        else if (productStatusFilter === 'Out of stock') list = list.filter((p) => p.stockQuantity === 0);
        else if (productStatusFilter === 'Low stock')
            list = list.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold);

        if (productStockFilter === 'In stock') list = list.filter((p) => p.stockQuantity > p.lowStockThreshold);
        else if (productStockFilter === 'Low stock')
            list = list.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold);
        else if (productStockFilter === 'Out of stock') list = list.filter((p) => p.stockQuantity === 0);

        return list;
    }, [products, productSearch, productStatusFilter, productStockFilter]);



    const handleAdvanceOrder = async (order: AdminDirectOrder, next: AdminDirectOrderStatus) => {
        try {
            const updated = await adminApi.directOrders.orders.advance(order.reference, { status: next });
            setOrders((prev) => prev.map((o) => (o.reference === order.reference ? updated : o)));
            if (selectedOrder?.reference === order.reference) {
                setSelectedOrder(updated);
            }
            showToast(`Order ${order.reference} moved to ${next}`);
        } catch (e) {
            showToast(e instanceof Error ? e.message : 'Failed to update order', 'error');
        }
    };

    const handleDeleteProduct = async (product: NormalizedProduct) => {
        try {
            await adminApi.products.remove(String(product.id));
            setProducts((prev) => prev.filter((p) => p.id !== product.id));
            showToast(`${product.name} removed`);
        } catch (e) {
            showToast(e instanceof Error ? e.message : 'Failed to remove product', 'error');
        }
    };

    const handleCreateProduct = async (payload: AdminDirectProductWrite) => {
        try {
            const created = await adminApi.products.create({
                name: payload.name,
                description: payload.description || '',
                brand_id: payload.brandId ?? 0,
                category_id: payload.categoryId ?? 0,
                price: String(Number(payload.price) || 0),
                compare_at_price: payload.compareAtPrice ? String(Number(payload.compareAtPrice)) : null,
                stock_quantity: Number(payload.stockQuantity) || 0,
                low_stock_threshold: Number(payload.lowStockThreshold) || 5,
                is_active: payload.status === 'Active',
                images: payload.image ? [{ url: payload.image, is_primary: true, sort_order: 0 }] : [],
            });
            setProducts((prev) => [
                {
                    id: created.id,
                    name: created.name,
                    sku: created.slug || '',
                    image: created.images?.[0]?.url || '',
                    price: created.price,
                    compareAtPrice: created.compare_at_price,
                    stockQuantity: created.stock_quantity ?? 0,
                    lowStockThreshold: created.low_stock_threshold ?? 5,
                    category: created.category?.name || '',
                    categoryId: created.category?.id,
                    brand: created.brand?.name || '',
                    brandId: created.brand?.id,
                    isActive: created.is_active,
                    salesCount: created.sales_count ?? 0,
                    revenue: created.sales_volume ?? '0',
                    status: created.is_active ? 'Active' : 'Draft',
                },
                ...prev,
            ]);
            setShowAddProduct(false);
            showToast(`${created.name} added`);
        } catch (e) {
            showToast(e instanceof Error ? e.message : 'Failed to create product', 'error');
        }
    };



    return (
        <div className="space-y-2">
            {toast && (
                <div className="fixed bottom-3 right-3 left-3 sm:left-auto z-[110] bg-slate-900 text-white px-2 py-2 rounded flex items-center gap-2 text-[13px]">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="flex-1">{toast.msg}</span>
                </div>
            )}

            <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                        <h2 className="text-[13px] font-semibold text-slate-900 flex items-center gap-1.5">
                            <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                            Catalogue &amp; Fulfillment
                        </h2>
                        <p className="text-[13px] text-slate-500 mt-0.5">
                            Manage TikTok catalogue, variations, sync, and fulfilment.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button onClick={() => void load(true)} disabled={refreshing || loading} className={btnSecondary}>
                            <RefreshCw className={cn('w-3 h-3', refreshing && 'animate-spin')} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <button onClick={() => setShowAddProduct(true)} className={btnPrimary}>
                            <Plus className="w-3 h-3" /> Add product
                        </button>
                    </div>
                </div>

                <div className="px-2.5 pb-2 overflow-x-auto">
                    <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
                        {SECTIONS.map((s) => (
                            <button
                                key={s.id}
                                onClick={() => setSection(s.id)}
                                className={cn(
                                    'px-2.5 py-1.5 rounded text-[13px] font-medium whitespace-nowrap transition-colors',
                                    section === s.id ? 'bg-white text-blue-950' : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>
            </Card>

            {error && (
                <Card>
                    <div className="p-2 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-semibold text-slate-900">Couldn&apos;t load data</p>
                            <p className="text-[13px] text-slate-600 mt-0.5">{error}</p>
                        </div>
                        <button onClick={() => void load(true)} className="text-[13px] font-medium text-slate-900 hover:underline shrink-0">
                            Retry
                        </button>
                    </div>
                </Card>
            )}

            {loading ? (
                <Card>
                    <div className="p-4 flex items-center gap-2 text-[13px] text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
                    </div>
                </Card>
            ) : (
                <>
                    {section === 'products' && (
                        <Card>
                            <CardHeader
                                title="Product catalogue"
                                subtitle={`${filteredProducts.length} product${filteredProducts.length === 1 ? '' : 's'}`}
                                action={
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                                            <input
                                                value={productSearch}
                                                onChange={(e) => setProductSearch(e.target.value)}
                                                placeholder="Search products…"
                                                className={cn(inputCls, 'w-48 pl-7')}
                                            />
                                        </div>
                                        <select
                                            value={productStatusFilter}
                                            onChange={(e) => setProductStatusFilter(e.target.value as (typeof PRODUCT_STATUS_FILTERS)[number])}
                                            className={cn(inputCls, 'w-32')}
                                        >
                                            {PRODUCT_STATUS_FILTERS.map((s) => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                        <select
                                            value={productStockFilter}
                                            onChange={(e) => setProductStockFilter(e.target.value as (typeof STOCK_BUCKETS)[number])}
                                            className={cn(inputCls, 'w-32')}
                                        >
                                            {STOCK_BUCKETS.map((s) => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                        <button onClick={() => setShowAddProduct(true)} className={btnPrimary}>
                                            <Plus className="w-3 h-3" /> Add
                                        </button>
                                    </div>
                                }
                            />
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-[13px] min-w-[900px]">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[13px] uppercase">
                                            <th className="py-2 px-2 font-medium">Product</th>
                                            <th className="py-2 px-2 font-medium">SKU</th>
                                            <th className="py-2 px-2 font-medium">Category</th>
                                            <th className="py-2 px-2 font-medium text-right">Price</th>
                                            <th className="py-2 px-2 font-medium text-right">Stock</th>
                                            <th className="py-2 px-2 font-medium">Status</th>
                                            <th className="py-2 px-2 font-medium text-right">Sales</th>
                                            <th className="py-2 px-2 w-16" />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredProducts.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="py-6 text-center text-slate-400 text-[13px]">
                                                    No products match your filters.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProducts.map((p) => (
                                                <tr key={String(p.id)} className="hover:bg-slate-50">
                                                    <td className="py-2 px-2">
                                                        <div className="flex items-center gap-2">
                                                            <Thumb src={p.image} className="w-8 h-8" />
                                                            <div className="min-w-0">
                                                                <p className="font-medium text-slate-900 truncate max-w-[220px]">{p.name}</p>
                                                                {p.brand && <p className="text-[13px] text-slate-400 truncate">{p.brand}</p>}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2 font-mono text-[13px] text-slate-500">{p.sku || '—'}</td>
                                                    <td className="py-2 px-2 text-slate-600 truncate max-w-[140px]">{p.category || '—'}</td>
                                                    <td className="py-2 px-2 text-right font-mono text-slate-900">{KES(p.price)}</td>
                                                    <td className="py-2 px-2 text-right">
                                                        <span
                                                            className={cn(
                                                                'font-mono font-semibold tabular-nums',
                                                                p.stockQuantity === 0
                                                                    ? 'text-red-600'
                                                                    : p.stockQuantity <= p.lowStockThreshold
                                                                        ? 'text-amber-700'
                                                                        : 'text-slate-700',
                                                            )}
                                                        >
                                                            {p.stockQuantity}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <StatusBadge label={p.isActive ? 'Active' : 'Draft'} variant={p.isActive ? 'success' : 'neutral'} />
                                                    </td>
                                                    <td className="py-2 px-2 text-right">
                                                        <p className="font-medium text-slate-900 tabular-nums">{p.salesCount}</p>
                                                        <p className="text-[13px] text-slate-400 tabular-nums">{KES(p.revenue)}</p>
                                                    </td>
                                                    <td className="py-2 px-2 text-right">
                                                        <button className={iconBtn} onClick={() => void handleDeleteProduct(p)} aria-label="Delete product">
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    )}

                    {section === 'variations' && (
                        <Card>
                            <CardHeader title="Variations" subtitle="Product variants and attributes" />
                            <div className="p-2">
                                <EmptyCard
                                    icon={<Layers className="w-5 h-5" />}
                                    title="No variations configured"
                                    description="Product variations (size, color, model) will appear here once defined on products."
                                />
                            </div>
                        </Card>
                    )}

                    {section === 'sync' && (
                        <Card>
                            <CardHeader title="TikTok catalogue sync" subtitle="Push and pull catalogue information with TikTok" />
                            <div className="p-2 space-y-2">
                                <div className="bg-slate-50 border border-slate-200 rounded p-2 flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <p className="text-[13px] font-medium text-slate-900">Sync status unavailable</p>
                                        <p className="text-[13px] text-slate-500 mt-0.5">
                                            TikTok Shop integration is not connected. Products will remain managed in your website catalogue.
                                        </p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                                    <Kpi icon={<Package className="w-3.5 h-3.5" />} label="Products" value={NUM(products.length)} />
                                    <Kpi icon={<CheckCircle2 className="w-3.5 h-3.5" />} label="Synced" value="—" />
                                    <Kpi icon={<AlertCircle className="w-3.5 h-3.5" />} label="Failed" value="—" />
                                    <Kpi icon={<Clock className="w-3.5 h-3.5" />} label="Last sync" value="—" />
                                </div>
                            </div>
                        </Card>
                    )}

                    {section === 'fulfillment' && (
                        <Card>
                            <CardHeader title="Fulfillment queue" subtitle="Orders by fulfillment stage" />
                            <div className="p-2 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
                                {(['Paid', 'Awaiting Shipment', 'Shipped', 'Delivered'] as const).map((stage) => {
                                    const list = orders.filter((o) => o.status === stage);
                                    return (
                                        <div key={stage} className="bg-slate-50 border border-slate-200 rounded flex flex-col">
                                            <div className="px-2 py-1.5 border-b border-slate-200 flex items-center justify-between">
                                                <StatusBadge
                                                    label={stage}
                                                    variant={stage === 'Delivered' ? 'success' : stage === 'Shipped' ? 'info' : 'warning'}
                                                />
                                                <span className="text-[13px] text-slate-500 tabular-nums">{list.length}</span>
                                            </div>
                                            <div className="p-1.5 space-y-1.5 flex-1 min-h-[120px]">
                                                {list.length === 0 ? (
                                                    <p className="text-[13px] text-slate-400 text-center py-4">Empty</p>
                                                ) : (
                                                    list.map((o) => (
                                                        <button
                                                            key={o.reference}
                                                            onClick={() => setSelectedOrder(o)}
                                                            className="w-full text-left bg-white border border-slate-200 rounded p-1.5 hover:border-slate-300"
                                                        >
                                                            <p className="text-[13px] font-mono font-medium text-slate-900 truncate">{o.reference}</p>
                                                            <p className="text-[13px] text-slate-600 truncate">{o.customerName}</p>
                                                            <p className="text-[13px] text-slate-400 tabular-nums">{KES(o.total)}</p>
                                                        </button>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </Card>
                    )}

                </>
            )}

            {selectedOrder && (
                <Modal onClose={() => setSelectedOrder(null)} title={`Order ${selectedOrder.reference}`} subtitle={selectedOrder.customerName}>
                    <div className="space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <MiniStat label="Total" value={KES(selectedOrder.total)} />
                            <MiniStat label="Status" value={selectedOrder.status} />
                            <MiniStat label="Source" value={sourceLabel(selectedOrder.source)} />
                            <MiniStat label="Created" value={formatDate(selectedOrder.createdAt)} />
                        </div>
                        <Card>
                            <CardHeader title="Items" />
                            <div className="p-2 space-y-1">
                                {(selectedOrder.items || []).map((it, i) => (
                                    <div key={i} className="flex items-center gap-2 p-1.5 border-b border-slate-100 last:border-0">
                                        <Thumb src={it.image} className="w-8 h-8" />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[13px] font-medium text-slate-900 truncate">{it.productName}</p>
                                            <p className="text-[13px] text-slate-500 font-mono truncate">{it.sku}</p>
                                        </div>
                                        <p className="text-[13px] text-slate-500 tabular-nums">×{it.quantity}</p>
                                        <p className="text-[13px] font-medium text-slate-900 tabular-nums">{KES(it.price)}</p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                            <button onClick={() => setSelectedOrder(null)} className={btnSecondary}>Close</button>
                            {selectedOrder.status === 'Paid' && (
                                <button onClick={() => void handleAdvanceOrder(selectedOrder, 'Awaiting Shipment')} className={btnPrimary}>
                                    Mark packed
                                </button>
                            )}
                            {selectedOrder.status === 'Awaiting Shipment' && (
                                <button onClick={() => void handleAdvanceOrder(selectedOrder, 'Shipped')} className={btnPrimary}>
                                    Ship
                                </button>
                            )}
                            {selectedOrder.status === 'Shipped' && (
                                <button onClick={() => void handleAdvanceOrder(selectedOrder, 'Delivered')} className={btnSecondary}>
                                    Delivered
                                </button>
                            )}
                        </div>
                    </div>
                </Modal>
            )}

            {showAddProduct && (
                <AddProductModal
                    categories={categories}
                    brands={brands}
                    onClose={() => setShowAddProduct(false)}
                    onSubmit={handleCreateProduct}
                />
            )}


        </div>
    );
}

function AddProductModal({
    categories,
    brands,
    onClose,
    onSubmit,
}: {
    categories: CategoryRef[];
    brands: BrandRef[];
    onClose: () => void;
    onSubmit: (payload: AdminDirectProductWrite) => void;
}) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [sku, setSku] = useState('');
    const [price, setPrice] = useState('');
    const [compareAtPrice, setCompareAtPrice] = useState('');
    const [stockQuantity, setStockQuantity] = useState('0');
    const [lowStockThreshold, setLowStockThreshold] = useState('5');
    const [brandId, setBrandId] = useState(brands[0]?.id || 0);
    const [categoryId, setCategoryId] = useState(categories[0]?.id || 0);
    const [status, setStatus] = useState<AdminDirectProductStatus>('Active');
    const [image, setImage] = useState('');

    return (
        <Modal onClose={onClose} title="Add product" subtitle="Create a new product in the catalogue">
            <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Field label="Name" required>
                        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
                    </Field>
                    <Field label="SKU">
                        <input className={inputCls} value={sku} onChange={(e) => setSku(e.target.value)} />
                    </Field>
                    <Field label="Price" required>
                        <input type="number" className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} />
                    </Field>
                    <Field label="Compare-at price">
                        <input type="number" className={inputCls} value={compareAtPrice} onChange={(e) => setCompareAtPrice(e.target.value)} />
                    </Field>
                    <Field label="Stock quantity">
                        <input type="number" className={inputCls} value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} />
                    </Field>
                    <Field label="Low-stock threshold">
                        <input type="number" className={inputCls} value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} />
                    </Field>
                    <Field label="Brand">
                        <select className={inputCls} value={brandId} onChange={(e) => setBrandId(Number(e.target.value))}>
                            <option value={0}>—</option>
                            {brands.map((b) => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Category">
                        <select className={inputCls} value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
                            <option value={0}>—</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Status">
                        <select
                            className={inputCls}
                            value={status}
                            onChange={(e) => setStatus(e.target.value as AdminDirectProductStatus)}
                        >
                            <option value="Active">Active</option>
                            <option value="Draft">Draft</option>
                        </select>
                    </Field>
                    <Field label="Image URL">
                        <input className={inputCls} value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
                    </Field>
                </div>
                <Field label="Description">
                    <textarea className={cn(inputCls, 'min-h-[70px]')} value={description} onChange={(e) => setDescription(e.target.value)} />
                </Field>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                    <button onClick={onClose} className={btnSecondary}>Cancel</button>
                    <button
                        onClick={() =>
                            onSubmit({
                                name,
                                description,
                                sku,
                                price,
                                compareAtPrice,
                                stockQuantity: Number(stockQuantity) || 0,
                                lowStockThreshold: Number(lowStockThreshold) || 5,
                                brandId,
                                categoryId,
                                status,
                                image,
                            })
                        }
                        disabled={!name || !price}
                        className={btnPrimary}
                    >
                        <CheckCircle2 className="w-3 h-3" /> Save product
                    </button>
                </div>
            </div>
        </Modal>
    );
}
