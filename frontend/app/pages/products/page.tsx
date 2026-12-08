'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import {
    Search,
    Star,
    ShoppingCart,
    ChevronRight,
    ChevronLeft,
    Home,
    X,
    ArrowUpDown,
    Eye,
    ShieldCheck,
    Truck,
    RotateCcw,
    Send,
    MessageSquare,
    CheckCircle2,
    AlertCircle,
} from 'lucide-react';
import { useCart } from '@/lib/store/cart';
import { WishlistButton } from '@/components/wishlistbutton/WishlistButton';
import {
    catalogApi,
    type CatalogProduct,
    type CatalogProductDetail,
    type CatalogReview,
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

const ITEMS_PER_PAGE = 10;

const PRICE_RANGES = [
    { label: 'All Prices', value: 'All' },
    { label: 'Under KES 10,000', value: '0-10000' },
    { label: 'KES 10,000 - KES 50,000', value: '10000-50000' },
    { label: 'KES 50,000 - KES 100,000', value: '50000-100000' },
    { label: 'Over KES 100,000', value: '100000-plus' },
] as const;

const STOCK_OPTIONS = ['All', 'In Stock', 'Low Stock', 'Out of Stock'] as const;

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
    unknown: { bg: 'bg-slate-500 text-white', label: 'Unknown' },
};

const SCROLLBAR_HIDE =
    'scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export default function ProductsPage() {
    return (
        <Suspense fallback={null}>
            <ProductsPageInner />
        </Suspense>
    );
}

