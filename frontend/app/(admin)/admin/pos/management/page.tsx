'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
    FiActivity,
    FiAlertCircle,
    FiBarChart2,
    FiCheckCircle,
    FiChevronDown,
    FiClock,
    FiCreditCard,
    FiDollarSign,
    FiDownload,
    FiEdit3,
    FiFileText,
    FiFilter,
    FiGrid,
    FiInfo,
    FiKey,
    FiList,
    FiLoader,
    FiLock,
    FiMonitor,
    FiPercent,
    FiPlus,
    FiPrinter,
    FiRefreshCw,
    FiRepeat,
    FiRotateCcw,
    FiSave,
    FiSettings,
    FiShield,
    FiShoppingCart,
    FiTag,
    FiTool,
    FiTrash2,
    FiTrendingUp,
    FiUserCheck,
    FiUserPlus,
    FiUsers,
    FiX,
    FiXCircle,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Cell,
} from 'recharts';

type CashierRole = 'pos_admin' | 'pos_manager' | 'cashier';

type PosCashier = {
    id: string;
    name: string;
    email: string;
    role: CashierRole;
    active: boolean;
    permissions: {
        discounts: boolean;
        refunds: boolean;
        returns: boolean;
        cashDrawer: boolean;
        voidTransactions: boolean;
    };
    discountLimit: number | null;
    lastActive: string | null;
    todayRevenue: number;
    todayTransactions: number;
};

type Shift = {
    id: string;
    cashierId: string;
    cashierName: string;
    openedAt: string;
    closedAt: string | null;
    openingBalance: number;
    closingBalance: number | null;
    expectedCash: number | null;
    difference: number | null;
    status: 'open' | 'closed';
    notes: string | null;
    closedByName: string | null;
};

type CashMovement = {
    id: string;
    type: 'sale' | 'refund' | 'deposit' | 'withdrawal' | 'adjustment' | 'opening';
    amount: number;
    at: string;
    cashierName: string;
    reason: string | null;
    authorizedBy: string | null;
};

type DeviceSettings = {
    printerName: string | null;
    paperSize: '58mm' | '80mm' | 'a4';
    labelWidth: number;
    labelHeight: number;
    printReceipts: boolean;
    printQrOnReceipt: boolean;
    autoPrint: boolean;
    scanners: Array<{ id: string; name: string; connected: boolean }>;
};

type PaymentSettings = {
    cashEnabled: boolean;
    stkEnabled: boolean;
    tillEnabled: boolean;
    paybillEnabled: boolean;
    tillNumber: string | null;
    paybillNumber: string | null;
    paybillAccount: string | null;
    verificationMode: 'auto' | 'manual';
    callbackUrlMasked: string | null;
    pendingCount: number;
    failedCount: number;
};

type ReceiptSettings = {
    header: string;
    footer: string;
    showQr: boolean;
    showCustomer: boolean;
    showCashier: boolean;
    whatsappShare: boolean;
    shopName: string;
    shopPhone: string;
    shopAddress: string;
    shopEmail: string;
};

type Preferences = {
    currency: string;
    defaultPaymentMethod: 'cash' | 'mpesa';
    discountLimit: number;
    stockValidation: boolean;
    lowStockWarnings: boolean;
    requireShift: boolean;
    receiptPrefix: string;
    pendingTimeout: number;
};

type AuditEntry = {
    id: string;
    at: string;
    actor: string;
    action: string;
    target: string | null;
    note: string | null;
};

type ManagementOverview = {
    activeCashiers: number;
    openShifts: number;
    drawerExpected: number;
    drawerStatus: 'open' | 'closed';
    cashToday: number;
    mpesaToday: number;
    pendingPayments: number;
    devicesOnline: number;
    devicesTotal: number;
    printerStatus: 'ok' | 'unknown' | 'error';
};

type ManagementResponse = {
    overview: ManagementOverview;
    cashiers: PosCashier[];
    shifts: Shift[];
    activeShift: Shift | null;
    movements: CashMovement[];
    device: DeviceSettings;
    payment: PaymentSettings;
    receipt: ReceiptSettings;
    preferences: Preferences;
    audit: AuditEntry[];
    options?: {
        availableUsers?: Array<{ id: string; name: string; email: string }>;
    };
};

type PosMgmtApi = {
    get?: (s?: AbortSignal) => Promise<ManagementResponse>;
    createCashier?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; cashier?: PosCashier }>;
    updateCashier?: (id: string, payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
    openShift?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; shift?: Shift }>;
    closeShift?: (id: string, payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
    recordMovement?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
    updateDevice?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
    testPrint?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; message?: string }>;
    updatePayment?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
    updateReceipt?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
    updatePreferences?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
};

const adminApiRef = require('@/lib/admin-api').adminApi;

function getMgmtApi(): PosMgmtApi | null {
    const api = (adminApiRef as unknown as { pos?: { management?: PosMgmtApi } })?.pos?.management;
    return api ?? null;
}

function money(v: number | null | undefined): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 0,
    }).format(v);
}

function num(v: number | null | undefined): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-KE').format(v);
}

function fmtDateTime(iso: string | null | undefined): string {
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
}

function fmtRelative(iso: string | null | undefined): string {
    if (!iso) return '—';
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return '—';
    const diff = Math.max(0, Date.now() - t);
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return `${d}d ago`;
}

function nowLocalIso(): string {
    const d = new Date();
    d.setSeconds(0, 0);
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tz).toISOString().slice(0, 16);
}

const ROLE_LABELS: Record<CashierRole, string> = {
    pos_admin: 'POS Administrator',
    pos_manager: 'POS Manager',
    cashier: 'Cashier',
};

const ROLE_STYLES: Record<CashierRole, string> = {
    pos_admin: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    pos_manager: 'bg-blue-50 text-blue-700 border-blue-100',
    cashier: 'bg-slate-50 text-slate-700 border-slate-200',
};

type TabKey = 'cashiers' | 'shifts' | 'drawer' | 'devices' | 'payments' | 'receipts' | 'preferences' | 'audit';

const TABS: Array<{ key: TabKey; label: string; icon: IconType }> = [
    { key: 'cashiers', label: 'Cashiers', icon: FiUsers },
    { key: 'shifts', label: 'Shifts', icon: FiClock },
    { key: 'drawer', label: 'Cash Drawer', icon: FiDollarSign },
    { key: 'devices', label: 'Devices', icon: FiPrinter },
    { key: 'payments', label: 'Payments', icon: FiCreditCard },
    { key: 'receipts', label: 'Receipts', icon: FiFileText },
    { key: 'preferences', label: 'Preferences', icon: FiSettings },
    { key: 'audit', label: 'Audit', icon: FiShield },
];

function KpiCard({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon: IconType }) {
    return (
        <div className="bg-white border border-slate-200 rounded p-2 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
                <span className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                </span>
            </div>
            <p className="text-[12px] text-slate-500 truncate">{label}</p>
            <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">{value}</p>
            {hint && <p className="text-[11px] text-slate-400 truncate">{hint}</p>}
        </div>
    );
}

