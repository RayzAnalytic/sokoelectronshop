'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, RefreshCw, Eye, X, ChevronLeft, ChevronRight, Loader2, Filter,
  CheckCircle2, XCircle, Clock, AlertCircle, Receipt, User, Phone,
  Wallet, Banknote, ShieldCheck, Copy,
} from 'lucide-react';
import { adminApi } from '@/lib/admin-api';

type PaymentStatus = 'paid' | 'partial' | 'pending' | 'failed' | 'unpaid';
type PaymentMethod = 'cash' | 'mpesa' | 'mpesa_stk' | 'mpesa_manual';
type PaymentEntryStatus = 'completed' | 'pending' | 'failed';

type PaymentEntry = {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  paidAt: string;
  verified: boolean | null;
  status: PaymentEntryStatus;
};

type PosTransaction = {
  id: string;
  receiptNumber: string;
  orderNumber: string | null;
  createdAt: string;
  customerName: string | null;
  customerPhone: string | null;
  totalAmount: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentMethod: PaymentMethod;
  paymentReference: string | null;
  paymentStatus: PaymentStatus;
  paymentVerified: boolean | null;
  cashierName: string;
  payments: PaymentEntry[];
};

type PosTxStats = {
  totalCount: number;
  paidCount: number;
  partialCount: number;
  pendingCount: number;
  failedCount: number;
  unpaidCount: number;
  totalCollected: number;
  outstandingBalance: number;
};

type Cashier = { id: string; name: string };

type ListResponse = {
  items: PosTransaction[];
  total: number;
  page: number;
  pageSize: number;
  stats: PosTxStats;
  cashiers: Cashier[];
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  paid: 'Paid',
  partial: 'Partially Paid',
  pending: 'Pending',
  failed: 'Failed',
  unpaid: 'Unpaid',
};

const PAYMENT_STATUS_CLASSES: Record<PaymentStatus, string> = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  partial: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  pending: 'bg-amber-50 text-amber-700 border-amber-100',
  failed: 'bg-rose-50 text-rose-700 border-rose-100',
  unpaid: 'bg-slate-50 text-slate-600 border-slate-200',
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  mpesa: 'M-Pesa',
  mpesa_stk: 'M-Pesa STK',
  mpesa_manual: 'M-Pesa Ref',
};

const money = (v: number | null | undefined): string => {
  if (v == null) return '—';
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(v);
};

const num = (v: number | null | undefined): string => {
  if (v == null) return '—';
  return new Intl.NumberFormat('en-KE').format(v);
};

const fmtDateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const toISODate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const daysAgoISO = (n: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
};

const todayISO = (): string => toISODate(new Date());

const StatusPill = ({ status }: { status: PaymentStatus }) => {
  const Icon =
    status === 'paid'
      ? CheckCircle2
      : status === 'partial'
        ? ShieldCheck
        : status === 'pending'
          ? Clock
          : status === 'failed'
            ? XCircle
            : AlertCircle;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border whitespace-nowrap ${PAYMENT_STATUS_CLASSES[status]}`}
    >
      <Icon className="w-3 h-3" />
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
};

const StatCard = ({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ElementType;
  tone?: 'default' | 'primary';
}) => (
  <div
    className={`border rounded p-2 min-w-0 ${tone === 'primary'
        ? 'bg-blue-950 border-blue-900 text-white'
        : 'bg-white border-slate-200'
      }`}
  >
    <div className="flex items-center gap-2">
      <span
        className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${tone === 'primary'
            ? 'bg-blue-900 text-blue-100'
            : 'bg-slate-50 text-slate-600'
          }`}
      >
        <Icon className="w-3.5 h-3.5" />
      </span>
      <p
        className={`text-[12px] truncate ${tone === 'primary' ? 'text-blue-300' : 'text-slate-500'
          }`}
      >
        {label}
      </p>
    </div>
    <p
      className={`text-[15px] font-semibold leading-tight truncate mt-1 ${tone === 'primary' ? 'text-white' : 'text-slate-900'
        }`}
    >
      {value}
    </p>
    {hint && (
      <p
        className={`text-[11px] truncate mt-0.5 ${tone === 'primary' ? 'text-emerald-400' : 'text-slate-400'
          }`}
      >
        {hint}
      </p>
    )}
  </div>
);

