'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Home,
  ChevronRight,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Tag,
  Truck,
  ArrowRight,
  ShieldCheck,
  Heart,
  X,
  Store,
  Zap,
  Smartphone,
  RotateCcw,
  CheckSquare,
  Square,
  AlertTriangle,
  StickyNote,
  Banknote,
  Loader2,
} from 'lucide-react';
import Header from '@/components/homepage/Navbar';
import Footer from '@/components/homepage/Footer';
import { useCart, type CartItem as LocalCartItem } from '@/lib/store/cart';
import {
  api,
  cartApi,
  checkoutApi,
  whatsappApi,
  whatsapfloatApi,
  shippingApi,
  ApiError,
  type Cart as ServerCart,
  type CartItem as ServerCartItem,
  type CartMergeItemInput,
  type DeliveryMethod,
  type ShippingRate,
  type ShippingZone,
} from '@/lib/api';

interface CartConfig {
  taxEnabled: boolean;
  taxRate: number;
  pricesIncludeTax: boolean;
}

const DEFAULT_CONFIG: CartConfig = {
  taxEnabled: true,
  taxRate: 0.16,
  pricesIncludeTax: true,
};

function parseTaxFromConfig(raw: {
  tax?: {
    enabled?: boolean;
    rate?: string | number;
    prices_include_tax?: boolean;
  };
  tax_rate?: string | number;
}): CartConfig {
  const parseNum = (s: string | number | undefined, fallback: number) => {
    if (s === undefined) return fallback;
    const n = typeof s === 'number' ? s : parseFloat(s);
    return Number.isFinite(n) ? n : fallback;
  };

  let taxEnabled = DEFAULT_CONFIG.taxEnabled;
  let taxRate = DEFAULT_CONFIG.taxRate;
  let pricesIncludeTax = DEFAULT_CONFIG.pricesIncludeTax;

  if (raw.tax && (raw.tax.rate !== undefined || raw.tax.enabled !== undefined)) {
    taxEnabled = raw.tax.enabled ?? true;
    const rawRate = parseNum(raw.tax.rate, 16);
    taxRate = rawRate > 1 ? rawRate / 100 : rawRate;
    pricesIncludeTax = raw.tax.prices_include_tax ?? false;
  } else if (raw.tax_rate !== undefined) {
    const rawRate = parseNum(raw.tax_rate, 16);
    taxRate = rawRate > 1 ? rawRate / 100 : rawRate;
    pricesIncludeTax = false;
  }

  return { taxEnabled, taxRate, pricesIncludeTax };
}

function formatKES(amount: number): string {
  if (!Number.isFinite(amount)) return 'KES 0';
  return `KES ${amount.toLocaleString('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function rateIcon(method: string, active: boolean): React.ReactNode {
  const cls = `w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-blue-950' : 'text-slate-400'}`;
  if (method === 'express') return <Zap className={cls} />;
  if (method === 'pickup') return <Store className={cls} />;
  return <Truck className={cls} />;
}

interface ViewItem {
  id: string;
  productId: string;
  name: string;
  brand: string;
  image: string;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  stock: string;
  stockCount: number;
}

function fromLocal(item: LocalCartItem): ViewItem {
  return {
    id: item.id,
    productId: item.productId,
    name: item.name,
    brand: item.brand ?? '',
    image: item.image,
    unitPrice: item.unitPrice,
    compareAtPrice: item.compareAtPrice ?? null,
    quantity: item.quantity,
    stock: item.stock ?? '',
    stockCount: item.stockCount ?? 0,
  };
}

function fromServer(item: ServerCartItem): ViewItem {
  return {
    id: String(item.id),
    productId: item.productId,
    name: item.name,
    brand: item.brand ?? '',
    image: item.image,
    unitPrice: Number.parseFloat(item.unitPrice) || 0,
    compareAtPrice: item.compareAtPrice
      ? Number.parseFloat(item.compareAtPrice)
      : null,
    quantity: item.quantity,
    stock: item.stock ?? '',
    stockCount: item.stockCount ?? 0,
  };
}

