'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, ShoppingCart } from 'lucide-react';
import { useCart } from '@/lib/store/cart';
import { WishlistButton } from '@/components/wishlistbutton/WishlistButton';
import {
    catalogApi,
    type CatalogProduct,
    type ProductsQuery,
} from '@/lib/api';

const toNum = (v: string | number | null | undefined): number => {
    if (v === null || v === undefined) return 0;
    return typeof v === 'number' ? v : Number(v);
};

function formatKES(amount: number): string {
    return `KES ${amount.toLocaleString('en-KE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

const FEATURED_LIMIT = 10;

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

export default function FeaturedProducts() {
    const [products, setProducts] = useState<CatalogProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [cartAddingId, setCartAddingId] = useState<string | null>(null);

    const addItem = useCart((s) => s.addItem);

    useEffect(() => {
        const ctrl = new AbortController();
        setLoading(true);
        setError(null);

        const query: ProductsQuery = {
            sort_by: 'featured',
            page: 1,
            page_size: FEATURED_LIMIT,
        };

        catalogApi.products
            .list(query, ctrl.signal)
            .then((page) => {
                if (ctrl.signal.aborted) return;
                setProducts(page.results);
            })
            .catch((err: unknown) => {
                if (ctrl.signal.aborted) return;
                if (err instanceof DOMException && err.name === 'AbortError') return;
                setProducts([]);
                setError('Failed to load featured products.');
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
            product: CatalogProduct,
            e: React.MouseEvent<HTMLButtonElement>,
        ): Promise<void> => {
            e.preventDefault();
            e.stopPropagation();

            if (normalizeStock(product.stock) === 'out') return;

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
                        product.compareAtPrice !== null
                            ? toNum(product.compareAtPrice)
                            : undefined,
                    slug: product.slug,
                    stockCount: product.stockQuantity,
                    stock: product.stock,
                });
            } finally {
                setCartAddingId(null);
            }
        },
        [addItem],
    );

    return (
        <section className="bg-white py-5 sm:py-8 border-b border-slate-200">
            <div className="max-w-8xl mx-auto px-2.5 sm:px-5 lg:px-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-4 sm:mb-6 gap-2">
                    <div className="min-w-0">
                        <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900">
                            Featured <span className="text-[#202D5B]">Electronics</span>
                        </h2>
                        <p className="text-[12px] sm:text-[13px] md:text-[14px] text-[#64748B] mt-0.5">
                            Top-rated hardware and audio essentials handpicked for performance and reliability.
                        </p>
                    </div>
                    <Link
                        href="/pages/products"
                        className="text-[12px] sm:text-[13px] md:text-[14px] font-semibold text-[#202D5B] hover:underline inline-flex items-center shrink-0 self-start sm:self-auto"
                    >
                        View all products →
                    </Link>
                </div>

                {error && !loading && (
                    <div className="text-center py-10 bg-[#F4F6FA] border border-slate-200 rounded-xl">
                        <p className="text-[13px] text-[#64748B]">{error}</p>
                    </div>
                )}

                {loading && products.length === 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5">
                        {Array.from({ length: FEATURED_LIMIT }).map((_, i) => (
                            <div
                                key={i}
                                className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse"
                            >
                                <div className="h-32 sm:h-36 bg-slate-100" />
                                <div className="p-2 space-y-1.5">
                                    <div className="h-3 bg-slate-100 rounded-full w-1/3" />
                                    <div className="h-4 bg-slate-100 rounded w-4/5" />
                                    <div className="h-3 bg-slate-100 rounded-full w-1/2" />
                                    <div className="h-8 bg-slate-100 rounded mt-1.5" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && hasLoadedOnce && !error && products.length === 0 && (
                    <p className="text-center py-10 text-[13px] text-[#64748B]">
                        No featured products at the moment.
                    </p>
                )}

                {!loading && !error && products.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5">
                        {products.map((product) => {
                            const isAdding = cartAddingId === product.id;
                            const price = toNum(product.price);
                            const comparePrice =
                                product.compareAtPrice !== null
                                    ? toNum(product.compareAtPrice)
                                    : null;

                            const discountPercentage =
                                product.discountPercentage ??
                                (comparePrice && comparePrice > price
                                    ? Math.round(((comparePrice - price) / comparePrice) * 100)
                                    : null);

                            const stockKind = normalizeStock(product.stock);
                            const stock = STOCK_STYLES[stockKind];
                            const isOutOfStock = stockKind === 'out';
                            const ratingVal = toNum(product.rating);
                            const roundedStars = Math.round(ratingVal);

                            return (
                                <div
                                    key={product.id}
                                    className="group bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-[#202D5B]/50 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="h-32 sm:h-36 w-full bg-white border-b border-slate-100 overflow-hidden relative p-2">
                                            <Link href={`/pages/products?open=${product.id}`} className="block w-full h-full">
                                                <img
                                                    src={product.images[0] ?? '/placeholder.jpeg'}
                                                    alt={product.name}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                                                />
                                            </Link>

                                            <div className="absolute top-1.5 left-1.5 z-10 flex flex-col items-start gap-1">
                                                {discountPercentage && (
                                                    <span className="bg-[#202D5B] text-white font-bold text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full shadow-xs">
                                                        -{discountPercentage}%
                                                    </span>
                                                )}
                                            </div>

                                            <span
                                                className={`absolute bottom-1.5 left-1.5 z-10 inline-flex items-center text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-full shadow-xs ${stock.bg}`}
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
                                                compareAtPrice={comparePrice ?? undefined}
                                                slug={product.slug}
                                                stockCount={product.stockQuantity}
                                                stock={product.stock}
                                                size="sm"
                                                className="absolute top-1.5 right-1.5 z-10"
                                            />
                                        </div>

                                        <div className="p-2 pb-1">
                                            <div className="flex items-center justify-between gap-1.5">
                                                <p className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide truncate">
                                                    {product.brand}
                                                </p>
                                                <p className="text-[10px] text-[#64748B] truncate shrink-0">
                                                    {product.category}
                                                </p>
                                            </div>

                                            <Link href={`/pages/products?open=${product.id}`} className="block">
                                                <h3 className="text-[12px] sm:text-[12.5px] leading-snug font-semibold text-slate-900 group-hover:text-[#202D5B] transition-colors line-clamp-2 min-h-[2rem] mt-0.5">
                                                    {product.name}
                                                </h3>
                                            </Link>

                                            {Number(product.reviewCount ?? 0) > 0 && (
    <div
                                                    className="flex items-center gap-1 mt-1 min-h-[14px]"
                                                    aria-label={`Rated ${ratingVal.toFixed(1)} out of 5`}
                                                >
                                                    <div className="flex items-center gap-0.5">
                                                        {[1, 2, 3, 4, 5].map((star) => (
                                                            <Star
                                                                key={star}
                                                                className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${
                                                                    star <= roundedStars
                                                                        ? 'text-amber-400 fill-amber-400'
                                                                        : 'text-slate-300'
                                                                }`}
                                                            />
                                                        ))}
                                                    </div>
                                                    <span className="text-[10px] font-medium text-slate-700">
                                                        {ratingVal > 0 ? ratingVal.toFixed(1) : 'New'}
                                                    </span>
                                                    <span className="text-[10px] text-[#64748B]">
                                                        ({product.reviewCount ?? 0})
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="p-2 pt-1 mt-auto">
                                        <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mb-1.5 min-w-0">
                                            <span className="text-[13px] sm:text-[14px] font-bold text-[#202D5B] whitespace-nowrap">
                                                {formatKES(price)}
                                            </span>
                                            {comparePrice !== null && (
                                                <span className="text-[10px] text-[#64748B] line-through whitespace-nowrap">
                                                    {formatKES(comparePrice)}
                                                </span>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={(e) => handleAddToCart(product, e)}
                                            disabled={isAdding || isOutOfStock}
                                            className="w-full bg-[#202D5B] hover:bg-[#17213F] text-white font-semibold h-8 px-2.5 rounded text-[11px] sm:text-[12px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                                        >
                                            {isAdding ? (
                                                <>
                                                    <svg
                                                        className="animate-spin h-4 w-4 text-white shrink-0"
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
                                                    <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="truncate">Add to Cart</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
}
