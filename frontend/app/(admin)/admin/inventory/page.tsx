'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Package, AlertTriangle, XCircle, Search, ChevronDown,
  Check, X, Loader2, TrendingUp, Boxes, RefreshCw, Banknote,
} from 'lucide-react';

import { adminApi } from '@/lib/admin-api';
import { useSettings } from '@/components/admin/_settings-context';
import { ApiError } from '@/lib/api';
import type {
  AdminInventoryItem,
  AdminStockMovement,
  AdminStockMovementReason,
  AdminStockStatus,
  AdminAdjustType,
  AdminProduct,
} from '@/lib/admin-types';

type StockStatus = AdminStockStatus;
type AdjustmentType = AdminAdjustType;
type SectionTab = 'stock' | 'movements';

const ADJUSTMENT_REASONS: { label: string; value: string }[] = [
  { label: 'Restock', value: 'restock' },
  { label: 'Damaged', value: 'damage' },
  { label: 'Customer return', value: 'return' },
  { label: 'Correction', value: 'correction' },
];

const MOVEMENT_STYLES: Record<AdminStockMovementReason, string> = {
  sale: 'bg-blue-50 text-blue-950 border-blue-100',
  restock: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  adjustment: 'bg-slate-100 text-slate-700 border-slate-200',
  damage: 'bg-red-50 text-red-600 border-red-100',
  return: 'bg-amber-50 text-amber-700 border-amber-100',
  correction: 'bg-slate-100 text-slate-700 border-slate-200',
  transfer_in: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  transfer_out: 'bg-violet-50 text-violet-700 border-violet-100',
};

const MOVEMENT_LABELS: Record<AdminStockMovementReason, string> = {
  sale: 'Sale',
  restock: 'Restock',
  adjustment: 'Adjustment',
  damage: 'Damage',
  return: 'Return',
  correction: 'Correction',
  transfer_in: 'Transfer In',
  transfer_out: 'Transfer Out',
};

