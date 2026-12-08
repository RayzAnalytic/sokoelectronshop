'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ShoppingCart, Clock } from 'lucide-react';
import { useCart } from '@/lib/store/cart';
import {
  catalogApi,
  type CatalogDealCard,
  type SpecialDealsQuery,
} from '@/lib/api';

const toNum = (v: string | number | null | undefined): number => {
  if (v === null || v === undefined) return 0;
  return typeof v === 'number' ? v : Number(v);
};

const formatKES = (n: number) => `KES ${n.toLocaleString('en-KE')}`;

function formatRemaining(ms: number): string {
  if (ms <= 0) return 'Expired';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (days >= 1) return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  if (hours >= 1) return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return `${pad(minutes)}m ${pad(seconds)}s`;
}

function urgencyClass(ms: number): string {
  if (ms <= 0) return 'bg-slate-50 text-slate-500 border-slate-200';
  const hours = ms / 3_600_000;
  if (hours < 6) return 'bg-[#202D5B]/10 text-[#202D5B] border-[#202D5B]/30';
  if (hours < 24) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-[#F4F6FA] text-slate-700 border-slate-200';
}

type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

const stockStatusFor = (deal: CatalogDealCard): StockStatus => {
  if (!deal.inStock || deal.stockCount <= 0) return 'Out of Stock';
  if (deal.stockCount < 5) return 'Low Stock';
  return 'In Stock';
};

const STOCK_BADGE_STYLES: Record<StockStatus, string> = {
  'In Stock': 'bg-[#16A34A] text-white',
  'Low Stock': 'bg-amber-500 text-white',
  'Out of Stock': 'bg-slate-500 text-white',
};

const DEALS_LIMIT = 5;

export default function DealsSection() {
  const [deals, setDeals] = useState<CatalogDealCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cartAddingId, setCartAddingId] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);

  const addItem = useCart((s) => s.addItem);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);

    const query: SpecialDealsQuery = {
      sort_by: 'Featured Deals',
    };

    catalogApi.specialDeals
      .list(query, ctrl.signal)
      .then((cards) => {
        if (ctrl.signal.aborted) return;
        setDeals(cards.slice(0, DEALS_LIMIT));
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDeals([]);
        setError('Could not load current deals.');
      })
      .finally(() => {
        if (ctrl.signal.aborted) return;
        setLoading(false);
        setHasLoadedOnce(true);
      });

    return () => ctrl.abort();
  }, []);

  const activeDeals = useMemo(() => {
    if (now === null) return deals;
    return deals.filter((deal) => {
      if (!deal.endDate) return true;
      return new Date(deal.endDate).getTime() > now;
    });
  }, [deals, now]);

  const handleAddToCart = useCallback(
    async (deal: CatalogDealCard, e: React.MouseEvent): Promise<void> => {
      e.preventDefault();
      e.stopPropagation();
      if (!deal.inStock) return;

      setCartAddingId(deal.id);
      try {
        await addItem({
          variantId: deal.productId,
          productId: deal.productId,
          name: deal.name,
          brand: deal.brand,
          image: deal.image || '',
          unitPrice: toNum(deal.price),
          compareAtPrice: toNum(deal.originalPrice),
          slug: deal.productId,
          stockCount: deal.stockCount,
          stock: stockStatusFor(deal),
        });
      } finally {
        setCartAddingId(null);
      }
    },
    [addItem],
  );

  return (
    <section className="bg-white py-4 sm:py-7 border-b border-slate-200">
      <div className="max-w-8xl mx-auto px-2.5 sm:px-5 lg:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-3 sm:mb-5 gap-2">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900">
              Special <span className="text-[#202D5B]">Deals</span> &amp; Discounts
            </h2>
            <p className="text-[12px] sm:text-[13px] md:text-[14px] text-[#64748B] mt-0.5">
              Save big on premium electronics with verified price drops and special offers.
            </p>
          </div>
          <Link
            href="/pages/products/specialdeals"
            className="text-[12px] sm:text-[13px] md:text-[14px] font-semibold text-[#202D5B] hover:underline inline-flex items-center shrink-0 self-start sm:self-auto"
          >
            View all deals →
          </Link>
        </div>

        {loading && activeDeals.length === 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5">
            {Array.from({ length: DEALS_LIMIT }).map((_, i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse"
              >
                <div className="h-32 sm:h-36 bg-slate-100" />
                <div className="p-2 space-y-1.5">
                  <div className="h-3 bg-slate-100 rounded-full w-1/2" />
                  <div className="h-4 bg-slate-100 rounded w-3/4" />
                  <div className="h-8 bg-slate-100 rounded mt-1.5" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && hasLoadedOnce && (error || activeDeals.length === 0) && (
          <div className="bg-[#F4F6FA] border border-dashed border-slate-300 rounded-xl p-8 text-center">
            <Clock className="w-8 h-8 text-[#202D5B] mx-auto mb-1.5" />
            <p className="text-[13px] sm:text-sm font-medium text-slate-900">
              {error ?? 'No active deals right now'}
            </p>
            <p className="text-[12px] text-[#64748B] mt-1">
              Check back soon for new promotions.
            </p>
          </div>
        )}

        {!loading && !error && activeDeals.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-2.5">
            {activeDeals.map((deal) => {
              const isAdding = cartAddingId === deal.id;
              const price = toNum(deal.price);
              const previousPrice = toNum(deal.originalPrice);
              const stockStatus = stockStatusFor(deal);
              const discountPct = deal.discountPct;

              const remainingMs =
                now !== null && deal.endDate
                  ? new Date(deal.endDate).getTime() - now
                  : null;
              const remainingLabel =
                remainingMs !== null ? formatRemaining(remainingMs) : null;

              return (
                <div
                  key={deal.id}
                  className="group bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-[#202D5B]/50 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="h-32 sm:h-36 w-full bg-white border-b border-slate-100 overflow-hidden relative p-2">
                      <Link href={`/pages/products/specialdeals?open=${deal.productId}`} className="block w-full h-full">
                        {deal.image ? (
                          <img
                            src={deal.image}
                            alt={deal.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#F4F6FA] rounded-lg">
                            <ShoppingCart className="w-8 h-8 text-slate-400" />
                          </div>
                        )}
                      </Link>

                      <span className="absolute top-1.5 left-1.5 z-10 bg-[#202D5B] text-white font-bold text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full shadow-xs">
                        {discountPct}% OFF
                      </span>

                      <span
                        className={`absolute bottom-1.5 left-1.5 z-10 text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-full shadow-xs ${STOCK_BADGE_STYLES[stockStatus]}`}
                      >
                        {stockStatus}
                      </span>
                    </div>

                    <div className="p-2 pb-1">
                      <p className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide truncate">
                        {deal.brand}
                      </p>

                      <Link href={`/pages/products/specialdeals?open=${deal.productId}`} className="block">
                        <h3 className="text-[12px] sm:text-[12.5px] leading-snug font-semibold text-slate-900 group-hover:text-[#202D5B] transition-colors line-clamp-2 min-h-[2rem] mt-0.5 mb-1">
                          {deal.name}
                        </h3>
                      </Link>

                      {remainingLabel && remainingMs !== null && (
                        <div
                          className={`inline-flex items-center gap-1.5 text-[10px] font-medium border rounded px-1.5 py-0.5 ${urgencyClass(
                            remainingMs,
                          )}`}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{remainingLabel}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-2 pt-1 mt-auto">
                    <div className="pt-1.5 border-t border-slate-100">
                      <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mb-1.5 min-w-0">
                        <span className="text-[13px] sm:text-[14px] font-bold text-[#202D5B] whitespace-nowrap">
                          {formatKES(price)}
                        </span>
                        <span className="text-[10px] text-[#64748B] line-through whitespace-nowrap">
                          {formatKES(previousPrice)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleAddToCart(deal, e)}
                        disabled={isAdding || stockStatus === 'Out of Stock'}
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
                        ) : stockStatus === 'Out of Stock' ? (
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
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
