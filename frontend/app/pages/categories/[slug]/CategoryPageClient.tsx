'use client';

import { Suspense, useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Star, ShoppingCart } from 'lucide-react';
import { useCart } from '@/lib/store/cart';
import { WishlistButton } from '@/components/wishlistbutton/WishlistButton';
import type { CatalogProduct, CatalogCategory } from '@/lib/api';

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

type StockKind = 'in' | 'low' | 'out' | 'unknown';

function normalizeStock(raw: string | undefined): StockKind {
    const s = (raw || '').toLowerCase().replace(/[_\s-]/g, '');
    if (s === 'instock' || s === 'in') return 'in';
    if (s === 'lowstock' || s === 'low') return 'low';
    if (s === 'outofstock' || s === 'out' || s === 'soldout') return 'out';
    return 'unknown';
}

function stockBadgeClasses(status: string): string {
    const key = (status || '').toLowerCase().replace(/[_\s-]/g, '');
    if (key === 'instock') return 'bg-green-600 text-white';
    if (key === 'lowstock') return 'bg-orange-500 text-white';
    if (key === 'outofstock') return 'bg-red-600 text-white';
    return 'bg-slate-600 text-white';
}

type Props = {
    slug: string;
    initialCategory: CatalogCategory | null;
    initialProducts: CatalogProduct[];
};

function applyFilters(
    products: CatalogProduct[],
    q: string | null,
    stock: string | null,
    sort: string | null,
): CatalogProduct[] {
    let result = products;

    if (q) {
        const needle = q.toLowerCase();
        result = result.filter(
            (p) =>
                p.name.toLowerCase().includes(needle) ||
                (p.brand ?? '').toLowerCase().includes(needle),
        );
    }

    if (stock === 'in-stock') {
        result = result.filter((p) => normalizeStock(p.stock) === 'in');
    } else if (stock === 'low-stock') {
        result = result.filter((p) => normalizeStock(p.stock) === 'low');
    }

    if (sort === 'price-low') {
        result = [...result].sort((a, b) => toNum(a.price) - toNum(b.price));
    } else if (sort === 'price-high') {
        result = [...result].sort((a, b) => toNum(b.price) - toNum(a.price));
    } else if (sort === 'rating') {
        result = [...result].sort((a, b) => toNum(b.rating) - toNum(a.rating));
    }

    return result;
}

function CategoryPageInner({ slug, initialCategory, initialProducts }: Props) {
    const searchParams = useSearchParams();
    const q = searchParams.get('q');
    const stock = searchParams.get('stock');
    const sort = searchParams.get('sort');

    const [cartAddingId, setCartAddingId] = useState<string | null>(null);
    const addItem = useCart((s) => s.addItem);

    const items = useMemo(
        () => applyFilters(initialProducts, q, stock, sort),
        [initialProducts, q, stock, sort],
    );

    const fallbackName = slug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

    const categoryName = initialCategory?.name ?? fallbackName;
    const itemCount = items.length;

    const handleAddToCart = useCallback(
        async (product: CatalogProduct, e: React.MouseEvent<HTMLButtonElement>) => {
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
        <section className="w-full">
            <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                    <h1 className="text-base font-semibold text-slate-900">
                        {categoryName}
                    </h1>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {`${itemCount} ${itemCount === 1 ? 'product' : 'products'}`}
                    </p>
                </div>
            </div>

            {itemCount === 0 && (
                <div className="flex flex-col items-center justify-center border border-dashed border-slate-300 bg-slate-50 py-16 px-6 text-center rounded">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-950/15 text-xl">
                        🔍
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">
                        No {categoryName.toLowerCase()} found
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                        Slug received: <code>{slug}</code>
                    </p>
                </div>
            )}

            {itemCount > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5">
                    {items.map((product) => {
                        const isAdding = cartAddingId === product.id;
                        const price = toNum(product.price);
                        const comparePrice =
                            product.compareAtPrice !== null
                                ? toNum(product.compareAtPrice)
                                : null;
                        const isOutOfStock = normalizeStock(product.stock) === 'out';
                        const ratingVal = toNum(product.rating);
                        const roundedStars = Math.round(ratingVal);

                        return (
                            <div
                                key={product.id}
                                className="group bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-[#202D5B]/50 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
                            >
                                <div>
                                    <div className="h-32 sm:h-36 w-full bg-white border-b border-slate-100 overflow-hidden relative p-2">
                                        <Link
                                            href={`/pages/products?open=${product.id}`}
                                            className="block w-full h-full"
                                        >
                                            <img
                                                src={product.images[0] ?? '/placeholder.jpeg'}
                                                alt={product.name}
                                                loading="lazy"
                                                decoding="async"
                                                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                                            />
                                        </Link>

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

                                        <span
                                            className={`absolute bottom-1.5 left-1.5 z-10 text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-full shadow-xs ${stockBadgeClasses(product.stock)}`}
                                        >
                                            {product.stock}
                                        </span>
                                    </div>

                                    <div className="p-2 pb-1">
                                        <p className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide truncate">
                                            {product.brand}
                                        </p>
                                        <Link
                                            href={`/pages/products?open=${product.id}`}
                                            className="block"
                                        >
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
                                                            className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${star <= roundedStars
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
                                    <div className="pt-2 border-t border-slate-100">
                                        <div className="flex items-baseline flex-wrap gap-x-2 mb-2.5">
                                            <span className="text-[13px] sm:text-[14px] font-bold text-[#202D5B]">
                                                {formatKES(price)}
                                            </span>
                                            {comparePrice !== null && (
                                                <span className="text-[10px] text-[#64748B] line-through">
                                                    {formatKES(comparePrice)}
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={(e) => handleAddToCart(product, e)}
                                            disabled={isAdding || isOutOfStock}
                                            aria-label="Add to cart"
                                            className="w-full bg-[#202D5B] hover:bg-[#17213F] text-white font-semibold min-h-[38px] px-4 rounded-md text-[12px] sm:text-[13px] transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                                        >
                                            {isAdding ? (
                                                <svg
                                                    className="animate-spin h-4 w-4 text-white"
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
                                            ) : isOutOfStock ? (
                                                <span>Sold Out</span>
                                            ) : (
                                                <>
                                                    <ShoppingCart className="w-3.5 h-3.5" />
                                                    <span>Add to Cart</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export default function CategoryPageClient(props: Props) {
    return (
        <Suspense fallback={<div style={{ padding: 20, textAlign: 'center' }}>Loading…</div>}>
            <CategoryPageInner {...props} />
        </Suspense>
    );
}