function Banner({ kind, message }: { kind: 'error' | 'success' | 'info'; message: string }) {
    const palette =
        kind === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-700'
            : kind === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-700';
    const Icon = kind === 'error' ? FiAlertCircle : kind === 'success' ? FiCheckCircle : FiInfo;
    return (
        <div className={`${palette} border rounded p-2 text-[13px] flex items-center gap-2`}>
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1 min-w-0">{message}</span>
        </div>
    );
}

function SectionCard({
    title,
    subtitle,
    icon: Icon,
    action,
    children,
    className = '',
}: {
    title: string;
    subtitle?: string;
    icon?: IconType;
    action?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={`bg-white border border-slate-200 rounded p-2 space-y-2 min-w-0 ${className}`}>
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    {Icon && (
                        <span className="w-6 h-6 rounded bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                        </span>
                    )}
                    <div className="min-w-0">
                        <h3 className="text-[13px] font-semibold text-slate-800 truncate">{title}</h3>
                        {subtitle && <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>}
                    </div>
                </div>
                {action}
            </div>
            {children}
        </div>
    );
}

function EmptyState({ icon: Icon, title, hint }: { icon: IconType; title: string; hint?: string }) {
    return (
        <div className="flex flex-col items-center justify-center text-center py-6 text-[13px] text-slate-500">
            <Icon className="w-5 h-5 text-slate-300 mb-1" />
            <p className="font-medium text-slate-600">{title}</p>
            {hint && <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>}
        </div>
    );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
    return <label className="block text-[12px] font-medium text-slate-600 mb-1">{children}</label>;
}

function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            {...props}
            className={`w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 ${props.className || ''
                }`}
        />
    );
}

function SelectInput(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select
            {...props}
            className={`w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 ${props.className || ''
                }`}
        />
    );
}

function ToggleSwitch({
    checked,
    onChange,
    label,
    hint,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    hint?: string;
}) {
    return (
        <label className="flex items-start justify-between gap-3 py-1.5 cursor-pointer">
            <div className="min-w-0">
                <p className="text-[13px] text-slate-800">{label}</p>
                {hint && <p className="text-[11px] text-slate-500 truncate">{hint}</p>}
            </div>
            <span
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-blue-950' : 'bg-slate-300'
                    }`}
            >
                <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={(e) => onChange(e.target.checked)}
                />
                <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'
                        }`}
                />
            </span>
        </label>
    );
}

