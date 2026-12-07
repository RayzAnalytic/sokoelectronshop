'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, ShoppingCart } from 'lucide-react';
import { useCart } from '@/lib/store/cart';
import { WishlistButton } from '@/components/wishlistbutton/WishlistButton';
import {
    catalogApi,
    type CatalogBestSeller,
    type BestSellingQuery,
} from '@/lib/api';

const toNum = (v: string | number | null | undefined): number => {
    if (v === null || v === undefined) return 0;
    return typeof v === 'number' ? v : Number(v);
};

function formatKES(amount: number): string {
    return `KES ${amount.toLocaleString('en-KE', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    })}`;
}

const BEST_SELLERS_LIMIT = 8;

type StockKind = 'in' | 'low' | 'out' | 'unknown';

function normalizeStock(raw: string | undefined): StockKind {
    const s = (raw || '').toLowerCase().replace(/[_\s-]/g, '');
    if (s === 'instock' || s === 'in') return 'in';
    if (s === 'lowstock' || s === 'low') return 'low';
    if (s === 'outofstock' || s === 'out' || s === 'soldout') return 'out';
    return 'unknown';
}

const STOCK_STYLES: Record<StockKind, { bg: string; label: string }> = {
    in: { bg: 'bg-[#16A34A] text-white', label: 'In Stock' },
    low: { bg: 'bg-amber-500 text-white', label: 'Low Stock' },
    out: { bg: 'bg-slate-500 text-white', label: 'Out of Stock' },
    unknown: { bg: 'bg-slate-400 text-white', label: 'Unknown' },
};