function ProductsPageInner() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const openId = searchParams.get('open');

    const initialSearch = searchParams.get('q') ?? '';

    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [selectedBrand, setSelectedBrand] = useState('All');
    const [selectedPriceRange, setSelectedPriceRange] = useState('All');
    const [selectedStock, setSelectedStock] = useState<string>('All');
    const [sortBy, setSortBy] = useState<ProductsQuery['sort_by']>('featured');
    const [currentPage, setCurrentPage] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);

    const [products, setProducts] = useState<CatalogProduct[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [categories, setCategories] = useState<string[]>(['All']);
    const [brands, setBrands] = useState<string[]>(['All']);

    const [activeProductDetail, setActiveProductDetail] =
        useState<CatalogProductDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [selectedImageIndex, setSelectedImageIndex] = useState(0);
    const [cartAddingId, setCartAddingId] = useState<string | null>(null);
    const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
    const [isZoomed, setIsZoomed] = useState(false);

    const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
    const [reviews, setReviews] = useState<CatalogReview[]>([]);
    const [reviewsLoading, setReviewsLoading] = useState(false);
    const [reviewForm, setReviewForm] = useState({
        author: '',
        rating: 5,
        title: '',
        body: '',
    });
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [reviewError, setReviewError] = useState<string | null>(null);
    const [reviewSubmitted, setReviewSubmitted] = useState(false);

    const addItem = useCart((s) => s.addItem);

    useEffect(() => {
        const urlQ = searchParams.get('q') ?? '';
        setSearchQuery(urlQ);
        setDebouncedSearch(urlQ);
        setCurrentPage(1);
    }, [searchParams]);

    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
        return () => clearTimeout(t);
    }, [searchQuery]);

    useEffect(() => {
        const ctrl = new AbortController();
        Promise.all([
            catalogApi.categories.list(ctrl.signal),
            catalogApi.brands.list(ctrl.signal),
        ])
            .then(([cats, brs]) => {
                if (ctrl.signal.aborted) return;
                setCategories(['All', ...cats.map((c) => c.name)]);
                setBrands(['All', ...brs.map((b) => b.name)]);
            })
            .catch(() => { });
        return () => ctrl.abort();
    }, []);

    useEffect(() => {
        const ctrl = new AbortController();
        setLoading(true);
        setLoadError(null);

        const query: ProductsQuery = {
            search: debouncedSearch || undefined,
            category: selectedCategory !== 'All' ? selectedCategory : undefined,
            brand: selectedBrand !== 'All' ? selectedBrand : undefined,
            price_range:
                selectedPriceRange !== 'All'
                    ? (selectedPriceRange as ProductsQuery['price_range'])
                    : undefined,
            stock:
                selectedStock !== 'All'
                    ? (selectedStock as ProductsQuery['stock'])
                    : undefined,
            sort_by: sortBy,
            page: currentPage,
            page_size: ITEMS_PER_PAGE,
        };

        catalogApi.products
            .list(query, ctrl.signal)
            .then((page) => {
                if (ctrl.signal.aborted) return;
                setProducts(page.results);
                setTotalCount(page.count);
            })
            .catch((err: unknown) => {
                if (ctrl.signal.aborted) return;
                if (err instanceof DOMException && err.name === 'AbortError') return;
                setProducts([]);
                setTotalCount(0);
                setLoadError('Failed to load products. Please try again.');
            })
            .finally(() => {
                if (ctrl.signal.aborted) return;
                setLoading(false);
                setHasLoadedOnce(true);
            });

        return () => ctrl.abort();
    }, [
        debouncedSearch,
        selectedCategory,
        selectedBrand,
        selectedPriceRange,
        selectedStock,
        sortBy,
        currentPage,
        reloadKey,
    ]);

    useEffect(() => {
        if (!openId) {
            setActiveProductDetail(null);
            return;
        }
        const ctrl = new AbortController();
        setDetailLoading(true);

        catalogApi.products
            .detail(openId, ctrl.signal)
            .then((detail) => {
                if (ctrl.signal.aborted) return;
                setActiveProductDetail(detail);
                setSelectedImageIndex(0);
            })
            .catch((err: unknown) => {
                if (ctrl.signal.aborted) return;
                if (err instanceof DOMException && err.name === 'AbortError') return;
                setActiveProductDetail(null);
                router.replace(pathname, { scroll: false });
            })
            .finally(() => {
                if (ctrl.signal.aborted) return;
                setDetailLoading(false);
            });

        return () => ctrl.abort();
    }, [openId, router, pathname]);

    useEffect(() => {
        if (!reviewsModalOpen || !activeProductDetail) return;
        const ctrl = new AbortController();
        setReviewsLoading(true);

        catalogApi.products.reviews
            .list(activeProductDetail.id, ctrl.signal)
            .then((data) => {
                if (ctrl.signal.aborted) return;
                setReviews(data);
            })
            .catch(() => {
                if (ctrl.signal.aborted) return;
                setReviews([]);
            })
            .finally(() => {
                if (ctrl.signal.aborted) return;
                setReviewsLoading(false);
            });

        return () => ctrl.abort();
    }, [reviewsModalOpen, activeProductDetail]);

    const openProductInUrl = (id: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('open', id);
        router.push(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const replaceProductInUrl = (id: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('open', id);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const closeProductInUrl = () => {
        const params = new URLSearchParams(searchParams.toString());
        params.delete('open');
        const qs = params.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    };

    const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));

    const averageReviewRating = useMemo(() => {
        if (reviews.length === 0) return 0;
        const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
        return Math.round((sum / reviews.length) * 10) / 10;
    }, [reviews]);

    const handleAddToCart = useCallback(
        async (product: CatalogProduct, e?: React.MouseEvent): Promise<void> => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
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

    const handleOpenDetails = (product: CatalogProduct) => {
        openProductInUrl(product.id);
    };

    const handleCloseDetails = () => {
        closeProductInUrl();
        setIsZoomed(false);
        setZoomOrigin({ x: 50, y: 50 });
        setReviewsModalOpen(false);
        setReviewSubmitted(false);
        setReviewError(null);
        setReviewForm({ author: '', rating: 5, title: '', body: '' });
    };

    const handleSelectRelated = (productId: string) => {
        replaceProductInUrl(productId);
        setSelectedImageIndex(0);
        setIsZoomed(false);
        setZoomOrigin({ x: 50, y: 50 });
        setReviewsModalOpen(false);
    };

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeProductDetail) return;
        if (!reviewForm.author.trim() || !reviewForm.body.trim()) return;

        setReviewSubmitting(true);
        setReviewError(null);

        try {
            const created = await catalogApi.products.reviews.create(
                activeProductDetail.id,
                {
                    author: reviewForm.author.trim(),
                    rating: reviewForm.rating,
                    title: reviewForm.title.trim() || undefined,
                    body: reviewForm.body.trim(),
                },
            );
            setReviews((prev) => [created, ...prev]);
            setReviewSubmitted(true);
            setReviewForm({ author: '', rating: 5, title: '', body: '' });

            catalogApi.products
                .detail(activeProductDetail.id)
                .then(setActiveProductDetail)
                .catch(() => { });
        } catch {
            setReviewError('Could not submit review. Please try again.');
        } finally {
            setReviewSubmitting(false);
        }
    };

    const clearAllFilters = () => {
        setSearchQuery('');
        setDebouncedSearch('');
        setSelectedCategory('All');
        setSelectedBrand('All');
        setSelectedPriceRange('All');
        setSelectedStock('All');
        setSortBy('featured');
        setCurrentPage(1);
    };

    const hasActiveFilters =
        selectedCategory !== 'All' ||
        selectedBrand !== 'All' ||
        selectedPriceRange !== 'All' ||
        selectedStock !== 'All' ||
        searchQuery.trim() !== '';

    const galleryImages =
        activeProductDetail && activeProductDetail.images.length > 0
            ? activeProductDetail.images
            : ['/placeholder.jpeg'];

    const currentImageIndex = Math.min(
        Math.max(0, selectedImageIndex),
        Math.max(0, galleryImages.length - 1),
    );

    const goPrevImage = () => {
        if (galleryImages.length <= 1) return;
        setSelectedImageIndex(
            currentImageIndex === 0 ? galleryImages.length - 1 : currentImageIndex - 1,
        );
        setZoomOrigin({ x: 50, y: 50 });
    };

    const goNextImage = () => {
        if (galleryImages.length <= 1) return;
        setSelectedImageIndex(
            currentImageIndex === galleryImages.length - 1 ? 0 : currentImageIndex + 1,
        );
        setZoomOrigin({ x: 50, y: 50 });
    };

    const handleImageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setZoomOrigin({
            x: ((e.clientX - rect.left) / rect.width) * 100,
            y: ((e.clientY - rect.top) / rect.height) * 100,
        });
    };

    return (
        <div className="min-h-screen bg-white text-slate-900 font-sans relative">
            <div
                className={`transition-all duration-300 ${activeProductDetail
                    ? 'filter blur-sm brightness-50 pointer-events-none select-none'
                    : ''
                    }`}
            >
                <main className="max-w-8xl mx-auto px-2 sm:px-6 lg:px-6 py-3 sm:py-6">
                    <nav className="flex items-center space-x-1.5 sm:space-x-2 text-[12px] sm:text-[13px] text-slate-500 mb-2 sm:mb-2">
                        <Link href="/" className="hover:text-blue-950 flex items-center space-x-1">
                            <Home className="w-3.5 h-3.5" />
                            <span>Home</span>
                        </Link>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-slate-900 font-medium truncate">
                            Products Catalog
                        </span>
                    </nav>

                    <div className="mb-2 sm:mb-2 border-b border-slate-200 pb-2 sm:pb-2">
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900">
                            Electronics &amp; Hardware Catalog
                        </h1>
                        <p className="text-[12px] sm:text-[13px] text-slate-600 mt-0.5">
                            Browse our complete inventory of certified electronics,
                            high-performance workstations, and smart accessories.
                        </p>
                    </div>

                    <div className="bg-[#F4F6FA] border border-slate-200 rounded-xl p-3 sm:p-4 mb-4 space-y-3">
                        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 md:gap-3">
                            <div className="relative flex-1">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    placeholder="Search products by name, brand, or category..."
                                    className="w-full pl-10 pr-12 py-2.5 bg-white border border-slate-300 rounded text-[13px] text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-950 focus:ring-1 focus:ring-blue-950/30"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setCurrentPage(1);
                                        }}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-blue-950 text-xs transition-colors"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[12px] sm:text-[13px] font-medium text-slate-700 flex items-center space-x-1 whitespace-nowrap">
                                    <ArrowUpDown className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Sort by:</span>
                                    <span className="sm:hidden">Sort</span>
                                </span>
                                <select
                                    value={sortBy}
                                    onChange={(e) => {
                                        setSortBy(e.target.value as ProductsQuery['sort_by']);
                                        setCurrentPage(1);
                                    }}
                                    className="flex-1 md:flex-initial bg-white border border-slate-300 rounded px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:border-blue-950"
                                >
                                    <option value="featured">Featured</option>
                                    <option value="price-low">Price: Low to High</option>
                                    <option value="price-high">Price: High to Low</option>
                                    <option value="rating">Highest Rated</option>
                                    <option value="newest">Newest Arrivals</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 pt-2 sm:pt-2 border-t border-slate-200">
                            <div>
                                <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-600 uppercase mb-1">
                                    Category
                                </label>
                                <select
                                    value={selectedCategory}
                                    onChange={(e) => {
                                        setSelectedCategory(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full bg-white border border-slate-300 rounded px-2 sm:px-3 py-2 text-[12px] sm:text-[13px] text-slate-900 focus:outline-none focus:border-blue-950"
                                >
                                    {categories.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-600 uppercase mb-1">
                                    Brand
                                </label>
                                <select
                                    value={selectedBrand}
                                    onChange={(e) => {
                                        setSelectedBrand(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full bg-white border border-slate-300 rounded px-2 sm:px-3 py-2 text-[12px] sm:text-[13px] text-slate-900 focus:outline-none focus:border-blue-950"
                                >
                                    {brands.map((brand) => (
                                        <option key={brand} value={brand}>
                                            {brand}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-600 uppercase mb-1">
                                    Price
                                </label>
                                <select
                                    value={selectedPriceRange}
                                    onChange={(e) => {
                                        setSelectedPriceRange(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full bg-white border border-slate-300 rounded px-2 sm:px-3 py-2 text-[12px] sm:text-[13px] text-slate-900 focus:outline-none focus:border-blue-950"
                                >
                                    {PRICE_RANGES.map((range) => (
                                        <option key={range.value} value={range.value}>
                                            {range.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[12px] sm:text-[12px] font-semibold text-slate-600 uppercase mb-1">
                                    Stock
                                </label>
                                <select
                                    value={selectedStock}
                                    onChange={(e) => {
                                        setSelectedStock(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full bg-white border border-slate-300 rounded px-2 sm:px-3 py-2 text-[12px] sm:text-[13px] text-slate-900 focus:outline-none focus:border-blue-950"
                                >
                                    {STOCK_OPTIONS.map((stock) => (
                                        <option key={stock} value={stock}>
                                            {stock}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {hasActiveFilters && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-200 text-[12px] sm:text-[13px]">
                                <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 text-slate-600">
                                    <span className="font-medium">Active:</span>
                                    {selectedCategory !== 'All' && (
                                        <span className="bg-white border border-blue-950/30 px-2 py-0.5 rounded text-slate-900">
                                            Category: {selectedCategory}
                                        </span>
                                    )}
                                    {selectedBrand !== 'All' && (
                                        <span className="bg-white border border-blue-950/30 px-2 py-0.5 rounded text-slate-900">
                                            Brand: {selectedBrand}
                                        </span>
                                    )}
                                    {selectedPriceRange !== 'All' && (
                                        <span className="bg-white border border-blue-950/30 px-2 py-0.5 rounded text-slate-900">
                                            Price: {selectedPriceRange}
                                        </span>
                                    )}
                                    {selectedStock !== 'All' && (
                                        <span className="bg-white border border-blue-950/30 px-2 py-0.5 rounded text-slate-900">
                                            Stock: {selectedStock}
                                        </span>
                                    )}
                                    {searchQuery && (
                                        <span className="bg-white border border-blue-950/30 px-2 py-0.5 rounded text-slate-900 max-w-[200px] truncate">
                                            &ldquo;{searchQuery}&rdquo;
                                        </span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={clearAllFilters}
                                    className="text-blue-950 font-medium hover:underline text-[12px] sm:text-[13px] self-start sm:self-auto whitespace-nowrap transition-colors"
                                >
                                    Reset All Filters
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between mb-4 sm:mb-6">
                        <p className="text-[12px] sm:text-[13px] text-slate-600">
                            Showing{' '}
                            <span className="font-semibold text-slate-900">
                                {products.length}
                            </span>{' '}
                            of{' '}
                            <span className="font-semibold text-slate-900">
                                {totalCount}
                            </span>{' '}
                            results
                        </p>
                    </div>

                    {loadError && !loading && (
                        <div className="text-center py-12 bg-red-50 border border-red-200 rounded mb-4">
                            <AlertCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
                            <p className="text-[13px] text-red-700 mb-3">{loadError}</p>
                            <button
                                type="button"
                                onClick={() => setReloadKey((k) => k + 1)}
                                className="bg-blue-950 hover:bg-blue-900 text-white px-4 py-2 rounded text-[13px] font-semibold transition-colors"
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {loading && products.length === 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5 mb-6">
                            {Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => (
                                <div
                                    key={i}
                                    className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse"
                                >
                                    <div className="h-32 sm:h-36 bg-slate-100" />
                                    <div className="p-2 space-y-1.5">
                                        <div className="h-3 bg-slate-200 rounded-full w-1/3" />
                                        <div className="h-4 bg-slate-200 rounded w-4/5" />
                                        <div className="h-3 bg-slate-200 rounded-full w-1/2" />
                                        <div className="h-8 bg-slate-200 rounded mt-1.5" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {!loading && products.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5 mb-6">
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
                                                <img
                                                    src={product.images[0] ?? '/placeholder.jpeg'}
                                                    alt={product.name}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                                                />
                                                {discountPercentage && (
                                                    <span className="absolute top-1.5 left-1.5 z-10 bg-[#202D5B] text-white font-bold text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full shadow-xs">
                                                        -{discountPercentage}%
                                                    </span>
                                                )}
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
                                                    className={`absolute bottom-1.5 left-1.5 z-10 text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-full shadow-xs ${stock.bg}`}
                                                >
                                                    {stock.label}
                                                </span>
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
                                                <h3 className="text-[12px] sm:text-[12.5px] leading-snug font-semibold text-slate-900 group-hover:text-[#202D5B] transition-colors line-clamp-2 min-h-[2rem] mt-0.5">
                                                    {product.name}
                                                </h3>
                                                {Number(product.reviewCount ?? 0) > 0 && (
    <div className="flex items-center gap-1 mt-1 min-h-[14px]" aria-label={`Rated ${ratingVal.toFixed(1)} out of 5`}>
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

                                            <div className="grid grid-cols-2 gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenDetails(product)}
                                                    className="bg-[#F4F6FA] hover:bg-slate-200 text-slate-900 font-medium min-h-[38px] px-3 rounded-md text-[12px] sm:text-[13px] transition-colors flex items-center justify-center gap-1"
                                                    aria-label="View details"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span className="hidden sm:inline">Details</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={(e) => handleAddToCart(product, e)}
                                                    disabled={isAdding || isOutOfStock}
                                                    className="bg-[#202D5B] hover:bg-[#17213F] text-white font-semibold min-h-[38px] px-3 rounded-md text-[12px] sm:text-[13px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                                                    aria-label="Add to cart"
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
                                                        <span className="truncate">Sold Out</span>
                                                    ) : (
                                                        <>
                                                            <ShoppingCart className="w-3.5 h-3.5" />
                                                            <span className="hidden sm:inline">Cart</span>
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

                    {!loading && hasLoadedOnce && !loadError && products.length === 0 && (
                        <div className="text-center py-16 bg-slate-50 border border-slate-200 rounded mb-12">
                            <h3 className="text-lg font-bold text-slate-900 mb-1">
                                No products found
                            </h3>
                            <p className="text-[13px] text-slate-600 mb-3 px-4">
                                We couldn&apos;t find any items matching your selected filters
                                or search criteria.
                            </p>
                            <button
                                type="button"
                                onClick={clearAllFilters}
                                className="bg-blue-950 hover:bg-blue-900 text-white px-4 py-2 rounded text-[13px] font-semibold transition-colors"
                            >
                                Clear Filters
                            </button>
                        </div>
                    )}

                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-1 sm:gap-2 pb-12 flex-wrap">
                            <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                                disabled={currentPage === 1}
                                className="px-3.5 py-2 text-[12px] sm:text-[13px] border border-slate-300 rounded-md font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <span className="hidden sm:inline">Previous</span>
                                <span className="sm:hidden">Prev</span>
                            </button>

                            {Array.from({ length: totalPages }).map((_, idx) => {
                                const pageNumber = idx + 1;
                                return (
                                    <button
                                        key={pageNumber}
                                        type="button"
                                        onClick={() => setCurrentPage(pageNumber)}
                                        className={`w-9 h-9 text-[12px] sm:text-[13px] rounded-md font-medium transition ${currentPage === pageNumber
                                            ? 'bg-blue-950 text-white'
                                            : 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                                            }`}
                                    >
                                        {pageNumber}
                                    </button>
                                );
                            })}

                            <button
                                type="button"
                                onClick={() =>
                                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                                }
                                disabled={currentPage === totalPages}
                                className="px-3.5 py-2 text-[12px] sm:text-[13px] border border-slate-300 rounded-md font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </main>
            </div>

            {activeProductDetail && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-6xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden relative max-h-[95vh] flex flex-col">
                        <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200 bg-slate-50 shrink-0">
                            <div className="min-w-0">
                                <span className="text-[10px] sm:text-xs font-semibold text-blue-950 uppercase truncate block">
                                    {activeProductDetail.brand} • {activeProductDetail.category}
                                </span>
                                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                                    Product Specification
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={handleCloseDetails}
                                className="p-1.5 sm:p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className={`overflow-y-auto flex-1 ${SCROLLBAR_HIDE}`}>
                            <div className="p-3 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-4">
                                <div className="space-y-3">
                                    <div
                                        className="relative aspect-[4/3] w-full rounded-xl bg-white overflow-hidden border border-slate-200 cursor-zoom-in p-3"
                                        onMouseEnter={() => setIsZoomed(true)}
                                        onMouseLeave={() => {
                                            setIsZoomed(false);
                                            setZoomOrigin({ x: 50, y: 50 });
                                        }}
                                        onMouseMove={handleImageMouseMove}
                                    >
                                        <img
                                            src={galleryImages[currentImageIndex]}
                                            alt={activeProductDetail.name}
                                            className="w-full h-full object-contain transition-transform duration-200 ease-out will-change-transform"
                                            style={{
                                                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                                                transform: isZoomed ? 'scale(1.8)' : 'scale(1)',
                                            }}
                                        />
                                        <WishlistButton
                                            variantId={activeProductDetail.id}
                                            productId={activeProductDetail.id}
                                            name={activeProductDetail.name}
                                            brand={activeProductDetail.brand}
                                            image={galleryImages[0] ?? ''}
                                            unitPrice={toNum(activeProductDetail.price)}
                                            compareAtPrice={
                                                activeProductDetail.compareAtPrice !== null
                                                    ? toNum(activeProductDetail.compareAtPrice)
                                                    : undefined
                                            }
                                            slug={activeProductDetail.slug}
                                            stockCount={activeProductDetail.stockQuantity}
                                            stock={activeProductDetail.stock}
                                            size="md"
                                            className="absolute top-3 right-3 z-20"
                                        />

                                        {galleryImages.length > 1 && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={goPrevImage}
                                                    className="absolute left-2 top-1/2 -translate-y-1/2 z-20 h-8 w-8 rounded-full bg-white/90 hover:bg-white border border-slate-300 shadow-sm flex items-center justify-center transition"
                                                    aria-label="Previous image"
                                                >
                                                    <ChevronLeft className="w-4 h-4 text-slate-900" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={goNextImage}
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 z-20 h-8 w-8 rounded-full bg-white/90 hover:bg-white border border-slate-300 shadow-sm flex items-center justify-center transition"
                                                    aria-label="Next image"
                                                >
                                                    <ChevronRight className="w-4 h-4 text-slate-900" />
                                                </button>
                                                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 text-[11px] font-medium bg-slate-900/70 text-white px-2 py-0.5 rounded-full">
                                                    {currentImageIndex + 1} / {galleryImages.length}
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    {galleryImages.length > 1 && (
                                        <div
                                            className={`grid grid-cols-4 sm:grid-cols-5 gap-1.5 sm:gap-2`}
                                        >
                                            {galleryImages.map((imgUrl, imgIdx) => (
                                                <button
                                                    key={imgIdx}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedImageIndex(imgIdx);
                                                        setZoomOrigin({ x: 50, y: 50 });
                                                    }}
                                                    className={`aspect-square rounded bg-slate-50 overflow-hidden border transition ${currentImageIndex === imgIdx
                                                        ? 'border-blue-950 ring-2 ring-blue-950'
                                                        : 'border-slate-200 opacity-70 hover:opacity-100'
                                                        }`}
                                                    aria-label={`View image ${imgIdx + 1}`}
                                                >
                                                    <img
                                                        src={imgUrl}
                                                        alt={`Thumbnail ${imgIdx + 1}`}
                                                        className="w-full h-full object-contain p-1 bg-white"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-col justify-between">
                                    <div>
                                        <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-1">
                                            {activeProductDetail.name}
                                        </h3>

                                        <button
                                            type="button"
                                            onClick={() => setReviewsModalOpen(true)}
                                            className="flex items-center space-x-1.5 mb-2 group/rating hover:opacity-80 transition flex-wrap"
                                            aria-label="View all reviews"
                                        >
                                            <div className="flex items-center text-blue-950">
                                                <Star className="w-4 h-4 fill-current" />
                                            </div>
                                            <span className="text-sm font-semibold text-slate-900 underline-offset-2 group-hover/rating:underline">
                                                {toNum(activeProductDetail.rating).toFixed(1)}
                                            </span>
                                            <span className="text-[12px] text-slate-500">
                                                ({activeProductDetail.reviewCount} reviews)
                                            </span>
                                            <MessageSquare className="w-3.5 h-3.5 text-slate-400 ml-1" />
                                        </button>

                                        <div className="flex items-baseline flex-wrap gap-2 sm:gap-2 mb-2">
                                            <span className="text-xl sm:text-2xl font-bold text-blue-950">
                                                {formatKES(toNum(activeProductDetail.price))}
                                            </span>
                                            {activeProductDetail.compareAtPrice !== null && (
                                                <span className="text-sm text-slate-400 line-through">
                                                    {formatKES(
                                                        toNum(activeProductDetail.compareAtPrice),
                                                    )}
                                                </span>
                                            )}
                                            <span
                                                className={`text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded ${STOCK_STYLES[normalizeStock(activeProductDetail.stock)].bg}`}
                                            >
                                                {STOCK_STYLES[normalizeStock(activeProductDetail.stock)].label}
                                            </span>
                                        </div>

                                        <p className="text-[13px] sm:text-sm text-slate-600 mb-4 whitespace-pre-line">
                                            {activeProductDetail.description}
                                        </p>

                                        {activeProductDetail.features.length > 0 && (
                                            <div className="mb-2">
                                                <h4 className="text-[11px] sm:text-xs font-bold text-slate-900 uppercase mb-1.5">
                                                    Key Highlights
                                                </h4>
                                                <ul className="space-y-1">
                                                    {activeProductDetail.features.map((f, i) => (
                                                        <li
                                                            key={i}
                                                            className="text-[12px] sm:text-xs text-slate-600 flex items-start gap-1.5"
                                                        >
                                                            <span className="w-1.5 h-1.5 bg-blue-950 rounded-full mt-1.5 shrink-0" />
                                                            <span>{f}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {Object.keys(activeProductDetail.specs).length > 0 && (
                                            <div className="mb-3">
                                                <h4 className="text-[11px] sm:text-xs font-bold text-slate-900 uppercase mb-1.5">
                                                    Specifications
                                                </h4>
                                                <div className="grid grid-cols-2 gap-1.5 text-[12px] sm:text-xs">
                                                    {Object.entries(
                                                        activeProductDetail.specs,
                                                    ).map(([k, v]) => (
                                                        <div
                                                            key={k}
                                                            className="bg-slate-50 p-1.5 rounded border border-slate-200"
                                                        >
                                                            <span className="text-slate-500 block text-[10px] sm:text-[11px]">
                                                                {k}
                                                            </span>
                                                            <span className="font-semibold text-slate-900">
                                                                {v}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className="space-y-2 mb-3 text-[12px] sm:text-xs text-slate-600 border-t border-b border-slate-100 py-3">
                                            <div className="flex items-center space-x-2">
                                                <ShieldCheck className="w-4 h-4 text-blue-950 shrink-0" />
                                                <span>1 Year Manufacturer Warranty Included</span>
                                            </div>
                                            <div className="flex items-center space-x-2">
                                                <Truck className="w-4 h-4 text-blue-950 shrink-0" />
                                                <span>Fast Express Delivery Available</span>
                                            </div>
                                            <div className="flex items-center space-x-2">
                                                <RotateCcw className="w-4 h-4 text-blue-950 shrink-0" />
                                                <span>30-Day Hassle-Free Return Policy</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 sm:gap-2 pt-2 border-t border-slate-200">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await handleAddToCart(activeProductDetail);
                                                handleCloseDetails();
                                            }}
                                            disabled={
                                                normalizeStock(activeProductDetail.stock) === 'out'
                                            }
                                            className="flex-1 bg-blue-950 hover:bg-blue-900 text-white font-semibold py-2.5 px-4 rounded text-[13px] sm:text-sm transition flex items-center justify-center space-x-2 disabled:opacity-50"
                                        >
                                            <ShoppingCart className="w-4 h-4" />
                                            <span>Add to Cart</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCloseDetails}
                                            className="bg-slate-100 hover:bg-slate-200 text-slate-900 font-medium py-2.5 px-3 sm:px-4 rounded text-[13px] sm:text-sm transition"
                                        >
                                            Close
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {activeProductDetail.relatedProducts.length > 0 && (
                                <div className="px-3 sm:px-6 pb-3 border-t border-slate-100 pt-2 sm:pt-3">
                                    <div className="flex items-center justify-between mb-2 sm:mb-2">
                                        <h4 className="text-[13px] sm:text-sm font-bold text-slate-900 uppercase">
                                            You may also like
                                        </h4>
                                        <span className="text-[10px] sm:text-[11px] text-slate-500">
                                            {activeProductDetail.relatedProducts.length} related
                                        </span>
                                    </div>

                                    <div
                                        className={`flex gap-2 sm:gap-2 overflow-x-auto pb-2 -mx-1 px-1 ${SCROLLBAR_HIDE}`}
                                    >
                                        {activeProductDetail.relatedProducts.map((rp) => {
                                            const rpPrice = toNum(rp.price);
                                            const rpCompare =
                                                rp.compareAtPrice !== null
                                                    ? toNum(rp.compareAtPrice)
                                                    : null;
                                            const rpDiscount =
                                                rp.discountPercentage ??
                                                (rpCompare && rpCompare > rpPrice
                                                    ? Math.round(
                                                        ((rpCompare - rpPrice) / rpCompare) * 100,
                                                    )
                                                    : null);

                                            return (
                                                <button
                                                    key={rp.id}
                                                    type="button"
                                                    onClick={() => handleSelectRelated(rp.id)}
                                                    className="shrink-0 w-32 sm:w-40 text-left group/rel"
                                                >
                                                    <div className="aspect-[20/16] rounded-sm bg-slate-50 overflow-hidden relative border border-slate-200 group-hover/rel:border-blue-950 transition-colors">
                                                        <img
                                                            src={rp.images[0] ?? '/placeholder.jpeg'}
                                                            alt={rp.name}
                                                            className="w-full h-full object-cover group-hover/rel:scale-105 transition-transform duration-300"
                                                        />
                                                        {rpDiscount && (
                                                            <span className="absolute top-1 left-1 bg-blue-950 text-white font-bold text-[11px] px-1.5 py-0.5 rounded">
                                                                -{rpDiscount}%
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[10px] sm:text-[11px] font-medium text-slate-600 uppercase mt-1.5 truncate">
                                                        {rp.brand}
                                                    </p>
                                                    <p className="text-[11px] sm:text-[12px] font-semibold text-slate-900 truncate group-hover/rel:text-blue-950">
                                                        {rp.name}
                                                    </p>
                                                    <p className="text-[11px] sm:text-[12px] font-bold text-blue-950 mt-0.5">
                                                        {formatKES(rpPrice)}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {activeProductDetail && reviewsModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-3xl rounded border border-slate-200 overflow-hidden relative max-h-[90vh] flex flex-col">
                        <div className="flex items-start justify-between px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200 bg-slate-50 shrink-0 gap-2">
                            <div className="min-w-0">
                                <p className="text-[10px] sm:text-[11px] uppercase font-semibold text-slate-600">
                                    Reviews for
                                </p>
                                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                                    {activeProductDetail.name}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setReviewsModalOpen(false)}
                                className="p-1.5 sm:p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div
                            className={`overflow-y-auto flex-1 p-3 sm:p-5 space-y-2 sm:space-y-3 ${SCROLLBAR_HIDE}`}
                        >
                            <div className="flex items-center gap-2 sm:gap-2 bg-slate-50 border border-slate-200 rounded p-3 sm:p-4">
                                <div className="text-center shrink-0">
                                    <p className="text-2xl sm:text-3xl font-bold text-slate-900">
                                        {averageReviewRating.toFixed(1)}
                                    </p>
                                    <div className="flex justify-center text-blue-950 mt-1">
                                        {Array.from({ length: 5 }).map((_, i) => (
                                            <Star
                                                key={i}
                                                className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${i < Math.round(averageReviewRating)
                                                    ? 'fill-current'
                                                    : 'text-slate-300'
                                                    }`}
                                            />
                                        ))}
                                    </div>
                                    <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1">
                                        {reviews.length} reviews
                                    </p>
                                </div>
                                <div className="flex-1 border-l border-slate-200 pl-3 sm:pl-4 min-w-0">
                                    <p className="text-[12px] text-slate-600">
                                        Based on verified purchases and community submissions.
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        Add your own review below ↓
                                    </p>
                                </div>
                            </div>

                            <form
                                onSubmit={handleSubmitReview}
                                className="bg-white border border-slate-200 rounded p-2 sm:p-4 space-y-2"
                            >
                                <div className="flex items-center justify-between">
                                    <h3 className="text-[13px] sm:text-sm font-bold text-slate-900">
                                        Write a review
                                    </h3>
                                    {reviewSubmitted && (
                                        <span className="inline-flex items-center gap-1 text-[11px] sm:text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                                            <CheckCircle2 className="w-3 h-3" />
                                            Submitted
                                        </span>
                                    )}
                                </div>

                                {reviewError && (
                                    <div className="text-[12px] text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1.5">
                                        {reviewError}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] sm:text-[11px] font-semibold uppercase text-slate-600 mb-1">
                                            Your name
                                        </label>
                                        <input
                                            type="text"
                                            value={reviewForm.author}
                                            onChange={(e) =>
                                                setReviewForm({
                                                    ...reviewForm,
                                                    author: e.target.value,
                                                })
                                            }
                                            placeholder="e.g. Jane W."
                                            required
                                            maxLength={120}
                                            className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-2 text-[12px] sm:text-xs focus:outline-none focus:ring-1 focus:ring-blue-950 focus:border-blue-950"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] sm:text-[11px] font-semibold uppercase text-slate-600 mb-1">
                                            Rating
                                        </label>
                                        <div className="flex items-center gap-1">
                                            {[1, 2, 3, 4, 5].map((n) => (
                                                <button
                                                    key={n}
                                                    type="button"
                                                    onClick={() =>
                                                        setReviewForm({
                                                            ...reviewForm,
                                                            rating: n,
                                                        })
                                                    }
                                                    className="p-1"
                                                    aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                                                >
                                                    <Star
                                                        className={`w-5 h-5 transition ${n <= reviewForm.rating
                                                            ? 'text-blue-950 fill-current'
                                                            : 'text-slate-300'
                                                            }`}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] sm:text-[11px] font-semibold uppercase text-slate-600 mb-1">
                                        Title (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={reviewForm.title}
                                        onChange={(e) =>
                                            setReviewForm({
                                                ...reviewForm,
                                                title: e.target.value,
                                            })
                                        }
                                        placeholder="Summarize your experience"
                                        maxLength={200}
                                        className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-2 text-[12px] sm:text-xs focus:outline-none focus:ring-1 focus:ring-blue-950 focus:border-blue-950"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] sm:text-[11px] font-semibold uppercase text-slate-600 mb-1">
                                        Your review
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={reviewForm.body}
                                        onChange={(e) =>
                                            setReviewForm({
                                                ...reviewForm,
                                                body: e.target.value,
                                            })
                                        }
                                        placeholder="Tell others what you think…"
                                        required
                                        className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-2 text-[12px] sm:text-xs resize-none focus:outline-none focus:ring-1 focus:ring-blue-950 focus:border-blue-950"
                                    />
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={reviewSubmitting}
                                        className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-semibold px-4 py-2 rounded-sm text-[12px] sm:text-xs transition disabled:opacity-50"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        {reviewSubmitting ? 'Posting…' : 'Post review'}
                                    </button>
                                </div>
                            </form>

                            <div className="space-y-2">
                                <h3 className="text-[13px] sm:text-sm font-bold text-slate-900">
                                    All reviews ({reviews.length})
                                </h3>

                                {reviewsLoading && (
                                    <p className="text-[12px] text-slate-500">Loading reviews…</p>
                                )}

                                {!reviewsLoading && reviews.length === 0 && (
                                    <p className="text-[12px] text-slate-500">
                                        No reviews yet. Be the first to review this product.
                                    </p>
                                )}

                                {reviews.map((review) => (
                                    <div
                                        key={review.id}
                                        className="border border-slate-200 rounded p-2 space-y-1.5"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[12px] font-semibold text-slate-900 truncate">
                                                    {review.author}
                                                    {review.verified && (
                                                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
                                                            <CheckCircle2 className="w-2.5 h-2.5" />
                                                            Verified
                                                        </span>
                                                    )}
                                                </p>
                                                <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                                    {Array.from({ length: 5 }).map((_, i) => (
                                                        <Star
                                                            key={i}
                                                            className={`w-3 h-3 ${i < review.rating
                                                                ? 'text-blue-950 fill-current'
                                                                : 'text-slate-300'
                                                                }`}
                                                        />
                                                    ))}
                                                    <span className="text-[10px] text-slate-400 ml-1 font-mono">
                                                        {review.date}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <p className="text-[12px] font-semibold text-slate-900">
                                            {review.title}
                                        </p>
                                        <p className="text-[12px] text-slate-600">
                                            {review.body}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}