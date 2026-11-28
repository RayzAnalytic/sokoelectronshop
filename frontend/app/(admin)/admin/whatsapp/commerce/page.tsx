'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { adminApi } from '@/lib/admin-api';
import {
    Loader2,
    AlertCircle,
    CheckCircle2,
    Search,
    Image as ImageIcon,
    ExternalLink,
    RotateCw,
    Send,
    ChevronDown,
    ChevronRight,
    X,
} from 'lucide-react';

type Tab = 'catalogue' | 'sync' | 'sharing' | 'campaigns';

type SyncStatus =
    | 'synced'
    | 'pending'
    | 'syncing'
    | 'failed'
    | 'not_eligible'
    | 'unavailable'
    | 'archived';

type ProductStatus = 'active' | 'draft' | 'archived';

type Product = {
    id: string;
    name: string;
    sku: string;
    imageUrl: string | null;
    price: number;
    salePrice: number | null;
    currency: string;
    category: string | null;
    variations: number;
    stock: number;
    productStatus: ProductStatus;
    productUrl: string;
    syncStatus: SyncStatus;
    metaItemId: string | null;
    lastSyncedAt: string | null;
    syncError: string | null;
};

type CatalogueInfo = {
    connected: boolean;
    catalogueId: string | null;
    catalogueName: string | null;
    lastSyncAt: string | null;
    syncEnabled: boolean;
    requiredAction: string | null;
};

type CampaignStatus =
    | 'draft'
    | 'scheduled'
    | 'running'
    | 'paused'
    | 'completed'
    | 'failed'
    | 'cancelled';

type Campaign = {
    id: string;
    name: string;
    objective: string;
    templateName: string;
    audienceLabel: string;
    productCount: number;
    discountCode: string | null;
    startAt: string | null;
    endAt: string | null;
    status: CampaignStatus;
    estimatedRecipients: number;
    metrics: {
        submitted: number;
        delivered: number;
        read: number;
        failed: number;
        clicks: number;
        visits: number;
        orders: number;
        revenue: number;
        cost: number;
        currency: string;
    } | null;
};

const TABS: Array<{ key: Tab; label: string }> = [
    { key: 'catalogue', label: 'Catalogue' },
    { key: 'sync', label: 'Sync status' },
    { key: 'sharing', label: 'Share product' },
    { key: 'campaigns', label: 'Campaigns' },
];

const SYNC_META: Record<
    SyncStatus,
    { label: string; bg: string; text: string; border: string }
> = {
    synced: {
        label: 'Synced',
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
    },
    pending: {
        label: 'Pending',
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
    },
    syncing: {
        label: 'Syncing',
        bg: 'bg-blue-50',
        text: 'text-blue-800',
        border: 'border-blue-200',
    },
    failed: {
        label: 'Failed',
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
    },
    not_eligible: {
        label: 'Not eligible',
        bg: 'bg-slate-50',
        text: 'text-slate-600',
        border: 'border-slate-200',
    },
    unavailable: {
        label: 'Unavailable',
        bg: 'bg-slate-50',
        text: 'text-slate-600',
        border: 'border-slate-200',
    },
    archived: {
        label: 'Archived',
        bg: 'bg-slate-100',
        text: 'text-slate-600',
        border: 'border-slate-200',
    },
};

const CAMPAIGN_META: Record<
    CampaignStatus,
    { label: string; bg: string; text: string; border: string }
> = {
    draft: {
        label: 'Draft',
        bg: 'bg-slate-50',
        text: 'text-slate-600',
        border: 'border-slate-200',
    },
    scheduled: {
        label: 'Scheduled',
        bg: 'bg-blue-50',
        text: 'text-blue-800',
        border: 'border-blue-200',
    },
    running: {
        label: 'Running',
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
    },
    paused: {
        label: 'Paused',
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
    },
    completed: {
        label: 'Completed',
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-200',
    },
    failed: {
        label: 'Failed',
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
    },
    cancelled: {
        label: 'Cancelled',
        bg: 'bg-slate-100',
        text: 'text-slate-600',
        border: 'border-slate-200',
    },
};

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