function toMergeItem(item: LocalCartItem): CartMergeItemInput {
  const rawImage = item.image || '';
  const image = rawImage.startsWith('data:') ? '' : rawImage;
  return {
    product_id: item.productId,
    productId: item.productId,
    name: item.name,
    brand: item.brand,
    image,
    unit_price: item.unitPrice,
    unitPrice: item.unitPrice,
    compare_at_price: item.compareAtPrice ?? null,
    compareAtPrice: item.compareAtPrice ?? null,
    quantity: item.quantity,
    stock: item.stock,
    stock_count: item.stockCount,
    stockCount: item.stockCount,
  };
}

function isValidMergeItem(item: CartMergeItemInput): boolean {
  const pid = item.product_id ?? item.productId;
  const price = item.unit_price ?? item.unitPrice;
  return (
    !!pid &&
    !!item.name &&
    price !== undefined &&
    price !== null &&
    price !== '' &&
    typeof item.quantity === 'number' &&
    item.quantity > 0
  );
}

export default function CartPage() {
  const router = useRouter();

  const localItems = useCart((s) => s.items);
  const localUpdateQty = useCart((s) => s.updateQty);
  const localRemoveItem = useCart((s) => s.removeItem);
  const localClear = useCart((s) => s.clear);

  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [cartConfig, setCartConfig] = useState<CartConfig>(DEFAULT_CONFIG);

  const [serverCart, setServerCart] = useState<ServerCart | null>(null);

  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [zonesLoading, setZonesLoading] = useState(true);
  const [zonesError, setZonesError] = useState(false);
  const [selectedCounty, setSelectedCounty] = useState<string>('');
  const [selectedRateId, setSelectedRateId] = useState<number | null>(null);

  const [deselectedIds, setDeselectedIds] = useState<Set<string>>(new Set());
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [couponMessage, setCouponMessage] = useState<string>('');
  const [couponValidating, setCouponValidating] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [notesOpen, setNotesOpen] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [shopWaDigits, setShopWaDigits] = useState<string>('');
  const [whatsappBusy, setWhatsappBusy] = useState(false);
  const [whatsappMessage, setWhatsappMessage] = useState<{
    kind: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const cfg = await checkoutApi.config();
        if (cancelled) return;
        setCartConfig(parseTaxFromConfig(cfg));
      } catch {
      }
      try {
        const waCfg = await whatsapfloatApi.config();
        if (cancelled) return;
        const digits = (waCfg?.phoneNumber || '').replace(/\D+/g, '');
        if (digits) setShopWaDigits(digits);
      } catch {
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await shippingApi.zones();
        if (cancelled) return;
        setZones(data);
      } catch {
        if (!cancelled) setZonesError(true);
      } finally {
        if (!cancelled) setZonesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!zones.length || selectedCounty) return;
    const preferred = zones.find((z) => z.counties.includes('Nairobi'));
    const fallback = preferred?.counties[0] ?? zones[0]?.counties[0];
    if (fallback) setSelectedCounty(fallback);
  }, [zones, selectedCounty]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const me = await api.me();
        if (cancelled) return;

        const authed = !!me;
        setIsAuthed(authed);

        if (!authed) {
          setAuthChecked(true);
          return;
        }

        const localSnapshot = useCart.getState().items;
        const mergeItems = localSnapshot
          .map(toMergeItem)
          .filter(isValidMergeItem);

        let next: ServerCart;

        if (mergeItems.length > 0) {
          try {
            next = await cartApi.merge(mergeItems);
            useCart.getState().clear();
          } catch (err) {
            console.warn('Cart merge failed, dropping local snapshot:', err);
            useCart.getState().clear();
            next = await cartApi.get();
          }
        } else {
          if (localSnapshot.length > 0) {
            useCart.getState().clear();
          }
          next = await cartApi.get();
        }

        if (cancelled) return;
        setServerCart(next);
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const items: ViewItem[] = useMemo(() => {
    if (!authChecked) return [];
    if (isAuthed) {
      return serverCart ? serverCart.items.map(fromServer) : [];
    }
    return localItems.map(fromLocal);
  }, [authChecked, isAuthed, serverCart, localItems]);

  const isInitialLoading =
    !authChecked || (isAuthed && serverCart === null && !loadError);

  const isSelected = (id: string) => !deselectedIds.has(id);
  const selectedItems = items.filter((i) => isSelected(i.id));
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const selectedZone = useMemo(() => {
    if (!selectedCounty) return null;
    return zones.find((z) => z.counties.includes(selectedCounty)) ?? null;
  }, [zones, selectedCounty]);

  useEffect(() => {
    if (!selectedZone) {
      setSelectedRateId(null);
      return;
    }
    if (selectedZone.rates.some((r) => r.id === selectedRateId)) return;
    const preferred =
      selectedZone.rates.find((r) => r.method === 'standard') ??
      selectedZone.rates[0];
    setSelectedRateId(preferred?.id ?? null);
  }, [selectedZone, selectedRateId]);

  const selectedRate: ShippingRate | null = useMemo(() => {
    if (!selectedZone) return null;
    return selectedZone.rates.find((r) => r.id === selectedRateId) ?? null;
  }, [selectedZone, selectedRateId]);

  const selectedMethodKey = (selectedRate?.method ?? 'standard') as DeliveryMethod;

  const ratePrice = selectedRate ? Number(selectedRate.price) || 0 : 0;
  const rateThreshold =
    selectedRate && selectedRate.freeShippingThreshold !== null
      ? Number(selectedRate.freeShippingThreshold)
      : null;

  const updateQty = useCallback(
    async (id: string, qty: number) => {
      if (qty < 1) return;
      setErrorMessage(null);

      if (isAuthed) {
        setBusyItemId(id);
        try {
          const updated = await cartApi.updateQty(Number(id), qty);
          setServerCart(updated);
        } catch {
          setErrorMessage('Could not update quantity. Please try again.');
        } finally {
          setBusyItemId(null);
        }
      } else {
        localUpdateQty(id, qty);
      }
    },
    [isAuthed, localUpdateQty],
  );

  const removeItem = useCallback(
    async (id: string) => {
      setErrorMessage(null);

      if (isAuthed) {
        setBusyItemId(id);
        try {
          const updated = await cartApi.removeItem(Number(id));
          setServerCart(updated);
        } catch {
          setErrorMessage('Could not remove item. Please try again.');
        } finally {
          setBusyItemId(null);
        }
      } else {
        localRemoveItem(id);
      }
    },
    [isAuthed, localRemoveItem],
  );

  const clearCart = useCallback(async () => {
    setErrorMessage(null);

    if (isAuthed) {
      setBusyAll(true);
      try {
        await cartApi.clear();
        setServerCart((prev) =>
          prev
            ? { ...prev, items: [], itemCount: 0, totalUnits: 0, subtotal: '0.00' }
            : null,
        );
      } catch {
        setErrorMessage('Could not clear cart. Please try again.');
      } finally {
        setBusyAll(false);
      }
    } else {
      localClear();
    }
  }, [isAuthed, localClear]);

  const handleUpdateQuantity = (item: ViewItem, newQty: number): void => {
    if (newQty < 1) return;
    if (item.stockCount && newQty > item.stockCount) {
      alert(
        `Cannot add more. Maximum available stock for this item is ${item.stockCount}.`,
      );
      return;
    }
    void updateQty(item.id, newQty);
  };

  const handleRemoveItem = (id: string): void => {
    void removeItem(id);
    setDeselectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleToggleSelect = (id: string): void => {
    setDeselectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = (): void => {
    if (allSelected) {
      setDeselectedIds(new Set(items.map((i) => i.id)));
    } else {
      setDeselectedIds(new Set());
    }
  };

  const handleRemoveSelected = (): void => {
    void Promise.all(selectedItems.map((i) => removeItem(i.id)));
    setDeselectedIds(new Set());
  };

  const handleClearCart = (): void => {
    if (confirm('Remove all items from your cart?')) {
      void clearCart();
      setDeselectedIds(new Set());
      setAppliedCoupon('');
      setAppliedDiscount(0);
      setCouponMessage('');
      setPromoOpen(false);
    }
  };

  const handleApplyCoupon = async (
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    e.preventDefault();

    const code = couponCode.trim().toUpperCase();
    if (!code) return;

    const currentSubtotal = selectedItems.reduce(
      (acc, item) => acc + item.unitPrice * item.quantity,
      0,
    );

    setCouponValidating(true);
    setCouponMessage('');

    try {
      const result = await checkoutApi.validateCoupon(code, currentSubtotal);

      if (result.valid) {
        const pct = parseFloat(result.percent_off ?? '0');
        const fraction = Number.isFinite(pct) ? pct : 0;
        setAppliedDiscount(fraction);
        setAppliedCoupon(result.code ?? code);
        setCouponMessage(result.message || 'Discount applied.');
        setPromoOpen(false);
      } else {
        setAppliedCoupon('');
        setAppliedDiscount(0);
        setCouponMessage(result.message || 'Invalid coupon code.');
      }
    } catch {
      setAppliedCoupon('');
      setAppliedDiscount(0);
      setCouponMessage('Could not validate the coupon. Please try again.');
    } finally {
      setCouponValidating(false);
    }
  };

  const handleRemoveCoupon = (): void => {
    setAppliedCoupon('');
    setAppliedDiscount(0);
    setCouponCode('');
    setCouponMessage('');
  };

  const subtotal = selectedItems.reduce<number>(
    (acc, item) => acc + item.unitPrice * item.quantity,
    0,
  );

  const discountAmount = subtotal * appliedDiscount;

  const shippingFee = (() => {
    if (!selectedRate) return 0;
    if (subtotal === 0) return 0;
    if (rateThreshold !== null && subtotal >= rateThreshold) return 0;
    return ratePrice;
  })();

  const { taxAmount, total } = useMemo(() => {
    const taxable = subtotal - discountAmount;
    let tax = 0;
    let tot = taxable + shippingFee;

    if (cartConfig.taxEnabled) {
      if (cartConfig.pricesIncludeTax) {
        tax = (taxable * cartConfig.taxRate) / (1 + cartConfig.taxRate);
      } else {
        tax = taxable * cartConfig.taxRate;
        tot += tax;
      }
    }

    if (!Number.isFinite(tot)) {
      console.error('Cart totals produced NaN — check config:', cartConfig);
      tot = taxable + shippingFee;
    }

    return { taxAmount: tax, total: tot };
  }, [subtotal, discountAmount, shippingFee, cartConfig]);

  const taxPercent = Math.round(cartConfig.taxRate * 100);

  const hasFreeShipping = rateThreshold !== null && rateThreshold > 0;
  const remainingForFreeShipping = hasFreeShipping
    ? Math.max(0, (rateThreshold as number) - subtotal)
    : 0;
  const freeShippingProgress = hasFreeShipping
    ? Math.min(100, (subtotal / (rateThreshold as number)) * 100)
    : 0;

  const estimatedDelivery = selectedRate?.eta || '—';

  const canCheckout =
    selectedItems.length > 0 && !!selectedCounty && !!selectedRate;

  const handleCheckout = (): void => {
    if (selectedItems.length === 0) {
      alert('Please select at least one item to checkout.');
      return;
    }
    if (!selectedCounty) {
      alert('Please select a delivery county.');
      return;
    }
    if (!selectedRate) {
      alert('Please select a delivery method.');
      return;
    }

    const params = new URLSearchParams();
    params.set('items', selectedItems.map((i) => i.productId).join(','));
    params.set('delivery', selectedMethodKey);
    params.set('county', selectedCounty);
    params.set('rate_id', String(selectedRate.id));
    if (appliedCoupon) params.set('coupon', appliedCoupon);
    if (orderNotes.trim()) params.set('notes', orderNotes.trim());

    router.push(`/pages/checkout?${params.toString()}`);
  };

  const handleWhatsAppOrder = async (): Promise<void> => {
    if (selectedItems.length === 0) {
      alert('Please select at least one item to send via WhatsApp.');
      return;
    }

    setWhatsappMessage(null);

    if (!isAuthed) {
      const itemsText = selectedItems
        .map(
          (item) =>
            `• ${item.name} (x${item.quantity}) - ${formatKES(item.unitPrice * item.quantity)}`,
        )
        .join('%0A');

      const shippingText = shippingFee === 0 ? 'FREE' : formatKES(shippingFee);

      const message = `Hello! I would like to place an order:%0A%0A${itemsText}%0A%0ASubtotal: ${formatKES(
        subtotal,
      )}%0ADiscount: -${formatKES(discountAmount)}%0AShipping (${selectedMethodKey}, ${selectedCounty}): ${shippingText}%0AVAT (${taxPercent}%): ${formatKES(
        taxAmount,
      )}%0A%0A*Total: ${formatKES(total)}*${orderNotes
        ? `%0A%0ANotes: ${encodeURIComponent(orderNotes)}`
        : ''
        }`;

      let digits = shopWaDigits;
      if (!digits) {
        try {
          const waCfg = await whatsapfloatApi.config();
          digits = (waCfg?.phoneNumber || '').replace(/\D+/g, '');
          if (digits) setShopWaDigits(digits);
        } catch {
        }
      }
      const waTarget = digits
        ? `https://wa.me/${digits}?text=${message}`
        : `https://wa.me/?text=${message}`;
      window.open(waTarget, '_blank', 'noopener,noreferrer');
      return;
    }

    setWhatsappBusy(true);

    try {
      const result = await whatsappApi.cartHandoff({
        items: selectedItems.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
        delivery: selectedMethodKey,
        coupon: appliedCoupon || null,
        notes: orderNotes.trim() || null,
      });

      switch (result.status) {
        case 'sent':
          setWhatsappMessage({
            kind: 'success',
            text:
              result.message ||
              'Cart sent to your WhatsApp. Tap the link there to continue.',
          });
          break;

        case 'fallback':
          if (result.checkout_url) {
            window.open(result.checkout_url, '_blank', 'noopener,noreferrer');
          }
          setWhatsappMessage({
            kind: 'info',
            text:
              result.message ||
              'Opening secure web checkout to complete your order…',
          });
          break;

        case 'unverified':
          setWhatsappMessage({
            kind: 'error',
            text:
              result.message ||
              'Verify your WhatsApp number in account settings to continue.',
          });
          break;

        case 'disabled':
          setWhatsappMessage({
            kind: 'error',
            text:
              result.message ||
              'WhatsApp checkout is currently unavailable. Please use web checkout.',
          });
          break;

        default:
          setWhatsappMessage({
            kind: 'info',
            text: result.message || 'WhatsApp handoff completed.',
          });
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 409 &&
        err.code === 'UNVERIFIED'
      ) {
        setWhatsappMessage({
          kind: 'error',
          text:
            'Verify your WhatsApp number in account settings to continue.',
        });
      } else if (err instanceof ApiError && err.status === 401) {
        setWhatsappMessage({
          kind: 'error',
          text: 'Please sign in again to use WhatsApp checkout.',
        });
      } else {
        setWhatsappMessage({
          kind: 'error',
          text: 'Could not start WhatsApp checkout. Please try again.',
        });
      }
    } finally {
      setWhatsappBusy(false);
    }
  };

  const totalUnits = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <Header />

      <main className="max-w-8xl mx-auto px-2 py-2 space-y-2">
        <nav className="flex items-center space-x-2 text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-900 flex items-center space-x-1">
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-900 font-medium">Shopping Cart</span>
        </nav>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-[15px] font-semibold text-slate-900">Shopping cart</h1>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Manage your selected items and proceed to secure checkout.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {items.length > 0 && (
              <button
                onClick={handleClearCart}
                disabled={busyAll}
                className="text-[13px] font-medium text-red-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                Clear cart
              </button>
            )}
            <span className="text-[13px] font-medium bg-blue-50 text-blue-950 px-2 py-0.5 rounded border border-blue-100 whitespace-nowrap">
              {totalUnits} item{totalUnits !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {errorMessage && (
          <div className="bg-red-50 border border-red-100 rounded px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[13px] text-red-700">{errorMessage}</span>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-500 hover:text-red-700"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isInitialLoading ? (
          <div className="bg-white border border-slate-200 rounded-xl py-16 flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
            <p className="text-[13px] text-slate-500">Loading your cart…</p>
          </div>
        ) : items.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
            <div className="lg:col-span-8 space-y-2">
              {hasFreeShipping && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] text-slate-700">
                      {remainingForFreeShipping > 0 ? (
                        <>
                          Add{' '}
                          <span className="font-semibold text-slate-900">
                            {formatKES(remainingForFreeShipping)}
                          </span>{' '}
                          more for free delivery
                        </>
                      ) : (
                        <span className="text-emerald-700 font-medium">
                          You&apos;ve unlocked free delivery
                        </span>
                      )}
                    </p>
                    <Truck className="w-3.5 h-3.5 text-blue-950 shrink-0" />
                  </div>
                  <div className="h-1.5 rounded bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full transition-all ${freeShippingProgress >= 100 ? 'bg-emerald-500' : 'bg-blue-950'
                        }`}
                      style={{ width: `${freeShippingProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 flex-wrap">
                <button
                  onClick={handleSelectAll}
                  className="inline-flex items-center gap-2 text-[13px] text-slate-700 hover:text-slate-900"
                >
                  {allSelected ? (
                    <CheckSquare className="w-4 h-4 text-blue-950" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  <span>Select all</span>
                </button>
                {selectedItems.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-slate-500 whitespace-nowrap">
                      {selectedItems.length} selected
                    </span>
                    <button
                      onClick={handleRemoveSelected}
                      className="text-[13px] font-medium text-red-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                {items.map((item) => {
                  const isLowStock = item.stockCount > 0 && item.stockCount <= 3;
                  const isBusy = busyItemId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 transition-colors ${isBusy ? 'opacity-50' : 'hover:bg-slate-50/50'
                        }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                        <button
                          onClick={() => handleToggleSelect(item.id)}
                          className="shrink-0"
                          aria-label="Select item"
                        >
                          {isSelected(item.id) ? (
                            <CheckSquare className="w-4 h-4 text-blue-950" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        <Link
                          href={`/pages/products?open=${item.productId}`}
                          className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-white overflow-hidden shrink-0 border border-slate-200 block"
                        >
                          <img
                            src={item.image || '/placeholder.jpeg'}
                            alt={item.name}
                            className="w-full h-full object-contain p-1 bg-white"
                          />
                        </Link>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          {item.brand && (
                            <span className="text-[13px] font-medium text-blue-950 uppercase">
                              {item.brand}
                            </span>
                          )}
                          <Link href={`/pages/products?open=${item.productId}`}>
                            <h3 className="text-[13px] font-semibold text-slate-900 hover:text-blue-950 transition truncate">
                              {item.name}
                            </h3>
                          </Link>
                          {item.stock && (
                            <p
                              className={`text-[13px] font-medium inline-flex items-center gap-1 ${isLowStock ? 'text-amber-600' : 'text-emerald-600'
                                }`}
                            >
                              {isLowStock && <AlertTriangle className="w-3 h-3" />}
                              {item.stock}
                              {item.stockCount > 0 && ` • Max ${item.stockCount}`}
                            </p>
                          )}
                          <div className="flex items-baseline gap-2 pt-0.5">
                            <span className="text-[13px] font-bold text-slate-900">
                              {formatKES(item.unitPrice)}
                            </span>
                            {item.compareAtPrice && (
                              <span className="text-[13px] text-slate-400 line-through">
                                {formatKES(item.compareAtPrice)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 gap-2 sm:gap-3">
                        <button
                          onClick={() => {
                            handleRemoveItem(item.id);
                            alert(`"${item.name}" saved to your wishlist.`);
                          }}
                          disabled={isBusy}
                          className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-rose-50 transition disabled:opacity-50 shrink-0"
                          title="Save for later"
                        >
                          <Heart className="w-4 h-4" />
                        </button>

                        <div className="flex items-center border border-slate-200 rounded overflow-hidden bg-white shrink-0">
                          <button
                            onClick={() =>
                              handleUpdateQuantity(item, item.quantity - 1)
                            }
                            disabled={isBusy || item.quantity <= 1}
                            className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 transition disabled:opacity-50"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center text-[13px] font-semibold text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              handleUpdateQuantity(item, item.quantity + 1)
                            }
                            disabled={
                              isBusy ||
                              (item.stockCount > 0 &&
                                item.quantity >= item.stockCount)
                            }
                            className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 transition disabled:opacity-50"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="text-right min-w-[70px] sm:min-w-[90px] shrink-0">
                          <span className="text-[13px] font-bold text-slate-900">
                            {formatKES(item.unitPrice * item.quantity)}
                          </span>
                        </div>

                        <button
                          onClick={() => handleRemoveItem(item.id)}
                          disabled={isBusy}
                          className="text-slate-400 hover:text-red-600 p-1.5 rounded hover:bg-red-50 transition disabled:opacity-50 shrink-0"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <Link
                href="/pages/products"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-blue-950 hover:underline"
              >
                <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                Continue shopping
              </Link>

              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                {appliedCoupon ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px]">
                    <Tag className="w-3 h-3 text-emerald-600" />
                    <span className="font-medium text-emerald-700">
                      {appliedCoupon}
                    </span>
                    <span className="text-slate-500">
                      −{Math.round(appliedDiscount * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-slate-400 hover:text-red-600 ml-0.5"
                      aria-label="Remove coupon"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPromoOpen(!promoOpen);
                      setNotesOpen(false);
                    }}
                    className="text-[13px] font-medium text-blue-950 hover:underline inline-flex items-center gap-1"
                  >
                    <Tag className="w-3 h-3" />
                    Have a promo code?
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setNotesOpen(!notesOpen);
                    setPromoOpen(false);
                  }}
                  className={`text-[13px] font-medium hover:underline inline-flex items-center gap-1 ${orderNotes.trim() ? 'text-emerald-700' : 'text-blue-950'
                    }`}
                >
                  <StickyNote className="w-3 h-3" />
                  {orderNotes.trim() ? 'Order notes added' : 'Add order notes'}
                </button>
              </div>

              {promoOpen && !appliedCoupon && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2">
                  <form
                    onSubmit={handleApplyCoupon}
                    className="flex items-stretch gap-2"
                  >
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Enter coupon code"
                      disabled={couponValidating}
                      autoFocus
                      className="flex-1 min-w-0 bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={couponValidating || !couponCode.trim()}
                      className="bg-[#202D5B] hover:bg-[#17213F] text-white font-semibold px-4 min-h-[38px] rounded-full text-[13px] transition disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0"
                    >
                      {couponValidating ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span className="hidden sm:inline">Checking…</span>
                        </>
                      ) : (
                        'Apply'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPromoOpen(false);
                        setCouponMessage('');
                      }}
                      className="text-slate-400 hover:text-slate-700 px-1 shrink-0"
                      aria-label="Cancel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                  {couponMessage && (
                    <p
                      className={`text-[13px] font-medium ${appliedDiscount > 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                    >
                      {couponMessage}
                    </p>
                  )}
                </div>
              )}

              {notesOpen && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2">
                  <textarea
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Delivery instructions, gift message, preferred time…"
                    autoFocus
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setNotesOpen(false)}
                      className="text-[13px] font-medium text-blue-950 hover:underline"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-slate-900 font-medium text-[13px]">
                  <Truck className="w-3.5 h-3.5 text-blue-950" />
                  <span>Delivery</span>
                </div>

                <div>
                  <label className="block text-[13px] text-slate-600 mb-1">
                    County
                  </label>
                  <select
                    value={selectedCounty}
                    onChange={(e) => setSelectedCounty(e.target.value)}
                    disabled={zonesLoading || zonesError}
                    className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    <option value="">
                      {zonesLoading ? 'Loading counties…' : 'Select county…'}
                    </option>
                    {zones.map((z) => (
                      <optgroup
                        key={z.id}
                        label={`${z.name}${z.region ? ` · ${z.region}` : ''}`}
                      >
                        {z.counties.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {zonesError && (
                  <p className="text-[13px] text-red-600">
                    Could not load delivery options. Please try again later.
                  </p>
                )}

                {!zonesLoading && !zonesError && selectedZone && selectedZone.rates.length === 0 && (
                  <p className="text-[13px] text-slate-500">
                    No delivery methods available for {selectedCounty}.
                  </p>
                )}

                {selectedZone && selectedZone.rates.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedZone.rates.map((rate) => {
                      const active = rate.id === selectedRateId;
                      const price = Number(rate.price) || 0;
                      const threshold = rate.freeShippingThreshold !== null
                        ? Number(rate.freeShippingThreshold)
                        : null;
                      const freeForOrder =
                        threshold !== null && subtotal >= threshold;

                      return (
                        <button
                          key={rate.id}
                          type="button"
                          onClick={() => setSelectedRateId(rate.id)}
                          className={`p-2 rounded border text-left transition flex items-start gap-2 ${active
                            ? 'border-blue-950 bg-blue-50'
                            : 'border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                          {rateIcon(rate.method, active)}
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[13px] font-medium ${active ? 'text-blue-950' : 'text-slate-800'
                                }`}
                            >
                              {rate.methodName}
                            </p>
                            <p className="text-[13px] text-slate-500 mt-0.5">
                              {rate.eta || '—'}
                            </p>
                            <p className="text-[13px] font-medium text-slate-900 mt-0.5">
                              {price === 0 || freeForOrder
                                ? 'Free'
                                : formatKES(price)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedRate && (
                  <p className="text-[13px] text-slate-500 pt-1">
                    Estimated arrival:{' '}
                    <span className="font-medium text-slate-900">
                      {estimatedDelivery}
                    </span>
                  </p>
                )}

                {selectedRate &&
                  rateThreshold !== null &&
                  rateThreshold > 0 &&
                  subtotal > 0 &&
                  subtotal < rateThreshold && (
                    <p className="text-[13px] text-slate-400">
                      Free delivery on orders over {formatKES(rateThreshold)}
                    </p>
                  )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-2">
              <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2.5">
                <h2 className="text-[15px] font-semibold text-slate-900 pb-2 border-b border-slate-100">
                  Order summary
                </h2>

                <div className="space-y-2 text-[13px] text-slate-600">
                  <div className="flex justify-between">
                    <span>
                      Subtotal ({selectedItems.length} item
                      {selectedItems.length !== 1 ? 's' : ''})
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatKES(subtotal)}
                    </span>
                  </div>
                  {appliedDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Discount ({Math.round(appliedDiscount * 100)}%)</span>
                      <span>- {formatKES(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Delivery</span>
                    <span className="font-medium text-slate-900">
                      {!selectedRate
                        ? '—'
                        : shippingFee === 0
                          ? 'Free'
                          : formatKES(shippingFee)}
                    </span>
                  </div>
                  {cartConfig.taxEnabled && (
                    <div className="flex justify-between">
                      <span>
                        VAT ({taxPercent}%
                        {cartConfig.pricesIncludeTax ? ' included' : ''})
                      </span>
                      <span className="font-medium text-slate-900">
                        {formatKES(taxAmount)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[15px] font-semibold text-slate-900">
                    Total
                  </span>
                  <span className="text-[15px] font-bold text-slate-900">
                    {formatKES(total)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={!canCheckout}
                  className="w-full bg-[#202D5B] hover:bg-[#17213F] text-white font-semibold min-h-[44px] px-5 rounded-full text-[13px] transition flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Proceed to checkout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  <PaymentChip
                    icon={<Smartphone className="w-3.5 h-3.5" />}
                    label="M-Pesa"
                  />
                  <PaymentChip
                    icon={<Banknote className="w-3.5 h-3.5" />}
                    label="Pay on delivery"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void handleWhatsAppOrder();
                  }}
                  disabled={!canCheckout || whatsappBusy}
                  className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold min-h-[44px] px-5 rounded-full text-[13px] transition flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {whatsappBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="w-4 h-4"
                      >
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                      <span>Continue with WhatsApp</span>
                    </>
                  )}
                </button>

                {whatsappMessage && (
                  <div
                    className={`flex items-start justify-between gap-2 rounded border px-2 py-1.5 ${whatsappMessage.kind === 'success'
                      ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                      : whatsappMessage.kind === 'error'
                        ? 'bg-red-50 border-red-100 text-red-700'
                        : 'bg-blue-50 border-blue-100 text-blue-800'
                      }`}
                  >
                    <span className="text-[13px]">
                      {whatsappMessage.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWhatsappMessage(null)}
                      className="shrink-0 opacity-70 hover:opacity-100"
                      aria-label="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-col items-center gap-1.5 pt-1">
                  <div className="flex items-center gap-1.5 text-[13px] text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>256-bit SSL secure checkout</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[13px] text-slate-500">
                    <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                    <span>30-day hassle-free returns</span>
                  </div>
                </div>
              </div>

              <Link
                href="/pages/products"
                className="lg:hidden inline-flex items-center gap-1.5 text-[13px] font-medium text-blue-950 hover:underline"
              >
                <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                Continue shopping
              </Link>
            </div>
          </div>
        ) : (
          <div className="text-center py-16 bg-white border border-slate-200 rounded space-y-2">
            <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <h3 className="text-[15px] font-semibold text-slate-900">
              Your cart is empty
            </h3>
            <p className="text-[13px] text-slate-500 max-w-xs mx-auto">
              Explore our catalog of certified electronics to add items to your cart.
            </p>
            <div>
              <Link
                href="/pages/products"
                className="inline-flex items-center justify-center bg-blue-950 text-white font-medium py-2 px-4 rounded text-[13px] hover:bg-blue-900 transition"
              >
                Browse products
              </Link>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

function PaymentChip({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1 text-[13px] text-slate-600 bg-white border border-slate-200 rounded px-2 py-1">
      {icon}
      {label}
    </span>
  );
}