function PaymentDetailDrawer({
  txId,
  onClose,
}: {
  txId: string;
  onClose: () => void;
}) {
  const [tx, setTx] = useState<PosTransaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = (await adminApi.pos.transactions.get(
          txId,
        )) as PosTransaction;
        if (!cancel) setTx(res);
      } catch {
        if (!cancel) setError('Could not load transaction details.');
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [txId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copyRef = (ref: string | null) => {
    if (!ref) return;
    navigator.clipboard
      .writeText(ref)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => { });
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        className="bg-white border-l border-slate-200 w-full max-w-xl h-full flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-3 py-2 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-slate-500">
              Payment details
            </p>
            <h2 className="text-[13px] font-semibold font-mono text-blue-950 mt-0.5 truncate">
              {tx?.receiptNumber ?? 'Loading…'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 text-[13px]">
          {error && (
            <div className="bg-rose-50 border border-rose-200 rounded p-2 flex items-center gap-2 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="flex-1">{error}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-2">
              <div className="h-24 bg-slate-100 rounded animate-pulse" />
              <div className="h-40 bg-slate-100 rounded animate-pulse" />
              <div className="h-28 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : tx ? (
            <>
              <div className="bg-white border border-slate-200 rounded p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500">Receipt</p>
                    <p className="font-mono font-semibold text-slate-900">
                      {tx.receiptNumber}
                    </p>
                    {tx.orderNumber && (
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        Order: {tx.orderNumber}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <StatusPill status={tx.paymentStatus} />
                    <p className="text-[11px] text-slate-500 mt-1">
                      {fmtDateTime(tx.createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <p className="text-[11px] text-slate-500">Total</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {money(tx.totalAmount)}
                  </p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded p-2">
                  <p className="text-[11px] text-emerald-700">Paid</p>
                  <p className="font-mono font-semibold text-emerald-800">
                    {money(tx.amountPaid)}
                  </p>
                </div>
                <div
                  className={`border rounded p-2 ${tx.outstandingBalance > 0
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-slate-50 border-slate-200'
                    }`}
                >
                  <p
                    className={`text-[11px] ${tx.outstandingBalance > 0
                        ? 'text-amber-700'
                        : 'text-slate-500'
                      }`}
                  >
                    Outstanding
                  </p>
                  <p
                    className={`font-mono font-semibold ${tx.outstandingBalance > 0
                        ? 'text-amber-800'
                        : 'text-slate-900'
                      }`}
                  >
                    {money(tx.outstandingBalance)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 space-y-1.5">
                <p className="text-[12px] font-semibold text-slate-700">
                  Customer
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <User className="w-3 h-3" /> Name
                  </span>
                  <span className="text-slate-900 truncate max-w-[260px]">
                    {tx.customerName || 'Walk-in Customer'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Phone
                  </span>
                  <span className="font-mono text-slate-900">
                    {tx.customerPhone || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <Receipt className="w-3 h-3" /> Cashier
                  </span>
                  <span className="text-slate-900 truncate max-w-[260px]">
                    {tx.cashierName}
                  </span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 space-y-1.5">
                <p className="text-[12px] font-semibold text-slate-700">
                  Payment
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Method</span>
                  <span className="text-slate-900">
                    {PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Reference</span>
                  <button
                    type="button"
                    onClick={() => copyRef(tx.paymentReference)}
                    className="font-mono text-slate-900 inline-flex items-center gap-1 hover:text-blue-950"
                  >
                    {tx.paymentReference || '—'}
                    {tx.paymentReference && <Copy className="w-3 h-3" />}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Verified</span>
                  <span
                    className={
                      tx.paymentVerified === true
                        ? 'text-emerald-700 font-medium'
                        : tx.paymentVerified === false
                          ? 'text-rose-700 font-medium'
                          : 'text-slate-500'
                    }
                  >
                    {tx.paymentVerified === true
                      ? 'Yes'
                      : tx.paymentVerified === false
                        ? 'No'
                        : '—'}
                  </span>
                </div>
                {copied && (
                  <p className="text-[11px] text-emerald-600">
                    Copied reference
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded p-2 space-y-1.5">
                <p className="text-[12px] font-semibold text-slate-700">
                  Payment history
                </p>
                {tx.payments.length === 0 ? (
                  <p className="text-slate-400 text-[12px]">
                    No payment entries recorded.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {tx.payments.map((p) => (
                      <li
                        key={p.id}
                        className="bg-slate-50 border border-slate-200 rounded p-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-slate-900 font-medium">
                            {money(p.amount)}
                          </span>
                          <span
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${p.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                : p.status === 'pending'
                                  ? 'bg-amber-50 text-amber-700 border-amber-100'
                                  : 'bg-rose-50 text-rose-700 border-rose-100'
                              }`}
                          >
                            {p.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {PAYMENT_METHOD_LABELS[p.method] ?? p.method}
                          {p.reference ? ` · ${p.reference}` : ''}
                          {p.verified === true
                            ? ' · verified'
                            : p.verified === false
                              ? ' · unverified'
                              : ''}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {fmtDateTime(p.paidAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function PosTransactionsPage() {
  const [filters, setFilters] = useState({
    search: '',
    from: daysAgoISO(7),
    to: todayISO(),
    paymentMethod: 'all' as 'all' | PaymentMethod,
    paymentStatus: 'all' as 'all' | PaymentStatus,
    cashierId: 'all',
    page: 1,
    pageSize: 20,
  });
  const [searchInput, setSearchInput] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchInput.trim(), page: 1 }));
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const query: Record<string, unknown> = {
          search: filters.search || undefined,
          from: filters.from,
          to: filters.to,
          paymentMethod:
            filters.paymentMethod === 'all'
              ? undefined
              : filters.paymentMethod,
          paymentStatus:
            filters.paymentStatus === 'all'
              ? undefined
              : filters.paymentStatus,
          cashierId:
            filters.cashierId === 'all' ? undefined : filters.cashierId,
          page: filters.page,
          pageSize: filters.pageSize,
          channel: 'walk_in',
        };
        const res = (await adminApi.pos.transactions.list(
          query,
          signal,
        )) as ListResponse;
        if (signal?.aborted) return;
        setData(res);
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === 'AbortError')
          return;
        setError('Could not load POS transactions.');
        setData(null);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  const stats = data?.stats;
  const items = data?.items ?? [];
  const cashiers = data?.cashiers ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.paymentMethod !== 'all') n += 1;
    if (filters.paymentStatus !== 'all') n += 1;
    if (filters.cashierId !== 'all') n += 1;
    return n;
  }, [filters]);

  const resetFilters = () => {
    setSearchInput('');
    setFilters({
      search: '',
      from: daysAgoISO(7),
      to: todayISO(),
      paymentMethod: 'all',
      paymentStatus: 'all',
      cashierId: 'all',
      page: 1,
      pageSize: 20,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1700px] mx-auto px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[14px] font-semibold text-slate-900">
              POS Transactions
            </h1>
            <p className="text-[12px] text-slate-500 mt-0.5 truncate">
              Walk-in sales payment tracking · paid, partially paid, pending,
              failed &amp; unpaid
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-[12px] font-medium"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1700px] mx-auto px-3 py-2.5 space-y-2">
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-1.5">
            <StatCard
              label="Transactions"
              value={num(stats.totalCount)}
              icon={Receipt}
            />
            <StatCard
              label="Fully Paid"
              value={num(stats.paidCount)}
              icon={CheckCircle2}
            />
            <StatCard
              label="Partially Paid"
              value={num(stats.partialCount)}
              icon={ShieldCheck}
            />
            <StatCard
              label="Pending"
              value={num(stats.pendingCount)}
              icon={Clock}
            />
            <StatCard
              label="Unpaid"
              value={num(stats.unpaidCount)}
              icon={AlertCircle}
            />
            <StatCard
              label="Collected"
              value={money(stats.totalCollected)}
              icon={Wallet}
              tone="primary"
            />
            <StatCard
              label="Outstanding"
              value={money(stats.outstandingBalance)}
              icon={Banknote}
              tone="primary"
            />
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded p-2 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search receipt, order, customer, phone or M-Pesa ref…"
              className="w-full bg-white border border-slate-200 rounded pl-8 pr-2.5 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium"
          >
            <Filter className="w-3.5 h-3.5" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        {showFilters && (
          <div className="bg-white border border-slate-200 rounded p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">
                Payment method
              </label>
              <select
                value={filters.paymentMethod}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    paymentMethod: e.target.value as 'all' | PaymentMethod,
                    page: 1,
                  }))
                }
                className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] text-slate-900"
              >
                <option value="all">All</option>
                <option value="cash">Cash</option>
                <option value="mpesa">M-Pesa</option>
                <option value="mpesa_stk">M-Pesa STK</option>
                <option value="mpesa_manual">M-Pesa Ref</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">
                Payment status
              </label>
              <select
                value={filters.paymentStatus}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    paymentStatus: e.target.value as 'all' | PaymentStatus,
                    page: 1,
                  }))
                }
                className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] text-slate-900"
              >
                <option value="all">All</option>
                <option value="paid">Paid</option>
                <option value="partial">Partially Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">
                Cashier
              </label>
              <select
                value={filters.cashierId}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    cashierId: e.target.value,
                    page: 1,
                  }))
                }
                className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] text-slate-900"
              >
                <option value="all">All cashiers</option>
                {cashiers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">
                From
              </label>
              <input
                type="date"
                value={filters.from}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, from: e.target.value, page: 1 }))
                }
                className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">
                To
              </label>
              <input
                type="date"
                value={filters.to}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, to: e.target.value, page: 1 }))
                }
                className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[13px] text-slate-900"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-5 flex items-center justify-end">
              <button
                type="button"
                onClick={resetFilters}
                className="text-[12px] text-rose-600 hover:underline font-medium"
              >
                Reset filters
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded p-2 flex items-center justify-between gap-2 text-[13px] text-rose-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void load()}
              className="font-medium hover:underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-[13px] font-medium text-slate-700">
              Transactions · {num(total)}
              {loading && (
                <span className="text-slate-400 ml-2">loading…</span>
              )}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px] min-w-[1080px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2 px-2 font-medium">Receipt / Order</th>
                  <th className="py-2 px-2 font-medium">Date &amp; time</th>
                  <th className="py-2 px-2 font-medium">Customer</th>
                  <th className="py-2 px-2 font-medium text-right">Total</th>
                  <th className="py-2 px-2 font-medium text-right">Paid</th>
                  <th className="py-2 px-2 font-medium text-right">
                    Outstanding
                  </th>
                  <th className="py-2 px-2 font-medium">Method</th>
                  <th className="py-2 px-2 font-medium">Payment status</th>
                  <th className="py-2 px-2 font-medium">Cashier</th>
                  <th className="py-2 px-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-10 text-center text-slate-400 text-[13px]"
                    >
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                      Loading transactions…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-10 text-center text-slate-400 text-[13px]"
                    >
                      No transactions match these filters.
                    </td>
                  </tr>
                ) : (
                  items.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-2 px-2 whitespace-nowrap">
                        <p className="font-mono font-medium text-blue-950">
                          {tx.receiptNumber}
                        </p>
                        {tx.orderNumber && (
                          <p className="text-[11px] text-slate-400 font-mono truncate max-w-[160px]">
                            {tx.orderNumber}
                          </p>
                        )}
                      </td>
                      <td className="py-2 px-2 text-slate-600 whitespace-nowrap">
                        {fmtDateTime(tx.createdAt)}
                      </td>
                      <td className="py-2 px-2 min-w-0">
                        <p className="text-slate-900 truncate max-w-[180px]">
                          {tx.customerName || 'Walk-in Customer'}
                        </p>
                        {tx.customerPhone && (
                          <p className="text-[11px] text-slate-400 font-mono truncate max-w-[180px]">
                            {tx.customerPhone}
                          </p>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-900">
                        {money(tx.totalAmount)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-emerald-700">
                        {money(tx.amountPaid)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono ${tx.outstandingBalance > 0
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-400'
                          }`}
                      >
                        {money(tx.outstandingBalance)}
                      </td>
                      <td className="py-2 px-2">
                        <p className="text-slate-700">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod] ??
                            tx.paymentMethod}
                        </p>
                        {tx.paymentReference && (
                          <p className="text-[11px] text-slate-400 font-mono truncate max-w-[120px]">
                            {tx.paymentReference}
                          </p>
                        )}
                      </td>
                      <td className="py-2 px-2">
                        <StatusPill status={tx.paymentStatus} />
                      </td>
                      <td className="py-2 px-2 text-slate-600 truncate max-w-[120px]">
                        {tx.cashierName}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailId(tx.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-2 py-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-slate-500">
              Page {filters.page} of {totalPages} · {num(total)} total
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setFilters((f) => ({
                    ...f,
                    page: Math.max(1, f.page - 1),
                  }))
                }
                disabled={filters.page <= 1}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilters((f) => ({
                    ...f,
                    page: Math.min(totalPages, f.page + 1),
                  }))
                }
                disabled={filters.page >= totalPages}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 disabled:opacity-50"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </main>

      {detailId && (
        <PaymentDetailDrawer
          txId={detailId}
          onClose={() => setDetailId(null)}
        />
      )}
    </div>
  );
}