function formatDate(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatCurrency(v: number, currency = 'KES'): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'KES',
        maximumFractionDigits: 2,
    }).format(v);
}

function SyncPill({ status }: { status: SyncStatus }) {
    const m = SYNC_META[status] ?? SYNC_META.pending;
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded border text-[12px] font-medium ${m.bg} ${m.border} ${m.text}`}
        >
            {m.label}
        </span>
    );
}

function CampaignPill({ status }: { status: CampaignStatus }) {
    const m = CAMPAIGN_META[status] ?? CAMPAIGN_META.draft;
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded border text-[12px] font-medium ${m.bg} ${m.border} ${m.text}`}
        >
            {m.label}
        </span>
    );
}

function CatalogueConnectionBar({
    catalogue,
    loading,
    onRefresh,
}: {
    catalogue: CatalogueInfo | null;
    loading: boolean;
    onRefresh: () => void;
}) {
    if (loading) {
        return (
            <div className="bg-white border border-slate-200 rounded px-2 py-2 flex items-center gap-2 text-[13px] text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking catalogue connection…
            </div>
        );
    }

    if (!catalogue || !catalogue.connected) {
        return (
            <div className="bg-white border border-slate-200 rounded px-2 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900">
                        Catalogue not connected
                    </p>
                    <p className="text-[12px] text-slate-500">
                        {catalogue?.requiredAction || 'Connect your store catalogue in WhatsApp settings.'}
                    </p>
                </div>
                <Link
                    href="/admin/whatsapp/analytics?tab=catalogue"
                    className="inline-flex items-center justify-center bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-3 rounded text-[13px] transition"
                >
                    Open settings
                </Link>
            </div>
        );
    }

    return (
        <div className="bg-white border border-slate-200 rounded px-2 py-2 flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-slate-900">
                        {catalogue.catalogueName ?? 'Main Catalog'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[12px] font-medium bg-emerald-50 border-emerald-200 text-emerald-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Connected
                    </span>
                    {!catalogue.syncEnabled && (
                        <span className="text-[12px] text-amber-700">Auto-sync paused</span>
                    )}
                </div>
                <p className="text-[12px] text-slate-500 mt-0.5">
                    {catalogue.catalogueId
                        ? `Meta ID: ${catalogue.catalogueId}`
                        : 'Linked to main Product Catalogue'}
                    {' · '}Last sync {formatRelative(catalogue.lastSyncAt)}
                </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
                <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                    <RotateCw className="w-3.5 h-3.5" />
                    Refresh
                </button>
                <Link
                    href="/admin/products"
                    className="inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium transition"
                >
                    Main catalog
                </Link>
            </div>
        </div>
    );
}

function CatalogueTab({
    products,
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    syncFilter,
    setSyncFilter,
    onSyncNow,
    syncingIds,
    catalogue,
    catalogueLoading,
    onRefreshCatalogue,
}: {
    products: Product[];
    loading: boolean;
    error: string;
    search: string;
    setSearch: (v: string) => void;
    statusFilter: 'all' | ProductStatus;
    setStatusFilter: (v: 'all' | ProductStatus) => void;
    syncFilter: 'all' | SyncStatus;
    setSyncFilter: (v: 'all' | SyncStatus) => void;
    onSyncNow: (id: string) => void;
    syncingIds: Set<string>;
    catalogue: CatalogueInfo | null;
    catalogueLoading: boolean;
    onRefreshCatalogue: () => void;
}) {
    return (
        <div className="space-y-2">
            <CatalogueConnectionBar
                catalogue={catalogue}
                loading={catalogueLoading}
                onRefresh={onRefreshCatalogue}
            />

            <div className="bg-white border border-slate-200 rounded px-2 py-2 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search products by name or SKU…"
                            className="w-full bg-white border border-slate-200 rounded pl-9 pr-9 py-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-950/20 focus:border-blue-950/40"
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch('')}
                                aria-label="Clear search"
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as 'all' | ProductStatus)}
                        className="bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-950/20 focus:border-blue-950/40"
                    >
                        <option value="all">All status</option>
                        <option value="active">Active</option>
                        <option value="draft">Draft</option>
                        <option value="archived">Archived</option>
                    </select>
                    <select
                        value={syncFilter}
                        onChange={(e) => setSyncFilter(e.target.value as 'all' | SyncStatus)}
                        className="bg-white border border-slate-200 rounded px-3 py-3 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-950/20 focus:border-blue-950/40"
                    >
                        <option value="all">All sync</option>
                        <option value="synced">Synced</option>
                        <option value="pending">Pending</option>
                        <option value="syncing">Syncing</option>
                        <option value="failed">Failed</option>
                        <option value="not_eligible">Not eligible</option>
                        <option value="unavailable">Unavailable</option>
                        <option value="archived">Archived</option>
                    </select>
                </div>

                {loading ? (
                    <div className="space-y-2">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-14 bg-slate-50 rounded animate-pulse" />
                        ))}
                    </div>
                ) : error ? (
                    <div className="px-2 py-2 text-[13px] text-rose-600 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        {error}
                    </div>
                ) : products.length === 0 ? (
                    <div className="py-6 text-center text-[13px] text-slate-500">
                        No products match these filters.
                    </div>
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {products.map((p) => (
                            <li key={p.id} className="py-2 first:pt-0 last:pb-0">
                                <div className="flex items-center gap-2">
                                    {p.imageUrl ? (
                                        <img
                                            src={p.imageUrl}
                                            alt={p.name}
                                            className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0"
                                        />
                                    ) : (
                                        <div className="w-10 h-10 rounded bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                                            <ImageIcon className="w-4 h-4" />
                                        </div>
                                    )}

                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Link
                                                href="/admin/products"
                                                className="text-[13px] font-medium text-slate-900 truncate hover:text-blue-950"
                                            >
                                                {p.name}
                                            </Link>
                                            <SyncPill status={p.syncStatus} />
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
                                            <span className="font-mono">{p.sku}</span>
                                            <span>·</span>
                                            <span className="font-medium text-slate-700">
                                                {formatCurrency(p.salePrice ?? p.price, p.currency)}
                                            </span>
                                            <span>·</span>
                                            <span className={p.stock > 0 ? 'text-slate-600' : 'text-rose-600'}>
                                                {p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}
                                            </span>
                                            {p.category && (
                                                <>
                                                    <span>·</span>
                                                    <span>{p.category}</span>
                                                </>
                                            )}
                                        </div>
                                        {p.syncError && (
                                            <p className="text-[12px] text-rose-600 truncate">{p.syncError}</p>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {p.productUrl && (
                                            <Link
                                                href={p.productUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="px-3 py-3 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
                                                title="View on storefront"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                            </Link>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => onSyncNow(p.id)}
                                            disabled={syncingIds.has(p.id) || p.syncStatus === 'syncing'}
                                            className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
                                        >
                                            {syncingIds.has(p.id) || p.syncStatus === 'syncing' ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <RotateCw className="w-3.5 h-3.5" />
                                            )}
                                            Sync
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}

function SyncTab({
    products,
    loading,
    error,
    onSyncNow,
    syncingIds,
}: {
    products: Product[];
    loading: boolean;
    error: string;
    onSyncNow: (id: string) => void;
    syncingIds: Set<string>;
}) {
    const attention = products.filter(
        (p) => p.syncStatus === 'failed' || p.syncStatus === 'pending',
    );
    const synced = products.filter((p) => p.syncStatus === 'synced');

    return (
        <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
                <div className="bg-white border border-slate-200 rounded px-2 py-2">
                    <p className="text-[12px] text-slate-500">Synced</p>
                    <p className="text-[16px] font-semibold text-emerald-600">{synced.length}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded px-2 py-2">
                    <p className="text-[12px] text-slate-500">Needs attention</p>
                    <p className={`text-[16px] font-semibold ${attention.length > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                        {attention.length}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded px-2 py-2">
                    <p className="text-[12px] text-slate-500">Total</p>
                    <p className="text-[16px] font-semibold text-slate-900">{products.length}</p>
                </div>
            </div>

            {loading ? (
                <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-14 bg-white border border-slate-200 rounded animate-pulse" />
                    ))}
                </div>
            ) : error ? (
                <div className="bg-rose-50 border border-rose-200 rounded px-2 py-2 text-[13px] text-rose-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                </div>
            ) : (
                <div className="bg-white border border-slate-200 rounded px-2 py-2 overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-slate-100 text-[12px] text-slate-500">
                                <th className="text-left font-medium px-2 py-2">Product</th>
                                <th className="text-left font-medium px-2 py-2">SKU</th>
                                <th className="text-left font-medium px-2 py-2 hidden md:table-cell">Price</th>
                                <th className="text-left font-medium px-2 py-2 hidden md:table-cell">Stock</th>
                                <th className="text-left font-medium px-2 py-2 hidden lg:table-cell">Last sync</th>
                                <th className="text-left font-medium px-2 py-2">Status</th>
                                <th className="text-right font-medium px-2 py-2">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {products.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-2 py-6 text-center text-[13px] text-slate-500">
                                        No products available.
                                    </td>
                                </tr>
                            ) : (
                                products.map((p) => (
                                    <tr key={p.id} className="hover:bg-slate-50">
                                        <td className="px-2 py-2 text-[13px] text-slate-800 max-w-[220px] truncate">
                                            {p.name}
                                        </td>
                                        <td className="px-2 py-2 text-[12px] text-slate-600 font-mono whitespace-nowrap">
                                            {p.sku}
                                        </td>
                                        <td className="px-2 py-2 text-[12px] text-slate-700 whitespace-nowrap hidden md:table-cell">
                                            {formatCurrency(p.salePrice ?? p.price, p.currency)}
                                        </td>
                                        <td className="px-2 py-2 text-[12px] whitespace-nowrap hidden md:table-cell">
                                            <span className={p.stock > 0 ? 'text-slate-700' : 'text-rose-600'}>
                                                {p.stock > 0 ? p.stock : 'Out'}
                                            </span>
                                        </td>
                                        <td className="px-2 py-2 text-[12px] text-slate-600 whitespace-nowrap hidden lg:table-cell">
                                            {formatRelative(p.lastSyncedAt)}
                                        </td>
                                        <td className="px-2 py-2">
                                            <SyncPill status={p.syncStatus} />
                                        </td>
                                        <td className="px-2 py-2 text-right">
                                            <button
                                                type="button"
                                                onClick={() => onSyncNow(p.id)}
                                                disabled={syncingIds.has(p.id) || p.syncStatus === 'syncing'}
                                                className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                            >
                                                {syncingIds.has(p.id) || p.syncStatus === 'syncing' ? (
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                    <RotateCw className="w-3.5 h-3.5" />
                                                )}
                                                Retry
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

function SharingTab({
    products,
    loading,
}: {
    products: Product[];
    loading: boolean;
}) {
    const [search, setSearch] = useState('');
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [shareMode, setShareMode] = useState<'native' | 'link'>('link');
    const [sharing, setSharing] = useState(false);
    const [shareError, setShareError] = useState('');
    const [shareSuccess, setShareSuccess] = useState('');

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return products.filter((p) => p.productStatus === 'active').slice(0, 18);
        return products
            .filter(
                (p) =>
                    p.productStatus === 'active' &&
                    (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
            )
            .slice(0, 18);
    }, [products, search]);

    const handleShare = async () => {
        if (!selectedProduct) return;
        setSharing(true);
        setShareError('');
        setShareSuccess('');
        try {
            await adminApi.whatsapp.commerce.shareProduct({
                product_id: selectedProduct.id,
                mode: shareMode,
            });
            setShareSuccess('Product prepared for the WhatsApp Inbox.');
        } catch {
            setShareError('Could not prepare product for sharing.');
        } finally {
            setSharing(false);
        }
    };

    return (
        <div className="space-y-2">
            <div className="bg-white border border-slate-200 rounded px-2 py-2 space-y-2">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search products to share…"
                        className="w-full bg-white border border-slate-200 rounded pl-9 pr-9 py-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-950/20 focus:border-blue-950/40"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>

                {loading ? (
                    <div className="space-y-2">
                        {Array.from({ length: 3 }).map((_, i) => (
                            <div key={i} className="h-12 bg-slate-50 rounded animate-pulse" />
                        ))}
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="py-6 text-center text-[13px] text-slate-500">
                        No products available to share.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {filtered.map((p) => {
                            const active = selectedProduct?.id === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setSelectedProduct(p)}
                                    className={`flex items-center gap-2 px-3 py-3 rounded border text-left transition ${active ? 'border-blue-950 bg-blue-50/60' : 'border-slate-200 hover:bg-slate-50'}`}
                                >
                                    {p.imageUrl ? (
                                        <img
                                            src={p.imageUrl}
                                            alt={p.name}
                                            className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0"
                                        />
                                    ) : (
                                        <div className="w-9 h-9 rounded bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                                            <ImageIcon className="w-4 h-4" />
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13px] font-medium text-slate-900 truncate">
                                            {p.name}
                                        </p>
                                        <p className="text-[12px] text-slate-500 truncate">
                                            {formatCurrency(p.salePrice ?? p.price, p.currency)} · {p.stock > 0 ? `${p.stock} left` : 'Out of stock'}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {selectedProduct && (
                <div className="bg-white border border-slate-200 rounded px-2 py-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-slate-900 truncate">
                            {selectedProduct.name}
                        </p>
                        <button
                            type="button"
                            onClick={() => setSelectedProduct(null)}
                            aria-label="Clear selection"
                            className="text-slate-500 hover:text-slate-900"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setShareMode('link')}
                            className={`px-3 py-3 rounded border text-[13px] transition ${shareMode === 'link' ? 'border-blue-950 bg-blue-50/60 text-blue-950 font-medium' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
                        >
                            Website product link
                        </button>
                        <button
                            type="button"
                            onClick={() => setShareMode('native')}
                            className={`px-3 py-3 rounded border text-[13px] transition ${shareMode === 'native' ? 'border-blue-950 bg-blue-50/60 text-blue-950 font-medium' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
                        >
                            Native WhatsApp card
                        </button>
                    </div>

                    {shareMode === 'native' && !selectedProduct.metaItemId && (
                        <p className="text-[12px] text-amber-700">
                            Native WhatsApp card requires a synced Meta item ID. Use Website product link otherwise.
                        </p>
                    )}

                    {shareError && (
                        <div className="bg-rose-50 border border-rose-200 rounded px-2 py-2 text-[12px] text-rose-700 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            {shareError}
                        </div>
                    )}

                    {shareSuccess && (
                        <div className="bg-emerald-50 border border-emerald-200 rounded px-2 py-2 text-[12px] text-emerald-700 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{shareSuccess}</span>
                            <Link href="/admin/whatsapp/inbox" className="ml-auto font-medium underline">
                                Open Inbox
                            </Link>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleShare}
                        disabled={sharing || (shareMode === 'native' && !selectedProduct.metaItemId)}
                        className="inline-flex items-center justify-center gap-2 w-full bg-blue-950 hover:bg-blue-900 text-white font-medium px-3 py-3 rounded text-[13px] transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {sharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        Prepare in Inbox
                    </button>
                </div>
            )}
        </div>
    );
}

function CampaignsTab({
    campaigns,
    loading,
    error,
    onRefresh,
}: {
    campaigns: Campaign[];
    loading: boolean;
    error: string;
    onRefresh: () => void;
}) {
    const [expanded, setExpanded] = useState<string | null>(null);

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-slate-900">Campaigns</p>
                <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                    <RotateCw className="w-3.5 h-3.5" />
                    Refresh
                </button>
            </div>

            {loading ? (
                <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="h-16 bg-white border border-slate-200 rounded animate-pulse" />
                    ))}
                </div>
            ) : error ? (
                <div className="bg-rose-50 border border-rose-200 rounded px-2 py-2 text-[13px] text-rose-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                </div>
            ) : campaigns.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded px-2 py-6 text-center text-[13px] text-slate-500">
                    No campaigns yet.
                </div>
            ) : (
                <div className="space-y-2">
                    {campaigns.map((c) => {
                        const isOpen = expanded === c.id;
                        return (
                            <div key={c.id} className="bg-white border border-slate-200 rounded px-2 py-2 space-y-2">
                                <button
                                    type="button"
                                    onClick={() => setExpanded(isOpen ? null : c.id)}
                                    className="w-full text-left px-3 py-3 rounded hover:bg-slate-50 transition"
                                >
                                    <div className="flex items-center gap-2">
                                        <p className="text-[13px] font-medium text-slate-900 truncate">
                                            {c.name}
                                        </p>
                                        <CampaignPill status={c.status} />
                                        <span className="flex-1" />
                                        {c.startAt && (
                                            <span className="hidden sm:inline text-[12px] text-slate-500">
                                                {formatDate(c.startAt)}
                                                {c.endAt && ` – ${formatDate(c.endAt)}`}
                                            </span>
                                        )}
                                        {isOpen ? (
                                            <ChevronDown className="w-4 h-4 text-slate-400" />
                                        ) : (
                                            <ChevronRight className="w-4 h-4 text-slate-400" />
                                        )}
                                    </div>
                                    <p className="text-[12px] text-slate-500 truncate mt-0.5">
                                        {c.templateName} · {c.audienceLabel} · {c.productCount} products
                                    </p>
                                </button>

                                {isOpen && (
                                    <div className="border-t border-slate-100 pt-2">
                                        {c.metrics ? (
                                            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                                                <MetricCell label="Submitted" value={c.metrics.submitted} />
                                                <MetricCell label="Delivered" value={c.metrics.delivered} />
                                                <MetricCell label="Read" value={c.metrics.read} />
                                                <MetricCell
                                                    label="Failed"
                                                    value={c.metrics.failed}
                                                    danger={c.metrics.failed > 0}
                                                />
                                                <MetricCell label="Orders" value={c.metrics.orders} />
                                                <MetricCell
                                                    label="Revenue"
                                                    value={formatCurrency(c.metrics.revenue, c.metrics.currency)}
                                                />
                                            </div>
                                        ) : (
                                            <p className="text-[12px] text-slate-500 px-2 py-2">
                                                No performance data yet.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function MetricCell({
    label,
    value,
    danger,
}: {
    label: string;
    value: number | string;
    danger?: boolean;
}) {
    return (
        <div className="bg-slate-50 rounded px-2 py-2">
            <p className="text-[12px] text-slate-500">{label}</p>
            <p className={`text-[13px] font-semibold mt-0.5 ${danger ? 'text-rose-600' : 'text-slate-900'}`}>
                {value}
            </p>
        </div>
    );
}

export default function WhatsAppCommercePage() {
    const [tab, setTab] = useState<Tab>('catalogue');

    const [catalogue, setCatalogue] = useState<CatalogueInfo | null>(null);
    const [catalogueLoading, setCatalogueLoading] = useState(true);

    const [products, setProducts] = useState<Product[]>([]);
    const [productsLoading, setProductsLoading] = useState(true);
    const [productsError, setProductsError] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
    const [syncFilter, setSyncFilter] = useState<'all' | SyncStatus>('all');
    const [syncingIds, setSyncingIds] = useState<Set<string>>(new Set());

    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [campaignsLoading, setCampaignsLoading] = useState(true);
    const [campaignsError, setCampaignsError] = useState('');

    const loadCatalogue = useCallback(async (signal?: AbortSignal) => {
        setCatalogueLoading(true);
        try {
            const res = await adminApi.whatsapp.commerce.catalogue(signal);
            setCatalogue(res);
        } catch (err) {
            if ((err as { name?: string })?.name === 'AbortError') return;
            setCatalogue(null);
        } finally {
            setCatalogueLoading(false);
        }
    }, []);

    const loadProducts = useCallback(
        async (signal?: AbortSignal) => {
            setProductsLoading(true);
            setProductsError('');
            try {
                const res = await adminApi.whatsapp.commerce.products(
                    {
                        ...(search.trim() ? { q: search.trim() } : {}),
                        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
                        ...(syncFilter !== 'all' ? { sync: syncFilter } : {}),
                    },
                    signal,
                );
                setProducts(res);
            } catch (err) {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setProductsError('Could not load products.');
            } finally {
                setProductsLoading(false);
            }
        },
        [search, statusFilter, syncFilter],
    );

    const loadCampaigns = useCallback(async (signal?: AbortSignal) => {
        setCampaignsLoading(true);
        setCampaignsError('');
        try {
            const res = await adminApi.whatsapp.commerce.campaigns(signal);
            setCampaigns(res);
        } catch (err) {
            if ((err as { name?: string })?.name === 'AbortError') return;
            setCampaignsError('Could not load campaigns.');
        } finally {
            setCampaignsLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        void loadCatalogue(controller.signal);
        return () => controller.abort();
    }, [loadCatalogue]);

    useEffect(() => {
        const controller = new AbortController();
        const t = setTimeout(() => void loadProducts(controller.signal), 250);
        return () => {
            clearTimeout(t);
            controller.abort();
        };
    }, [loadProducts]);

    useEffect(() => {
        if (tab !== 'campaigns') return;
        const controller = new AbortController();
        void loadCampaigns(controller.signal);
        return () => controller.abort();
    }, [tab, loadCampaigns]);

    const handleSyncNow = async (id: string) => {
        setSyncingIds((prev) => new Set(prev).add(id));
        try {
            await adminApi.whatsapp.commerce.syncProduct(id);
            await loadProducts();
        } catch {
            setProductsError('Could not sync product.');
        } finally {
            setSyncingIds((prev) => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        }
    };

    const handleRefresh = () => {
        if (tab === 'campaigns') {
            void loadCampaigns();
        } else {
            void loadCatalogue();
            void loadProducts();
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 px-2 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                    <h1 className="text-[15px] font-semibold text-slate-900">
                        Commerce &amp; Catalogue
                    </h1>
                    <p className="text-[12px] text-slate-500">
                        Sync your main store catalogue with WhatsApp.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                    <RotateCw className="w-3.5 h-3.5" />
                    Refresh
                </button>
            </div>

            <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
                {TABS.map((t) => {
                    const active = tab === t.key;
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTab(t.key)}
                            className={`px-3 py-3 text-[13px] border-b-2 -mb-px transition whitespace-nowrap ${active ? 'border-blue-950 text-blue-950 font-semibold' : 'border-transparent text-slate-600 hover:text-slate-900'}`}
                        >
                            {t.label}
                        </button>
                    );
                })}
            </div>

            {tab === 'catalogue' && (
                <CatalogueTab
                    products={products}
                    loading={productsLoading}
                    error={productsError}
                    search={search}
                    setSearch={setSearch}
                    statusFilter={statusFilter}
                    setStatusFilter={setStatusFilter}
                    syncFilter={syncFilter}
                    setSyncFilter={setSyncFilter}
                    onSyncNow={handleSyncNow}
                    syncingIds={syncingIds}
                    catalogue={catalogue}
                    catalogueLoading={catalogueLoading}
                    onRefreshCatalogue={() => void loadCatalogue()}
                />
            )}

            {tab === 'sync' && (
                <SyncTab
                    products={products}
                    loading={productsLoading}
                    error={productsError}
                    onSyncNow={handleSyncNow}
                    syncingIds={syncingIds}
                />
            )}

            {tab === 'sharing' && (
                <SharingTab products={products} loading={productsLoading} />
            )}

            {tab === 'campaigns' && (
                <CampaignsTab
                    campaigns={campaigns}
                    loading={campaignsLoading}
                    error={campaignsError}
                    onRefresh={() => void loadCampaigns()}
                />
            )}
        </div>
    );
}