function PosManagementContent() {
    const api = useMemo(() => getMgmtApi(), []);
    const [data, setData] = useState<ManagementResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const [tab, setTab] = useState<TabKey>('cashiers');

    const [cashierOpen, setCashierOpen] = useState(false);
    const [cashierForm, setCashierForm] = useState<{
        userId: string;
        role: CashierRole;
        discountLimit: string;
        permissions: PosCashier['permissions'];
    }>({
        userId: '',
        role: 'cashier',
        discountLimit: '',
        permissions: { discounts: false, refunds: false, returns: false, cashDrawer: false, voidTransactions: false },
    });
    const [cashierBusy, setCashierBusy] = useState(false);
    const [cashierError, setCashierError] = useState<string | null>(null);

    const [openShiftOpen, setOpenShiftOpen] = useState(false);
    const [openShiftCashier, setOpenShiftCashier] = useState('');
    const [openShiftBalance, setOpenShiftBalance] = useState('');
    const [openShiftBusy, setOpenShiftBusy] = useState(false);
    const [openShiftError, setOpenShiftError] = useState<string | null>(null);

    const [closeShiftTarget, setCloseShiftTarget] = useState<Shift | null>(null);
    const [closeShiftBalance, setCloseShiftBalance] = useState('');
    const [closeShiftNotes, setCloseShiftNotes] = useState('');
    const [closeShiftBusy, setCloseShiftBusy] = useState(false);
    const [closeShiftError, setCloseShiftError] = useState<string | null>(null);

    const [movementOpen, setMovementOpen] = useState(false);
    const [movementType, setMovementType] = useState<'deposit' | 'withdrawal' | 'adjustment'>('deposit');
    const [movementAmount, setMovementAmount] = useState('');
    const [movementReason, setMovementReason] = useState('');
    const [movementBusy, setMovementBusy] = useState(false);
    const [movementError, setMovementError] = useState<string | null>(null);

    const [deviceDraft, setDeviceDraft] = useState<DeviceSettings | null>(null);
    const [deviceBusy, setDeviceBusy] = useState(false);
    const [deviceTesting, setDeviceTesting] = useState(false);

    const [paymentDraft, setPaymentDraft] = useState<PaymentSettings | null>(null);
    const [paymentBusy, setPaymentBusy] = useState(false);

    const [receiptDraft, setReceiptDraft] = useState<ReceiptSettings | null>(null);
    const [receiptBusy, setReceiptBusy] = useState(false);

    const [prefsDraft, setPrefsDraft] = useState<Preferences | null>(null);
    const [prefsBusy, setPrefsBusy] = useState(false);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        window.setTimeout(() => setToast(null), 2800);
    }, []);

    const load = useCallback(
        async (signal?: AbortSignal) => {
            if (!api?.get) {
                setLoading(false);
                setError('POS management API not configured.');
                return;
            }
            setLoading(true);
            setError(null);
            try {
                const res = await api.get(signal);
                setData(res);
                setDeviceDraft(res.device);
                setPaymentDraft(res.payment);
                setReceiptDraft(res.receipt);
                setPrefsDraft(res.preferences);
            } catch (err) {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setError('Could not load POS management settings.');
                setData(null);
            } finally {
                setLoading(false);
            }
        },
        [api],
    );

    useEffect(() => {
        const c = new AbortController();
        void load(c.signal);
        return () => c.abort();
    }, [load]);

    const overview = data?.overview;
    const cashiers = data?.cashiers ?? [];
    const shifts = data?.shifts ?? [];
    const activeShift = data?.activeShift ?? null;
    const movements = data?.movements ?? [];
    const audit = data?.audit ?? [];
    const availableUsers = data?.options?.availableUsers ?? [];

    const drawerChartData = useMemo(() => {
        if (!movements.length) return [];
        const byType = movements.reduce<Record<string, number>>((acc, m) => {
            acc[m.type] = (acc[m.type] || 0) + Math.abs(m.amount);
            return acc;
        }, {});
        const palette: Record<string, string> = {
            sale: '#172554',
            refund: '#ef4444',
            deposit: '#10b981',
            withdrawal: '#f59e0b',
            adjustment: '#6366f1',
            opening: '#94a3b8',
        };
        return Object.entries(byType).map(([type, total]) => ({
            label: type.charAt(0).toUpperCase() + type.slice(1),
            value: total,
            color: palette[type] || '#94a3b8',
        }));
    }, [movements]);

    const handleCreateCashier = useCallback(async () => {
        if (!api?.createCashier) {
            setCashierError('Cashier API not configured.');
            return;
        }
        if (!cashierForm.userId) {
            setCashierError('Select a user account.');
            return;
        }
        setCashierBusy(true);
        setCashierError(null);
        try {
            const res = await api.createCashier({
                userId: cashierForm.userId,
                role: cashierForm.role,
                discountLimit: cashierForm.discountLimit ? Number(cashierForm.discountLimit) : null,
                permissions: cashierForm.permissions,
            });
            if (!res?.ok) {
                setCashierError(res?.error || 'Could not add cashier.');
                return;
            }
            showToast('Cashier added.');
            setCashierOpen(false);
            await load();
        } catch {
            setCashierError('Could not add cashier.');
        } finally {
            setCashierBusy(false);
        }
    }, [api, cashierForm, load, showToast]);

    const handleToggleCashier = useCallback(
        async (c: PosCashier) => {
            if (!api?.updateCashier) return;
            try {
                const res = await api.updateCashier(c.id, { active: !c.active });
                if (!res?.ok) {
                    showToast(res?.error || 'Could not update cashier.');
                    return;
                }
                showToast(c.active ? 'Cashier deactivated.' : 'Cashier activated.');
                await load();
            } catch {
                showToast('Could not update cashier.');
            }
        },
        [api, load, showToast],
    );

    const handleTogglePermission = useCallback(
        async (c: PosCashier, key: keyof PosCashier['permissions']) => {
            if (!api?.updateCashier) return;
            try {
                const next = { ...c.permissions, [key]: !c.permissions[key] };
                const res = await api.updateCashier(c.id, { permissions: next });
                if (!res?.ok) {
                    showToast(res?.error || 'Could not update permissions.');
                    return;
                }
                await load();
            } catch {
                showToast('Could not update permissions.');
            }
        },
        [api, load, showToast],
    );

    const handleOpenShift = useCallback(async () => {
        if (!api?.openShift) {
            setOpenShiftError('Shift API not configured.');
            return;
        }
        if (!openShiftCashier) {
            setOpenShiftError('Select a cashier.');
            return;
        }
        const bal = Number(openShiftBalance);
        if (!Number.isFinite(bal) || bal < 0) {
            setOpenShiftError('Enter a valid opening cash balance.');
            return;
        }
        setOpenShiftBusy(true);
        setOpenShiftError(null);
        try {
            const res = await api.openShift({ cashierId: openShiftCashier, openingBalance: bal });
            if (!res?.ok) {
                setOpenShiftError(res?.error || 'Could not open shift.');
                return;
            }
            showToast('Shift opened.');
            setOpenShiftOpen(false);
            setOpenShiftCashier('');
            setOpenShiftBalance('');
            await load();
        } catch {
            setOpenShiftError('Could not open shift.');
        } finally {
            setOpenShiftBusy(false);
        }
    }, [api, load, openShiftBalance, openShiftCashier, showToast]);

    const handleCloseShift = useCallback(async () => {
        if (!api?.closeShift || !closeShiftTarget) return;
        const bal = Number(closeShiftBalance);
        if (!Number.isFinite(bal) || bal < 0) {
            setCloseShiftError('Enter a valid closing cash balance.');
            return;
        }
        setCloseShiftBusy(true);
        setCloseShiftError(null);
        try {
            const res = await api.closeShift(closeShiftTarget.id, {
                closingBalance: bal,
                notes: closeShiftNotes.trim() || null,
            });
            if (!res?.ok) {
                setCloseShiftError(res?.error || 'Could not close shift.');
                return;
            }
            showToast('Shift closed.');
            setCloseShiftTarget(null);
            setCloseShiftBalance('');
            setCloseShiftNotes('');
            await load();
        } catch {
            setCloseShiftError('Could not close shift.');
        } finally {
            setCloseShiftBusy(false);
        }
    }, [api, closeShiftBalance, closeShiftNotes, closeShiftTarget, load, showToast]);

    const handleRecordMovement = useCallback(async () => {
        if (!api?.recordMovement) {
            setMovementError('Cash movement API not configured.');
            return;
        }
        const amt = Number(movementAmount);
        if (!Number.isFinite(amt) || amt <= 0) {
            setMovementError('Enter a valid amount.');
            return;
        }
        if (!movementReason.trim()) {
            setMovementError('Enter a reason.');
            return;
        }
        setMovementBusy(true);
        setMovementError(null);
        try {
            const res = await api.recordMovement({
                type: movementType,
                amount: amt,
                reason: movementReason.trim(),
            });
            if (!res?.ok) {
                setMovementError(res?.error || 'Could not record cash movement.');
                return;
            }
            showToast('Cash movement recorded.');
            setMovementOpen(false);
            setMovementAmount('');
            setMovementReason('');
            await load();
        } catch {
            setMovementError('Could not record cash movement.');
        } finally {
            setMovementBusy(false);
        }
    }, [api, load, movementAmount, movementReason, movementType, showToast]);

    const handleSaveDevice = useCallback(async () => {
        if (!api?.updateDevice || !deviceDraft) return;
        setDeviceBusy(true);
        try {
            const res = await api.updateDevice(deviceDraft);
            if (!res?.ok) {
                showToast(res?.error || 'Could not save device settings.');
                return;
            }
            showToast('Device settings saved.');
            await load();
        } catch {
            showToast('Could not save device settings.');
        } finally {
            setDeviceBusy(false);
        }
    }, [api, deviceDraft, load, showToast]);

    const handleTestPrint = useCallback(async () => {
        if (!api?.testPrint || !deviceDraft) {
            showToast('Test print API not configured.');
            return;
        }
        setDeviceTesting(true);
        try {
            const res = await api.testPrint({ printerName: deviceDraft.printerName, paperSize: deviceDraft.paperSize });
            if (!res?.ok) {
                showToast(res?.error || 'Test print failed.');
                return;
            }
            showToast(res?.message || 'Test receipt sent.');
        } catch {
            showToast('Test print failed.');
        } finally {
            setDeviceTesting(false);
        }
    }, [api, deviceDraft, showToast]);

    const handleSavePayment = useCallback(async () => {
        if (!api?.updatePayment || !paymentDraft) return;
        setPaymentBusy(true);
        try {
            const res = await api.updatePayment(paymentDraft);
            if (!res?.ok) {
                showToast(res?.error || 'Could not save payment settings.');
                return;
            }
            showToast('Payment settings saved.');
            await load();
        } catch {
            showToast('Could not save payment settings.');
        } finally {
            setPaymentBusy(false);
        }
    }, [api, load, paymentDraft, showToast]);

    const handleSaveReceipt = useCallback(async () => {
        if (!api?.updateReceipt || !receiptDraft) return;
        setReceiptBusy(true);
        try {
            const res = await api.updateReceipt(receiptDraft);
            if (!res?.ok) {
                showToast(res?.error || 'Could not save receipt settings.');
                return;
            }
            showToast('Receipt settings saved.');
            await load();
        } catch {
            showToast('Could not save receipt settings.');
        } finally {
            setReceiptBusy(false);
        }
    }, [api, load, receiptDraft, showToast]);

    const handleSavePrefs = useCallback(async () => {
        if (!api?.updatePreferences || !prefsDraft) return;
        setPrefsBusy(true);
        try {
            const res = await api.updatePreferences(prefsDraft);
            if (!res?.ok) {
                showToast(res?.error || 'Could not save preferences.');
                return;
            }
            showToast('Preferences saved.');
            await load();
        } catch {
            showToast('Could not save preferences.');
        } finally {
            setPrefsBusy(false);
        }
    }, [api, load, prefsDraft, showToast]);

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                    <h1 className="text-[15px] font-semibold text-slate-900">POS Management & Settings</h1>
                    <p className="text-[12px] text-slate-500">
                        Cashiers, shifts, cash drawer, devices, payments and receipts for the physical shop POS.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void load()}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-[13px] font-medium"
                >
                    {loading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiRefreshCw className="w-4 h-4" />}
                    Refresh
                </button>
            </div>

            {toast && (
                <div className="fixed bottom-3 right-3 left-3 sm:left-auto z-[110] bg-slate-900 text-white px-3 py-2 rounded shadow-lg flex items-center gap-2 text-[13px]">
                    <FiCheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="flex-1">{toast}</span>
                    <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
                        <FiX className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {error && <Banner kind="error" message={error} />}

            {loading && !data ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="h-[92px] bg-white border border-slate-200 rounded animate-pulse" />
                        ))}
                    </div>
                    <div className="h-64 bg-white border border-slate-200 rounded animate-pulse" />
                </>
            ) : overview ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        <KpiCard label="Active cashiers" value={num(overview.activeCashiers)} hint="POS access enabled" icon={FiUserCheck} />
                        <KpiCard label="Open shifts" value={num(overview.openShifts)} hint="Currently active" icon={FiClock} />
                        <KpiCard
                            label="Cash drawer"
                            value={money(overview.drawerExpected)}
                            hint={overview.drawerStatus === 'open' ? 'Open' : 'Closed'}
                            icon={FiDollarSign}
                        />
                        <KpiCard label="Cash today" value={money(overview.cashToday)} hint="Cash sales" icon={FiShoppingCart} />
                        <KpiCard label="M-Pesa today" value={money(overview.mpesaToday)} hint="Mobile payments" icon={FiCreditCard} />
                        <KpiCard label="Pending payments" value={num(overview.pendingPayments)} hint="Awaiting confirmation" icon={FiAlertCircle} />
                        <KpiCard
                            label="Devices online"
                            value={`${num(overview.devicesOnline)} / ${num(overview.devicesTotal)}`}
                            hint="Connected peripherals"
                            icon={FiMonitor}
                        />
                        <KpiCard
                            label="Printer status"
                            value={overview.printerStatus === 'ok' ? 'Ready' : overview.printerStatus === 'error' ? 'Error' : 'Unknown'}
                            hint="Receipt printer"
                            icon={FiPrinter}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-1 bg-white border border-slate-200 rounded p-1">
                        {TABS.map((t) => {
                            const Icon = t.icon;
                            const active = tab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setTab(t.key)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded text-[12px] font-medium ${active ? 'bg-blue-950 text-white' : 'text-slate-700 hover:bg-slate-50'
                                        }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>

                    {tab === 'cashiers' && (
                        <SectionCard
                            title="Cashier management"
                            subtitle="POS access, roles and permissions"
                            icon={FiUsers}
                            action={
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCashierForm({
                                            userId: '',
                                            role: 'cashier',
                                            discountLimit: '',
                                            permissions: { discounts: false, refunds: false, returns: false, cashDrawer: false, voidTransactions: false },
                                        });
                                        setCashierError(null);
                                        setCashierOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium"
                                >
                                    <FiUserPlus className="w-3.5 h-3.5" />
                                    Add cashier
                                </button>
                            }
                        >
                            {cashiers.length === 0 ? (
                                <EmptyState icon={FiUsers} title="No cashiers configured." hint="Add a cashier to grant POS access." />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-[13px] min-w-[960px]">
                                        <thead>
                                            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                                <th className="py-2 px-2 font-medium">Cashier</th>
                                                <th className="py-2 px-2 font-medium">Role</th>
                                                <th className="py-2 px-2 font-medium">Status</th>
                                                <th className="py-2 px-2 font-medium">Permissions</th>
                                                <th className="py-2 px-2 font-medium text-right">Discount limit</th>
                                                <th className="py-2 px-2 font-medium text-right">Today</th>
                                                <th className="py-2 px-2 font-medium">Last active</th>
                                                <th className="py-2 px-2 font-medium text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {cashiers.map((c) => (
                                                <tr key={c.id} className="hover:bg-slate-50">
                                                    <td className="py-2 px-2">
                                                        <div className="flex items-center gap-2">
                                                            <span className="w-6 h-6 rounded bg-slate-50 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                                                                <FiUsers className="w-3 h-3" />
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="text-[13px] text-slate-900 truncate max-w-[180px]">{c.name}</p>
                                                                <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{c.email}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <span className={`inline-flex items-center text-[11px] font-medium px-1.5 py-0.5 rounded border ${ROLE_STYLES[c.role]}`}>
                                                            {ROLE_LABELS[c.role]}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <span
                                                            className={`inline-flex items-center text-[11px] font-medium px-1.5 py-0.5 rounded border ${c.active
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                                                }`}
                                                        >
                                                            {c.active ? 'Active' : 'Inactive'}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <div className="flex flex-wrap gap-1">
                                                            {(
                                                                [
                                                                    ['discounts', 'Discounts'],
                                                                    ['refunds', 'Refunds'],
                                                                    ['returns', 'Returns'],
                                                                    ['cashDrawer', 'Cash drawer'],
                                                                    ['voidTransactions', 'Void'],
                                                                ] as Array<[keyof PosCashier['permissions'], string]>
                                                            ).map(([k, label]) => (
                                                                <button
                                                                    key={k}
                                                                    type="button"
                                                                    onClick={() => void handleTogglePermission(c, k)}
                                                                    className={`inline-flex items-center text-[10px] font-medium px-1 py-0.5 rounded border ${c.permissions[k]
                                                                            ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                                                                            : 'bg-slate-50 text-slate-500 border-slate-200'
                                                                        }`}
                                                                >
                                                                    {label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2 text-right font-mono text-slate-700">
                                                        {c.discountLimit == null ? '—' : money(c.discountLimit)}
                                                    </td>
                                                    <td className="py-2 px-2 text-right">
                                                        <p className="font-mono font-semibold text-slate-900">{money(c.todayRevenue)}</p>
                                                        <p className="text-[11px] text-slate-500">{num(c.todayTransactions)} tx</p>
                                                    </td>
                                                    <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{fmtRelative(c.lastActive)}</td>
                                                    <td className="py-2 px-2 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => void handleToggleCashier(c)}
                                                            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[12px] font-medium ${c.active
                                                                    ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                                }`}
                                                        >
                                                            {c.active ? <FiXCircle className="w-3.5 h-3.5" /> : <FiCheckCircle className="w-3.5 h-3.5" />}
                                                            {c.active ? 'Deactivate' : 'Activate'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </SectionCard>
                    )}

                    {tab === 'shifts' && (
                        <>
                            <SectionCard
                                title="Shift control"
                                subtitle="Open or close cashier shifts"
                                icon={FiClock}
                                action={
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpenShiftError(null);
                                            setOpenShiftOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium"
                                    >
                                        <FiPlus className="w-3.5 h-3.5" />
                                        Open shift
                                    </button>
                                }
                            >
                                {activeShift ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1">
                                            <p className="text-[11px] text-slate-500">Active shift</p>
                                            <p className="text-[13px] font-semibold text-slate-900">{activeShift.cashierName}</p>
                                            <p className="text-[11px] text-slate-500">Opened {fmtRelative(activeShift.openedAt)}</p>
                                            <p className="text-[11px] text-slate-500">Opening balance: {money(activeShift.openingBalance)}</p>
                                        </div>
                                        <div className="flex items-end">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCloseShiftTarget(activeShift);
                                                    setCloseShiftBalance(String(activeShift.expectedCash ?? ''));
                                                    setCloseShiftNotes('');
                                                    setCloseShiftError(null);
                                                }}
                                                className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium"
                                            >
                                                <FiLock className="w-4 h-4" />
                                                Close shift
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <EmptyState icon={FiClock} title="No active shift." hint="Open a shift to begin accepting sales." />
                                )}
                            </SectionCard>

                            <SectionCard title="Shift history" subtitle="Recent shifts" icon={FiList}>
                                {shifts.length === 0 ? (
                                    <EmptyState icon={FiList} title="No shift history." />
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                                    <th className="py-2 px-2 font-medium">Cashier</th>
                                                    <th className="py-2 px-2 font-medium">Status</th>
                                                    <th className="py-2 px-2 font-medium">Opened</th>
                                                    <th className="py-2 px-2 font-medium">Closed</th>
                                                    <th className="py-2 px-2 font-medium text-right">Opening</th>
                                                    <th className="py-2 px-2 font-medium text-right">Expected</th>
                                                    <th className="py-2 px-2 font-medium text-right">Counted</th>
                                                    <th className="py-2 px-2 font-medium text-right">Difference</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {shifts.map((s) => {
                                                    const diff = s.difference ?? 0;
                                                    const diffCls = s.status === 'open' ? 'text-slate-400' : diff === 0 ? 'text-emerald-600' : diff < 0 ? 'text-rose-600' : 'text-amber-700';
                                                    return (
                                                        <tr key={s.id} className="hover:bg-slate-50">
                                                            <td className="py-2 px-2 text-slate-900 truncate max-w-[160px]">{s.cashierName}</td>
                                                            <td className="py-2 px-2">
                                                                <span
                                                                    className={`inline-flex items-center text-[11px] font-medium px-1.5 py-0.5 rounded border ${s.status === 'open'
                                                                            ? 'bg-amber-50 text-amber-700 border-amber-100'
                                                                            : 'bg-slate-50 text-slate-600 border-slate-200'
                                                                        }`}
                                                                >
                                                                    {s.status === 'open' ? 'Open' : 'Closed'}
                                                                </span>
                                                            </td>
                                                            <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{fmtDateTime(s.openedAt)}</td>
                                                            <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{fmtDateTime(s.closedAt)}</td>
                                                            <td className="py-2 px-2 text-right font-mono text-slate-700">{money(s.openingBalance)}</td>
                                                            <td className="py-2 px-2 text-right font-mono text-slate-700">{money(s.expectedCash)}</td>
                                                            <td className="py-2 px-2 text-right font-mono text-slate-700">{money(s.closingBalance)}</td>
                                                            <td className={`py-2 px-2 text-right font-mono font-semibold ${diffCls}`}>
                                                                {s.status === 'open' ? '—' : money(diff)}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </SectionCard>
                        </>
                    )}

                    {tab === 'drawer' && (
                        <>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                                <div className="lg:col-span-2">
                                    <SectionCard
                                        title="Cash drawer"
                                        subtitle="Current expected cash and movements"
                                        icon={FiDollarSign}
                                        action={
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMovementType('deposit');
                                                    setMovementAmount('');
                                                    setMovementReason('');
                                                    setMovementError(null);
                                                    setMovementOpen(true);
                                                }}
                                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium"
                                            >
                                                <FiPlus className="w-3.5 h-3.5" />
                                                Record movement
                                            </button>
                                        }
                                    >
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            <KpiCard label="Expected cash" value={money(overview.drawerExpected)} icon={FiDollarSign} />
                                            <KpiCard label="Cash sales today" value={money(overview.cashToday)} icon={FiShoppingCart} />
                                            <KpiCard label="Cash refunds" value={money(overview.cashToday - overview.drawerExpected)} icon={FiRepeat} />
                                            <KpiCard label="Status" value={overview.drawerStatus === 'open' ? 'Open' : 'Closed'} icon={FiCheckCircle} />
                                        </div>
                                        <Banner
                                            kind="info"
                                            message="M-Pesa transactions are not part of the cash drawer balance. Only cash sales, refunds, deposits, withdrawals and adjustments affect the drawer."
                                        />
                                    </SectionCard>
                                </div>
                                <SectionCard title="Movements by type" subtitle="Current shift" icon={FiBarChart2}>
                                    {drawerChartData.length === 0 ? (
                                        <EmptyState icon={FiBarChart2} title="No cash movements." />
                                    ) : (
                                        <div className="h-40">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart data={drawerChartData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} tickLine={false} />
                                                    <YAxis stroke="#172554" fontSize={10} tickLine={false} width={36} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                                                    <Tooltip
                                                        cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                                                        contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                                                        formatter={(v: unknown) => [money(Number(v)), 'Amount']}
                                                    />
                                                    <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                                                        {drawerChartData.map((e) => (
                                                            <Cell key={e.label} fill={e.color} />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    )}
                                </SectionCard>
                            </div>

                            <SectionCard title="Cash movement history" subtitle="Auditable record of cash movements" icon={FiList}>
                                {movements.length === 0 ? (
                                    <EmptyState icon={FiList} title="No cash movements recorded." />
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                                                    <th className="py-2 px-2 font-medium">Date</th>
                                                    <th className="py-2 px-2 font-medium">Type</th>
                                                    <th className="py-2 px-2 font-medium text-right">Amount</th>
                                                    <th className="py-2 px-2 font-medium">Cashier</th>
                                                    <th className="py-2 px-2 font-medium">Reason</th>
                                                    <th className="py-2 px-2 font-medium">Authorized by</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {movements.map((m) => {
                                                    const sign = m.type === 'refund' || m.type === 'withdrawal' ? -1 : 1;
                                                    const typeCls =
                                                        m.type === 'refund'
                                                            ? 'bg-rose-50 text-rose-700 border-rose-100'
                                                            : m.type === 'deposit'
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                                                : m.type === 'withdrawal'
                                                                    ? 'bg-amber-50 text-amber-700 border-amber-100'
                                                                    : 'bg-slate-50 text-slate-600 border-slate-200';
                                                    return (
                                                        <tr key={m.id} className="hover:bg-slate-50">
                                                            <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{fmtDateTime(m.at)}</td>
                                                            <td className="py-2 px-2">
                                                                <span className={`inline-flex items-center text-[11px] font-medium px-1.5 py-0.5 rounded border ${typeCls}`}>
                                                                    {m.type.charAt(0).toUpperCase() + m.type.slice(1)}
                                                                </span>
                                                            </td>
                                                            <td className={`py-2 px-2 text-right font-mono font-semibold ${sign < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                                                                {sign < 0 ? '-' : ''}
                                                                {money(Math.abs(m.amount))}
                                                            </td>
                                                            <td className="py-2 px-2 text-slate-700 truncate max-w-[140px]">{m.cashierName}</td>
                                                            <td className="py-2 px-2 text-slate-600 truncate max-w-[220px]">{m.reason || '—'}</td>
                                                            <td className="py-2 px-2 text-slate-600 truncate max-w-[140px]">{m.authorizedBy || '—'}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </SectionCard>
                        </>
                    )}

                    {tab === 'devices' && deviceDraft && (
                        <SectionCard
                            title="Devices & printer settings"
                            subtitle="Receipt printer, scanners and labels"
                            icon={FiPrinter}
                            action={
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => void handleTestPrint()}
                                        disabled={deviceTesting}
                                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[12px] font-medium disabled:opacity-50"
                                    >
                                        {deviceTesting ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiPrinter className="w-3.5 h-3.5" />}
                                        Test print
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveDevice()}
                                        disabled={deviceBusy}
                                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium disabled:opacity-50"
                                    >
                                        {deviceBusy ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiSave className="w-3.5 h-3.5" />}
                                        Save
                                    </button>
                                </div>
                            }
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                <div>
                                    <FieldLabel>Printer</FieldLabel>
                                    <TextInput
                                        value={deviceDraft.printerName ?? ''}
                                        onChange={(e) => setDeviceDraft({ ...deviceDraft, printerName: e.target.value || null })}
                                        placeholder="Default printer"
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Paper size</FieldLabel>
                                    <SelectInput
                                        value={deviceDraft.paperSize}
                                        onChange={(e) =>
                                            setDeviceDraft({ ...deviceDraft, paperSize: e.target.value as DeviceSettings['paperSize'] })
                                        }
                                    >
                                        <option value="58mm">58 mm</option>
                                        <option value="80mm">80 mm</option>
                                        <option value="a4">A4</option>
                                    </SelectInput>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <FieldLabel>Label width (mm)</FieldLabel>
                                        <TextInput
                                            type="number"
                                            value={deviceDraft.labelWidth}
                                            onChange={(e) => setDeviceDraft({ ...deviceDraft, labelWidth: Number(e.target.value) || 0 })}
                                        />
                                    </div>
                                    <div>
                                        <FieldLabel>Label height (mm)</FieldLabel>
                                        <TextInput
                                            type="number"
                                            value={deviceDraft.labelHeight}
                                            onChange={(e) => setDeviceDraft({ ...deviceDraft, labelHeight: Number(e.target.value) || 0 })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                                <ToggleSwitch
                                    checked={deviceDraft.printReceipts}
                                    onChange={(v) => setDeviceDraft({ ...deviceDraft, printReceipts: v })}
                                    label="Print receipts"
                                    hint="Auto print after sale"
                                />
                                <ToggleSwitch
                                    checked={deviceDraft.printQrOnReceipt}
                                    onChange={(v) => setDeviceDraft({ ...deviceDraft, printQrOnReceipt: v })}
                                    label="Print QR code"
                                    hint="Include receipt QR"
                                />
                                <ToggleSwitch
                                    checked={deviceDraft.autoPrint}
                                    onChange={(v) => setDeviceDraft({ ...deviceDraft, autoPrint: v })}
                                    label="Auto print"
                                    hint="Skip confirmation dialog"
                                />
                            </div>

                            <div className="pt-2 border-t border-slate-100">
                                <p className="text-[12px] font-medium text-slate-600 mb-1">Connected scanners</p>
                                {deviceDraft.scanners.length === 0 ? (
                                    <EmptyState icon={FiMonitor} title="No scanners registered." hint="Connect a barcode or QR scanner." />
                                ) : (
                                    <ul className="space-y-1">
                                        {deviceDraft.scanners.map((s) => (
                                            <li key={s.id} className="flex items-center justify-between text-[13px] bg-slate-50 border border-slate-200 rounded p-2">
                                                <span className="inline-flex items-center gap-2">
                                                    <FiMonitor className="w-3.5 h-3.5 text-slate-500" />
                                                    <span className="text-slate-900">{s.name}</span>
                                                </span>
                                                <span
                                                    className={`inline-flex items-center text-[11px] font-medium px-1.5 py-0.5 rounded border ${s.connected
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                                            : 'bg-slate-50 text-slate-600 border-slate-200'
                                                        }`}
                                                >
                                                    {s.connected ? 'Connected' : 'Disconnected'}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </SectionCard>
                    )}

                    {tab === 'payments' && paymentDraft && (
                        <SectionCard
                            title="Payment settings"
                            subtitle="Cash and M-Pesa configuration"
                            icon={FiCreditCard}
                            action={
                                <button
                                    type="button"
                                    onClick={() => void handleSavePayment()}
                                    disabled={paymentBusy}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium disabled:opacity-50"
                                >
                                    {paymentBusy ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiSave className="w-3.5 h-3.5" />}
                                    Save
                                </button>
                            }
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                <ToggleSwitch
                                    checked={paymentDraft.cashEnabled}
                                    onChange={(v) => setPaymentDraft({ ...paymentDraft, cashEnabled: v })}
                                    label="Cash payments"
                                    hint="Allow cash"
                                />
                                <ToggleSwitch
                                    checked={paymentDraft.stkEnabled}
                                    onChange={(v) => setPaymentDraft({ ...paymentDraft, stkEnabled: v })}
                                    label="M-Pesa STK Push"
                                    hint="Prompt customer"
                                />
                                <ToggleSwitch
                                    checked={paymentDraft.tillEnabled}
                                    onChange={(v) => setPaymentDraft({ ...paymentDraft, tillEnabled: v })}
                                    label="M-Pesa Till"
                                    hint="Buy goods"
                                />
                                <ToggleSwitch
                                    checked={paymentDraft.paybillEnabled}
                                    onChange={(v) => setPaymentDraft({ ...paymentDraft, paybillEnabled: v })}
                                    label="M-Pesa Paybill"
                                    hint="Pay bill"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                                <div>
                                    <FieldLabel>Till number</FieldLabel>
                                    <TextInput
                                        value={paymentDraft.tillNumber ?? ''}
                                        onChange={(e) => setPaymentDraft({ ...paymentDraft, tillNumber: e.target.value || null })}
                                        placeholder="e.g. 123456"
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Paybill number</FieldLabel>
                                    <TextInput
                                        value={paymentDraft.paybillNumber ?? ''}
                                        onChange={(e) => setPaymentDraft({ ...paymentDraft, paybillNumber: e.target.value || null })}
                                        placeholder="e.g. 400200"
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Paybill account</FieldLabel>
                                    <TextInput
                                        value={paymentDraft.paybillAccount ?? ''}
                                        onChange={(e) => setPaymentDraft({ ...paymentDraft, paybillAccount: e.target.value || null })}
                                        placeholder="e.g. POS"
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Verification</FieldLabel>
                                    <SelectInput
                                        value={paymentDraft.verificationMode}
                                        onChange={(e) =>
                                            setPaymentDraft({
                                                ...paymentDraft,
                                                verificationMode: e.target.value as PaymentSettings['verificationMode'],
                                            })
                                        }
                                    >
                                        <option value="auto">Auto verify</option>
                                        <option value="manual">Manual verify</option>
                                    </SelectInput>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                                <KpiCard label="Pending payments" value={num(paymentDraft.pendingCount)} hint="Awaiting confirmation" icon={FiClock} />
                                <KpiCard label="Failed payments" value={num(paymentDraft.failedCount)} hint="Need attention" icon={FiXCircle} />
                                <KpiCard
                                    label="Callback URL"
                                    value={paymentDraft.callbackUrlMasked || 'Hidden'}
                                    hint="Configured on backend"
                                    icon={FiLock}
                                />
                            </div>

                            <Banner
                                kind="info"
                                message="Daraja consumer keys, passkeys and callback secrets are stored on the backend and never exposed in the browser."
                            />
                        </SectionCard>
                    )}

                    {tab === 'receipts' && receiptDraft && (
                        <SectionCard
                            title="Receipt & QR settings"
                            subtitle="Shop details, header, footer and QR"
                            icon={FiFileText}
                            action={
                                <button
                                    type="button"
                                    onClick={() => void handleSaveReceipt()}
                                    disabled={receiptBusy}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium disabled:opacity-50"
                                >
                                    {receiptBusy ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiSave className="w-3.5 h-3.5" />}
                                    Save
                                </button>
                            }
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                    <FieldLabel>Shop name</FieldLabel>
                                    <TextInput
                                        value={receiptDraft.shopName}
                                        onChange={(e) => setReceiptDraft({ ...receiptDraft, shopName: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Shop phone</FieldLabel>
                                    <TextInput
                                        value={receiptDraft.shopPhone}
                                        onChange={(e) => setReceiptDraft({ ...receiptDraft, shopPhone: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Shop address</FieldLabel>
                                    <TextInput
                                        value={receiptDraft.shopAddress}
                                        onChange={(e) => setReceiptDraft({ ...receiptDraft, shopAddress: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Shop email</FieldLabel>
                                    <TextInput
                                        value={receiptDraft.shopEmail}
                                        onChange={(e) => setReceiptDraft({ ...receiptDraft, shopEmail: e.target.value })}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <FieldLabel>Receipt header</FieldLabel>
                                    <textarea
                                        value={receiptDraft.header}
                                        onChange={(e) => setReceiptDraft({ ...receiptDraft, header: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 min-h-[64px]"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <FieldLabel>Receipt footer</FieldLabel>
                                    <textarea
                                        value={receiptDraft.footer}
                                        onChange={(e) => setReceiptDraft({ ...receiptDraft, footer: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 min-h-[64px]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                                <ToggleSwitch
                                    checked={receiptDraft.showQr}
                                    onChange={(v) => setReceiptDraft({ ...receiptDraft, showQr: v })}
                                    label="Print QR code"
                                    hint="Unique sale QR"
                                />
                                <ToggleSwitch
                                    checked={receiptDraft.showCustomer}
                                    onChange={(v) => setReceiptDraft({ ...receiptDraft, showCustomer: v })}
                                    label="Show customer info"
                                    hint="Name and phone"
                                />
                                <ToggleSwitch
                                    checked={receiptDraft.showCashier}
                                    onChange={(v) => setReceiptDraft({ ...receiptDraft, showCashier: v })}
                                    label="Show cashier"
                                    hint="Serviced by"
                                />
                                <ToggleSwitch
                                    checked={receiptDraft.whatsappShare}
                                    onChange={(v) => setReceiptDraft({ ...receiptDraft, whatsappShare: v })}
                                    label="WhatsApp sharing"
                                    hint="Share receipt via WhatsApp"
                                />
                            </div>

                            <Banner
                                kind="info"
                                message="The receipt QR identifies the sale securely and does not expose customer details directly. Scanning opens the receipt view in the admin."
                            />
                        </SectionCard>
                    )}

                    {tab === 'preferences' && prefsDraft && (
                        <SectionCard
                            title="POS operational preferences"
                            subtitle="Defaults, validation and transaction behaviour"
                            icon={FiSettings}
                            action={
                                <button
                                    type="button"
                                    onClick={() => void handleSavePrefs()}
                                    disabled={prefsBusy}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[12px] font-medium disabled:opacity-50"
                                >
                                    {prefsBusy ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiSave className="w-3.5 h-3.5" />}
                                    Save
                                </button>
                            }
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                <div>
                                    <FieldLabel>Currency</FieldLabel>
                                    <TextInput
                                        value={prefsDraft.currency}
                                        onChange={(e) => setPrefsDraft({ ...prefsDraft, currency: e.target.value })}
                                        readOnly
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Default payment</FieldLabel>
                                    <SelectInput
                                        value={prefsDraft.defaultPaymentMethod}
                                        onChange={(e) =>
                                            setPrefsDraft({ ...prefsDraft, defaultPaymentMethod: e.target.value as Preferences['defaultPaymentMethod'] })
                                        }
                                    >
                                        <option value="cash">Cash</option>
                                        <option value="mpesa">M-Pesa</option>
                                    </SelectInput>
                                </div>
                                <div>
                                    <FieldLabel>Discount limit</FieldLabel>
                                    <TextInput
                                        type="number"
                                        value={prefsDraft.discountLimit}
                                        onChange={(e) => setPrefsDraft({ ...prefsDraft, discountLimit: Number(e.target.value) || 0 })}
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Receipt prefix</FieldLabel>
                                    <TextInput
                                        value={prefsDraft.receiptPrefix}
                                        onChange={(e) => setPrefsDraft({ ...prefsDraft, receiptPrefix: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <FieldLabel>Pending timeout (mins)</FieldLabel>
                                    <TextInput
                                        type="number"
                                        value={prefsDraft.pendingTimeout}
                                        onChange={(e) => setPrefsDraft({ ...prefsDraft, pendingTimeout: Number(e.target.value) || 0 })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                                <ToggleSwitch
                                    checked={prefsDraft.stockValidation}
                                    onChange={(v) => setPrefsDraft({ ...prefsDraft, stockValidation: v })}
                                    label="Validate stock"
                                    hint="Prevent overselling"
                                />
                                <ToggleSwitch
                                    checked={prefsDraft.lowStockWarnings}
                                    onChange={(v) => setPrefsDraft({ ...prefsDraft, lowStockWarnings: v })}
                                    label="Low stock warnings"
                                    hint="Show alerts"
                                />
                                <ToggleSwitch
                                    checked={prefsDraft.requireShift}
                                    onChange={(v) => setPrefsDraft({ ...prefsDraft, requireShift: v })}
                                    label="Require open shift"
                                    hint="Block sales without shift"
                                />
                            </div>
                        </SectionCard>
                    )}

                    {tab === 'audit' && (
                        <SectionCard title="Audit trail" subtitle="Configuration and cashier actions" icon={FiShield}>
                            {audit.length === 0 ? (
                                <EmptyState icon={FiShield} title="No audit entries." hint="Activity will appear here." />
                            ) : (
                                <ul className="space-y-1">
                                    {audit.map((a) => (
                                        <li key={a.id} className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded p-2">
                                            <FiActivity className="w-3.5 h-3.5 text-blue-950 mt-0.5 shrink-0" />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-[12px] font-medium text-slate-900 truncate">{a.action}</p>
                                                <p className="text-[11px] text-slate-500 truncate">
                                                    {a.actor} · {fmtRelative(a.at)}
                                                    {a.target ? ` · ${a.target}` : ''}
                                                </p>
                                                {a.note && <p className="text-[11px] text-slate-500 truncate">{a.note}</p>}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    )}
                </>
            ) : null}

            {cashierOpen && (
                <div className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2">
                    <div className="bg-white border border-slate-200 rounded max-w-lg w-full max-h-[92vh] overflow-y-auto p-2 space-y-2">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[13px] font-semibold text-slate-900">Add POS cashier</h2>
                            <button
                                type="button"
                                onClick={() => setCashierOpen(false)}
                                className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                aria-label="Close"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        {cashierError && <Banner kind="error" message={cashierError} />}

                        <div>
                            <FieldLabel>User account</FieldLabel>
                            <SelectInput
                                value={cashierForm.userId}
                                onChange={(e) => setCashierForm({ ...cashierForm, userId: e.target.value })}
                            >
                                <option value="">Select a user…</option>
                                {availableUsers.map((u) => (
                                    <option key={u.id} value={u.id}>
                                        {u.name} ({u.email})
                                    </option>
                                ))}
                            </SelectInput>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <FieldLabel>Role</FieldLabel>
                                <SelectInput
                                    value={cashierForm.role}
                                    onChange={(e) => setCashierForm({ ...cashierForm, role: e.target.value as CashierRole })}
                                >
                                    <option value="cashier">Cashier</option>
                                    <option value="pos_manager">POS Manager</option>
                                    <option value="pos_admin">POS Administrator</option>
                                </SelectInput>
                            </div>
                            <div>
                                <FieldLabel>Discount limit (KES)</FieldLabel>
                                <TextInput
                                    type="number"
                                    value={cashierForm.discountLimit}
                                    onChange={(e) => setCashierForm({ ...cashierForm, discountLimit: e.target.value })}
                                    placeholder="Optional"
                                />
                            </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1">
                            <p className="text-[12px] font-medium text-slate-700">Permissions</p>
                            {(
                                [
                                    ['discounts', 'Apply discounts'],
                                    ['refunds', 'Process refunds'],
                                    ['returns', 'Process returns'],
                                    ['cashDrawer', 'Cash drawer operations'],
                                    ['voidTransactions', 'Void transactions'],
                                ] as Array<[keyof PosCashier['permissions'], string]>
                            ).map(([k, label]) => (
                                <label key={k} className="flex items-center justify-between text-[13px] cursor-pointer py-1">
                                    <span className="text-slate-800">{label}</span>
                                    <input
                                        type="checkbox"
                                        checked={cashierForm.permissions[k]}
                                        onChange={(e) =>
                                            setCashierForm({
                                                ...cashierForm,
                                                permissions: { ...cashierForm.permissions, [k]: e.target.checked },
                                            })
                                        }
                                        className="w-4 h-4 rounded border-slate-300 text-blue-950"
                                    />
                                </label>
                            ))}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setCashierOpen(false)}
                                className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleCreateCashier()}
                                disabled={cashierBusy}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                            >
                                {cashierBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiUserPlus className="w-4 h-4" />}
                                Add cashier
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {openShiftOpen && (
                <div className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2">
                    <div className="bg-white border border-slate-200 rounded max-w-md w-full p-2 space-y-2">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[13px] font-semibold text-slate-900">Open shift</h2>
                            <button
                                type="button"
                                onClick={() => setOpenShiftOpen(false)}
                                className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                aria-label="Close"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        {openShiftError && <Banner kind="error" message={openShiftError} />}

                        <div>
                            <FieldLabel>Cashier</FieldLabel>
                            <SelectInput value={openShiftCashier} onChange={(e) => setOpenShiftCashier(e.target.value)}>
                                <option value="">Select cashier…</option>
                                {cashiers.filter((c) => c.active).map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </SelectInput>
                        </div>

                        <div>
                            <FieldLabel>Opening cash balance</FieldLabel>
                            <TextInput
                                type="number"
                                value={openShiftBalance}
                                onChange={(e) => setOpenShiftBalance(e.target.value)}
                                placeholder="0"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setOpenShiftOpen(false)}
                                className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleOpenShift()}
                                disabled={openShiftBusy}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                            >
                                {openShiftBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiClock className="w-4 h-4" />}
                                Open shift
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {closeShiftTarget && (
                <div className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2">
                    <div className="bg-white border border-slate-200 rounded max-w-md w-full p-2 space-y-2">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-[13px] font-semibold text-slate-900">Close shift</h2>
                                <p className="text-[11px] text-slate-500">{closeShiftTarget.cashierName}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCloseShiftTarget(null)}
                                className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                aria-label="Close"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        {closeShiftError && <Banner kind="error" message={closeShiftError} />}

                        <div className="bg-slate-50 border border-slate-200 rounded p-2 text-[12px] space-y-1">
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500">Opening</span>
                                <span className="font-mono text-slate-900">{money(closeShiftTarget.openingBalance)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500">Expected</span>
                                <span className="font-mono text-slate-900">{money(closeShiftTarget.expectedCash)}</span>
                            </div>
                        </div>

                        <div>
                            <FieldLabel>Counted cash</FieldLabel>
                            <TextInput
                                type="number"
                                value={closeShiftBalance}
                                onChange={(e) => setCloseShiftBalance(e.target.value)}
                                placeholder="0"
                            />
                        </div>

                        <div>
                            <FieldLabel>Explanation (if any difference)</FieldLabel>
                            <textarea
                                value={closeShiftNotes}
                                onChange={(e) => setCloseShiftNotes(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 min-h-[64px]"
                                placeholder="Reason for shortage or overage"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setCloseShiftTarget(null)}
                                className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleCloseShift()}
                                disabled={closeShiftBusy}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                            >
                                {closeShiftBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiLock className="w-4 h-4" />}
                                Close shift
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {movementOpen && (
                <div className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2">
                    <div className="bg-white border border-slate-200 rounded max-w-md w-full p-2 space-y-2">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[13px] font-semibold text-slate-900">Record cash movement</h2>
                            <button
                                type="button"
                                onClick={() => setMovementOpen(false)}
                                className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                aria-label="Close"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        {movementError && <Banner kind="error" message={movementError} />}

                        <div>
                            <FieldLabel>Type</FieldLabel>
                            <SelectInput
                                value={movementType}
                                onChange={(e) => setMovementType(e.target.value as 'deposit' | 'withdrawal' | 'adjustment')}
                            >
                                <option value="deposit">Deposit</option>
                                <option value="withdrawal">Withdrawal</option>
                                <option value="adjustment">Adjustment</option>
                            </SelectInput>
                        </div>

                        <div>
                            <FieldLabel>Amount</FieldLabel>
                            <TextInput
                                type="number"
                                value={movementAmount}
                                onChange={(e) => setMovementAmount(e.target.value)}
                                placeholder="0"
                            />
                        </div>

                        <div>
                            <FieldLabel>Reason</FieldLabel>
                            <textarea
                                value={movementReason}
                                onChange={(e) => setMovementReason(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 min-h-[64px]"
                                placeholder="e.g. Bank drop, correction, cash pickup"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setMovementOpen(false)}
                                className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleRecordMovement()}
                                disabled={movementBusy}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium disabled:opacity-50"
                            >
                                {movementBusy ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSave className="w-4 h-4" />}
                                Record
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function PosManagementPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[40vh] flex items-center justify-center text-[13px] text-slate-500">
                    <FiLoader className="w-4 h-4 animate-spin mr-2" />
                    Loading POS management…
                </div>
            }
        >
            <PosManagementContent />
        </Suspense>
    );
}