export default function BestSellingProducts() {
    const [products, setProducts] = useState<CatalogBestSeller[]>([]);
    const [loading, setLoading] = useState(true);
    const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [cartAddingId, setCartAddingId] = useState<string | null>(null);

    const addItem = useCart((s) => s.addItem);

    useEffect(() => {
        const ctrl = new AbortController();
        setLoading(true);
        setError(null);

        const query: BestSellingQuery = {
            sort_by: 'best-selling',
            limit: BEST_SELLERS_LIMIT,
        };

        catalogApi.bestSelling
            .list(query, ctrl.signal)
            .then((data) => {
                if (ctrl.signal.aborted) return;
                setProducts(data);
            })
            .catch((err: unknown) => {
                if (ctrl.signal.aborted) return;
                if (err instanceof DOMException && err.name === 'AbortError') return;
                setProducts([]);
                setError('Could not load best sellers.');
            })
            .finally(() => {
                if (ctrl.signal.aborted) return;
                setLoading(false);
                setHasLoadedOnce(true);
            });

        return () => ctrl.abort();
    }, []);

    const handleAddToCart = useCallback(
        async (
            product: CatalogBestSeller,
            e: React.MouseEvent<HTMLButtonElement>,
        ): Promise<void> => {
            e.preventDefault();
            e.stopPropagation();

            if (normalizeStock(product.stockStatus) === 'out') return;

            setCartAddingId(product.id);
            try {
                await addItem({
                    variantId: product.id,
                    productId: product.id,
                    name: product.name,
                    brand: product.brand,
                    image: product.images[0] ?? '',
                    unitPrice: toNum(product.price),
                    compareAtPrice:
                        product.previousPrice !== null
                            ? toNum(product.previousPrice)
                            : undefined,
                    slug: product.id,
                    stockCount: 10,
                    stock: product.stockStatus,
                });
            } finally {
                setCartAddingId(null);
            }
        },
        [addItem],
    );

    if (loading && products.length === 0) {
        return (
            <section className="bg-white py-3 xs:py-5 sm:py-6 lg:py-8 border-b border-slate-200">
                <div className="max-w-8xl mx-auto px-3 xs:px-4 sm:px-5 lg:px-6">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-2 xs:mb-3 gap-1.5 sm:gap-0">
                        <div className="min-w-0">
                            <h2 className="text-base xs:text-lg sm:text-xl md:text-2xl font-bold text-slate-900">
                                Best Selling <span className="text-blue-950">Products</span>
                            </h2>
                            <p className="text-[11px] xs:text-[12px] sm:text-[13px] text-slate-500 mt-1">
                                Customer favorites loved for exceptional quality,
                                performance, and value.
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                        {Array.from({ length: BEST_SELLERS_LIMIT }).map((_, i) => (
                            <div
                                key={i}
                                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
                            >
                                <div className="aspect-[4/3] bg-slate-100" />
                                <div className="p-3 sm:p-4 space-y-2.5">
                                    <div className="h-3 bg-slate-100 rounded-full w-1/3" />
                                    <div className="h-4 bg-slate-100 rounded w-3/4" />
                                    <div className="h-3 bg-slate-100 rounded-full w-1/2" />
                                    <div className="h-10 bg-slate-100 rounded-lg mt-2" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        );
    }

    if (!loading && hasLoadedOnce && (error || products.length === 0)) {
        return (
            <section className="bg-white py-8 xs:py-12 border-b border-slate-200">
                <div className="max-w-8xl mx-auto px-2 xs:px-4 sm:px-6 lg:px-8 text-center">
                    <h2 className="text-base xs:text-lg sm:text-xl font-bold text-slate-900 mb-0.5">
                        Best Selling <span className="text-blue-950">Products</span>
                    </h2>
                    <p className="text-[12px] xs:text-[12px] sm:text-xs text-slate-500 mb-3">
                        {error ?? 'No best sellers are available right now.'}
                    </p>
                    <Link
                        href="/pages/products/bestsellingproducts"
                        className="inline-flex items-center space-x-1 text-[12px] xs:text-[13px] sm:text-sm font-medium text-slate-900 hover:text-blue-950 hover:underline transition-colors"
                    >
                        <span>Browse Best Sellers</span>
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <section className="bg-white py-3 xs:py-5 sm:py-6 lg:py-6 border-b border-slate-200">
            <div className="max-w-8xl mx-auto px-2 xs:px-4 sm:px-5 lg:px-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-3 gap-1.5 sm:gap-0">
                    <div className="min-w-0">
                        <h2 className="text-base xs:text-lg sm:text-xl md:text-2xl font-bold text-slate-900">
                            Best Selling <span className="text-blue-950">Products</span>
                        </h2>
                        <p className="text-[12px] xs:text-[12px] sm:text-[13px] text-slate-500 mt-1">
                            Customer favorites loved for exceptional quality,
                            performance, and value.
                        </p>
                    </div>
                    <Link
                        href="/pages/products/bestsellingproducts"
                        className="text-[12px] xs:text-[12px] sm:text-[13px] font-medium text-slate-900 hover:text-blue-950 hover:underline mt-1 sm:mt-0 inline-flex items-center shrink-0 self-start sm:self-auto transition-colors"
                    >
                        View all best sellers →
                    </Link>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {products.map((product) => {
                        const isAdding = cartAddingId === product.id;
                        const price = toNum(product.price);
                        const previousPrice =
                            product.previousPrice !== null
                                ? toNum(product.previousPrice)
                                : null;

                        const discountPercentage =
                            previousPrice && previousPrice > price
                                ? Math.round(
                                    ((previousPrice - price) / previousPrice) * 100,
                                )
                                : null;

                        const stockKind = normalizeStock(product.stockStatus);
                        const stock = STOCK_STYLES[stockKind];
                        const isOutOfStock = stockKind === 'out';
                        const ratingVal = toNum(product.rating);
                        const roundedStars = Math.round(ratingVal);

                        return (
                            <Link
                                key={product.id}
                                href={`/pages/products/bestsellingproducts?open=${product.id}`}
                                className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-[#202D5B]/50 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
                            >
                                <div>
                                    <div className="aspect-[4/3] w-full bg-white border-b border-slate-100 overflow-hidden relative p-3">
                                        <img
                                            src={product.images[0] ?? '/placeholder.jpeg'}
                                            alt={product.name}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                                        />

                                        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-1">
                                            <span className="bg-[#202D5B] text-white font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full shadow-xs">
                                                Best Seller
                                            </span>
                                            {discountPercentage && (
                                                <span className="bg-[#17213F] text-white font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full shadow-xs">
                                                    -{discountPercentage}%
                                                </span>
                                            )}
                                        </div>

                                        <span
                                            className={`absolute bottom-2.5 left-2.5 z-10 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full shadow-xs ${stock.bg}`}
                                        >
                                            {stock.label}
                                        </span>

                                        <WishlistButton
                                            variantId={product.id}
                                            productId={product.id}
                                            name={product.name}
                                            brand={product.brand}
                                            image={product.images[0] ?? ''}
                                            unitPrice={price}
                                            compareAtPrice={previousPrice ?? undefined}
                                            slug={product.id}
                                            stockCount={10}
                                            stock={product.stockStatus}
                                            size="sm"
                                            className="absolute top-2 right-2 z-10"
                                        />
                                    </div>

                                    <div className="p-3 pb-1.5">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide truncate">
                                                {product.brand}
                                            </p>
                                            <p className="text-[11px] text-[#64748B] truncate shrink-0">
                                                {product.category}
                                            </p>
                                        </div>

                                        <h3 className="text-[13px] sm:text-[14px] font-semibold text-slate-900 group-hover:text-[#202D5B] transition-colors line-clamp-2 min-h-[2.4rem] mt-1">
                                            {product.name}
                                        </h3>

                                        <div
                                            className="flex items-center gap-1 mt-1.5 min-h-[18px]"
                                            aria-label={`Rated ${ratingVal.toFixed(1)} out of 5`}
                                        >
                                            <div className="flex items-center gap-0.5">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <Star
                                                        key={star}
                                                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                                                            star <= roundedStars
                                                                ? 'text-amber-400 fill-amber-400'
                                                                : 'text-slate-300'
                                                        }`}
                                                    />
                                                ))}
                                            </div>
                                            <span className="text-[11px] font-medium text-slate-700">
                                                {ratingVal > 0 ? ratingVal.toFixed(1) : 'New'}
                                            </span>
                                            <span className="text-[11px] text-[#64748B]">
                                                ({product.reviewCount ?? 0})
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-3 pt-1 mt-auto">
                                    <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 mb-2.5 min-w-0">
                                        <span className="text-[14px] sm:text-[15px] font-bold text-[#202D5B] whitespace-nowrap">
                                            {formatKES(price)}
                                        </span>
                                        {previousPrice !== null && (
                                            <span className="text-[11px] text-[#64748B] line-through whitespace-nowrap">
                                                {formatKES(previousPrice)}
                                            </span>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={(e) => handleAddToCart(product, e)}
                                        disabled={isAdding || isOutOfStock}
                                        className="w-full bg-[#202D5B] hover:bg-[#17213F] text-white font-semibold min-h-[40px] px-4 rounded-full text-[12px] sm:text-[13px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                                    >
                                        {isAdding ? (
                                            <>
                                                <svg
                                                    className="animate-spin h-3 w-3 xs:h-3.5 xs:w-3.5 sm:h-4 sm:w-4 text-white shrink-0"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <circle
                                                        className="opacity-25"
                                                        cx="12"
                                                        cy="12"
                                                        r="10"
                                                        stroke="currentColor"
                                                        strokeWidth="4"
                                                    />
                                                    <path
                                                        className="opacity-75"
                                                        fill="currentColor"
                                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                                    />
                                                </svg>
                                                <span className="truncate">Adding...</span>
                                            </>
                                        ) : isOutOfStock ? (
                                            <span className="truncate">Sold Out</span>
                                        ) : (
                                            <>
                                                <ShoppingCart className="w-3 h-3 xs:w-3.5 xs:h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                                <span className="truncate">Add to Cart</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}