export default function InventoryPage() {
  const { settings: runtimeSettings } = useSettings();
  const [items, setItems] = useState<AdminInventoryItem[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [movements, setMovements] = useState<AdminStockMovement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<SectionTab>('stock');

  const [searchQuery, setSearchQuery] = useState('');
  const [cardFilter, setCardFilter] = useState<'All' | 'Low Stock' | 'Out of Stock'>('All');

  const [movementTypeFilter, setMovementTypeFilter] = useState<AdminStockMovementReason | null>(null);
  const [movementSearch, setMovementSearch] = useState('');

  const [adjustItem, setAdjustItem] = useState<AdminInventoryItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [adjType, setAdjType] = useState<AdjustmentType>('Add');
  const [adjQty, setAdjQty] = useState('0');
  const [adjReason, setAdjReason] = useState('restock');
  const [adjNotes, setAdjNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!adjustItem) return;
    setAdjType('Add');
    setAdjQty('0');
    setAdjReason('restock');
    setAdjNotes('');
  }, [adjustItem]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [inv, mov, prods] = await Promise.all([
        adminApi.inventory.list(signal),
        adminApi.inventory.movements(signal),
        adminApi.products.list(signal).catch(() => [] as AdminProduct[]),
      ]);
      setItems(inv);
      setMovements(mov);
      const pm: Record<string, number> = {};
      for (const pr of prods) {
        pm[String(pr.id)] = Number(pr.price) || 0;
      }
      setPriceMap(pm);
    } catch (err) {
      if (signal?.aborted) return;
      setLoadError(
        err instanceof ApiError
          ? err.message || 'Could not load inventory.'
          : 'Could not load inventory.',
      );
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    void loadData(ctrl.signal);
    return () => ctrl.abort();
  }, [loadData]);

  const totalSkus = items.length;
  const lowStockCount = items.filter((i) => i.status === 'Low Stock').length;
  const outOfStockCount = items.filter((i) => i.status === 'Out of Stock').length;
  const totalUnits = items.reduce((sum, i) => sum + (i.currentStock || 0), 0);
  const totalStockValue = items.reduce(
    (sum, i) => sum + (i.currentStock || 0) * (priceMap[String(i.id)] ?? 0),
    0,
  );

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (cardFilter === 'Low Stock' && item.status !== 'Low Stock') return false;
      if (cardFilter === 'Out of Stock' && item.status !== 'Out of Stock') return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, searchQuery, cardFilter]);

  const filteredMovements = useMemo(() => {
    const q = movementSearch.trim().toLowerCase();
    return movements.filter((m) => {
      if (movementTypeFilter && m.type !== movementTypeFilter) return false;
      if (
        q &&
        !m.productName.toLowerCase().includes(q) &&
        !m.sku.toLowerCase().includes(q) &&
        !m.reference.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [movements, movementTypeFilter, movementSearch]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem || isSaving) return;

    const qty = parseInt(adjQty, 10);
    if (!Number.isFinite(qty) || qty < 0) {
      setToastMessage('Enter a valid non-negative quantity.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await adminApi.inventory.adjust({
        productId: adjustItem.id,
        type: adjType,
        quantity: qty,
        reason: adjReason,
        notes: adjNotes.trim() || undefined,
      });

      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));

      try {
        const fresh = await adminApi.inventory.movements();
        setMovements(fresh);
      } catch {
      }

      setAdjustItem(null);
      setToastMessage(`Stock updated for ${updated.name}`);
    } catch (err) {
      setToastMessage(
        err instanceof ApiError
          ? err.message || 'Could not adjust stock.'
          : 'Could not adjust stock.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12 relative">
      {toastMessage && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto z-[110] bg-slate-900 text-white px-2 py-2 rounded  flex items-center gap-2 text-[13px] max-w-full sm:max-w-md">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-2 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold text-slate-900">
              Inventory
            </h1>
            <p className="text-[13px] text-slate-500 mt-0.5 truncate">
              Track stock levels and adjust when needed
              {runtimeSettings && (
                <> · Threshold: {runtimeSettings.low_stock_threshold} · {runtimeSettings.track_inventory ? 'Tracking on' : 'Tracking off'}</>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <Link
            href="/admin/settings?tab=store"
            className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px] transition shrink-0"
          >
            Inventory settings
          </Link>
          <button
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px] transition disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
          </div>
        </div>

        <div className="max-w-[1700px] mx-auto px-0.5 flex gap-0.5 overflow-x-auto">
          {[
            { id: 'stock' as const, label: 'Stock Levels', icon: Boxes },
            { id: 'movements' as const, label: 'Movements', icon: TrendingUp },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium border-b-2 transition whitespace-nowrap ${isActive
                    ? 'border-blue-950 text-blue-950 bg-blue-50/30'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                  }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${isActive ? 'text-blue-950' : 'text-slate-400'
                    }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-0.5 py-2.5 space-y-2">
        {isLoading && items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded p-10 text-center">
            <Loader2 className="w-4 h-4 mx-auto text-slate-300 animate-spin" />
            <p className="text-[13px] text-slate-500 mt-2">
              Loading inventory…
            </p>
          </div>
        ) : loadError ? (
          <div className="bg-red-50 border border-red-100 text-red-700 rounded px-3 py-2.5 flex items-start gap-2 text-[13px]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">Could not load inventory</p>
              <p className="text-red-600 mt-0.5">{loadError}</p>
              <button
                onClick={() => void loadData()}
                className="mt-1.5 text-red-700 hover:underline font-medium"
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeSection === 'stock' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {[
                    { key: 'All' as const, label: 'Total products', value: totalSkus, Icon: Package, tint: 'bg-blue-50 text-blue-950', ring: 'ring-blue-950' },
                    { key: 'Low Stock' as const, label: 'Low stock', value: lowStockCount, Icon: AlertTriangle, tint: 'bg-amber-50 text-amber-700', ring: 'ring-amber-500' },
                    { key: 'Out of Stock' as const, label: 'Out of stock', value: outOfStockCount, Icon: XCircle, tint: 'bg-red-50 text-red-600', ring: 'ring-red-500' },
                  ].map(({ key, label, value, Icon, tint, ring }) => {
                    const active = cardFilter === key;
                    return (
                      <button
                        key={key}
                        onClick={() => setCardFilter(key)}
                        className={`text-left bg-white border rounded p-2 flex items-center gap-2 transition ${active
                            ? `border-blue-300 ring-1 ${ring}`
                            : 'border-slate-200 hover:border-slate-300'
                          }`}
                      >
                        <span
                          className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${tint}`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-slate-500 truncate">
                            {label}
                          </p>
                          <p className="text-[15px] font-semibold text-slate-900 tabular-nums">
                            {value.toLocaleString()}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2">
                    <span className="w-8 h-8 rounded bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <Boxes className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-500 truncate">Total units</p>
                      <p className="text-[15px] font-semibold text-slate-900 tabular-nums">
                        {totalUnits.toLocaleString('en-KE')}
                      </p>
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2">
                    <span className="w-8 h-8 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <Banknote className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-500 truncate">Stock value</p>
                      <p className="text-[15px] font-semibold text-slate-900 tabular-nums truncate">
                        KES {Math.round(totalStockValue).toLocaleString('en-KE')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search products or SKU…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded pl-8 pr-2.5 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                    />
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[680px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-2 px-2 font-medium">Product / SKU</th>
                          <th className="py-2 px-2 font-medium text-center">Current</th>
                          <th className="py-2 px-2 font-medium text-center">Available</th>
                          <th className="py-2 px-2 font-medium text-right">Value</th>
                          <th className="py-2 px-2 font-medium">Status</th>
                          <th className="py-2 px-2 w-24"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredInventory.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-10 text-center text-slate-400 text-[13px]"
                            >
                              {items.length === 0
                                ? 'No products in your store yet.'
                                : 'No products match your search.'}
                            </td>
                          </tr>
                        ) : (
                          filteredInventory.map((item) => {
                            const badge =
                              item.status === 'In Stock'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                : item.status === 'Low Stock'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-red-50 text-red-600 border-red-200';
                            return (
                              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2 px-2">
                                  <div className="flex items-center gap-2">
                                    {item.image ? (
                                      <img
                                        src={item.image}
                                        alt={item.name}
                                        className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0"
                                      />
                                    ) : (
                                      <span className="w-8 h-8 rounded bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                                        <Package className="w-3.5 h-3.5" />
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <p className="font-medium text-slate-900 truncate max-w-[280px]">
                                        {item.name}
                                      </p>
                                      <p className="font-mono text-[12px] text-slate-400">
                                        {item.sku || item.id}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2 px-2 text-center font-medium text-slate-900">
                                  {item.currentStock}
                                </td>
                                <td className="py-2 px-2 text-center font-medium text-blue-950">
                                  {item.available}
                                </td>
                                <td className="py-2 px-2 text-right font-mono text-slate-900 tabular-nums">
                                  {priceMap[String(item.id)] !== undefined
                                    ? `KES ${Math.round(item.currentStock * priceMap[String(item.id)]).toLocaleString('en-KE')}`
                                    : '—'}
                                </td>
                                <td className="py-2 px-2">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[13px] font-medium border ${badge}`}
                                  >
                                    {item.status}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    onClick={() => setAdjustItem(item)}
                                    className="bg-white border border-slate-200 hover:bg-blue-950 hover:border-blue-950 hover:text-white text-slate-700 font-medium px-2.5 py-1.5 rounded text-[13px] transition"
                                  >
                                    Adjust
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {activeSection === 'movements' && (
              <>
                <div className="bg-white border border-slate-200 rounded p-0.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search by product, SKU, or reference…"
                      value={movementSearch}
                      onChange={(e) => setMovementSearch(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded pl-8 pr-2.5 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 px-0.5 pb-0.5 lg:pb-0 lg:px-0">
                    <FilterDropdown
                      label="Type"
                      value={movementTypeFilter}
                      options={Object.keys(MOVEMENT_LABELS)}
                      labels={MOVEMENT_LABELS}
                      onChange={(v) =>
                        setMovementTypeFilter(v as AdminStockMovementReason | null)
                      }
                    />
                    {movementTypeFilter && (
                      <button
                        onClick={() => setMovementTypeFilter(null)}
                        className="text-[13px] text-red-600 hover:underline font-medium px-1.5 py-1.5"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[680px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-2 px-2 font-medium">Date</th>
                          <th className="py-2 px-2 font-medium">Product / SKU</th>
                          <th className="py-2 px-2 font-medium">Type</th>
                          <th className="py-2 px-2 font-medium text-center">Qty</th>
                          <th className="py-2 px-2 font-medium">Reference</th>
                          <th className="py-2 px-2 font-medium">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredMovements.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-10 text-center text-slate-400 text-[13px]"
                            >
                              {movements.length === 0
                                ? 'No stock changes recorded yet.'
                                : 'No movements match your search.'}
                            </td>
                          </tr>
                        ) : (
                          filteredMovements.map((m) => (
                            <tr
                              key={m.id}
                              className="hover:bg-slate-50 transition-colors"
                            >
                              <td className="py-2 px-2 text-slate-500 font-mono text-[12px] whitespace-nowrap">
                                {formatMovementDate(m.date)}
                              </td>
                              <td className="py-2 px-2">
                                <p className="font-medium text-slate-900 truncate max-w-[240px]">
                                  {m.productName}
                                </p>
                                <p className="font-mono text-[12px] text-slate-400">
                                  {m.sku}
                                </p>
                              </td>
                              <td className="py-2 px-2">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[13px] font-medium border ${MOVEMENT_STYLES[m.type]}`}
                                >
                                  {MOVEMENT_LABELS[m.type]}
                                </span>
                              </td>
                              <td className="py-2 px-2 text-center">
                                <span
                                  className={`font-mono font-semibold ${m.quantity >= 0
                                      ? 'text-emerald-600'
                                      : 'text-red-600'
                                    }`}
                                >
                                  {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                                </span>
                              </td>
                              <td className="py-2 px-2 font-mono text-slate-700">
                                {m.reference || '—'}
                              </td>
                              <td className="py-2 px-2 text-slate-500 truncate max-w-[240px]">
                                {m.notes || '—'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>

      {adjustItem && (
        <Modal
          onClose={() => !isSaving && setAdjustItem(null)}
          title="Adjust stock"
          subtitle={adjustItem.name}
        >
          <form onSubmit={handleAdjustSubmit} className="space-y-2 text-[13px]">
            <div className="bg-slate-50 border border-slate-200 rounded p-2.5 flex items-center justify-between">
              <span className="text-slate-600">Current stock</span>
              <span className="font-medium text-slate-900 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                {adjustItem.currentStock} units
              </span>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                Adjustment type
              </label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded">
                {(['Add', 'Remove', 'Set'] as AdjustmentType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAdjType(t)}
                    className={`py-2 rounded text-[13px] font-medium transition ${adjType === t
                        ? t === 'Add'
                          ? 'bg-emerald-600 text-white'
                          : t === 'Remove'
                            ? 'bg-red-600 text-white'
                            : 'bg-blue-950 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {t === 'Add' ? 'Add (+)' : t === 'Remove' ? 'Remove (−)' : 'Set (=)'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] font-medium focus:outline-none focus:ring-1 focus:ring-blue-950"
              />
              <p className="text-[13px] text-slate-400 mt-1">
                {adjType === 'Add'
                  ? `New stock: ${adjustItem.currentStock} + ${parseInt(adjQty, 10) || 0}`
                  : adjType === 'Remove'
                    ? `New stock: ${Math.max(0, adjustItem.currentStock - (parseInt(adjQty, 10) || 0))}`
                    : `New stock: ${parseInt(adjQty, 10) || 0}`}
              </p>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                Reason
              </label>
              <select
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
              >
                {ADJUSTMENT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                placeholder="Add context…"
                value={adjNotes}
                onChange={(e) => setAdjNotes(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded px-2 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAdjustItem(null)}
                disabled={isSaving}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-2 py-2 rounded text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="bg-blue-950 hover:bg-blue-900 text-white font-medium px-2 py-2 rounded text-[13px] disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                {isSaving ? 'Updating…' : 'Confirm'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function formatMovementDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-KE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function FilterDropdown({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: string | null;
  options: string[];
  labels?: Record<string, string>;
  onChange: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', onDoc);
      document.addEventListener('keydown', onKey);
    }
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isActive = value !== null;
  const display = (v: string) => labels?.[v] ?? v;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1 border rounded px-2.5 py-2 text-[13px] font-medium transition whitespace-nowrap ${isActive
            ? 'bg-blue-50 border-blue-950 text-blue-950'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
      >
        {value ? display(value) : label}
        <ChevronDown
          className={`w-3 h-3 transition ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute top-full mt-1 left-0 w-52 rounded border border-slate-200 bg-white shadow-lg z-50 p-1 max-h-72 overflow-y-auto">
          <button
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            className={`w-full text-left px-2 py-1.5 rounded text-[13px] ${!isActive
                ? 'bg-blue-50 text-blue-950 font-medium'
                : 'text-slate-700 hover:bg-slate-50'
              }`}
          >
            All {label.toLowerCase()}
          </button>
          <div className="border-t border-slate-100 my-1" />
          {options.map((opt) => {
            const selected = value === opt;
            return (
              <button
                key={opt}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-2 py-1.5 rounded text-[13px] flex items-center justify-between ${selected
                    ? 'bg-blue-50 text-blue-950 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                  }`}
              >
                <span className="truncate">{display(opt)}</span>
                {selected && <Check className="w-3 h-3" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded max-w-md w-full max-h-[90vh] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-2 py-2.5 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[13px] text-slate-500 truncate">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">{children}</div>
      </div>
    </div>
  );
}