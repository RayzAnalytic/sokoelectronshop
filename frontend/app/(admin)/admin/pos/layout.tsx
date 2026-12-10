'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
    FiHome,
    FiShoppingCart,
    FiFileText,
    FiBarChart2,
    FiSettings,
    FiUser,
    FiLogOut,
    FiBell,
    FiChevronDown,
    FiClock,
    FiArrowLeft,
    FiMenu,
    FiX,
    FiMonitor,
    FiActivity,
    FiDollarSign,
    FiRefreshCw,
} from 'react-icons/fi';
import { FaStore } from 'react-icons/fa';
import { useOptionalSettings } from '@/components/admin/_settings-context';
import type { IconType } from 'react-icons';

type PosNavItem = {
    key: string;
    label: string;
    shortLabel: string;
    href: string;
    icon: IconType;
    exact?: boolean;
};

type CashierInfo = {
    name: string;
    email: string;
    role: string;
    shiftActive: boolean;
    shiftStartedAt: string | null;
};

const POS_NAV: PosNavItem[] = [
    { key: 'sales', label: 'Sales', shortLabel: 'Sales', href: '/admin/pos', icon: FiShoppingCart, exact: true },
    { key: 'receipts', label: 'Receipts & Print', shortLabel: 'Receipts', href: '/admin/pos/receipts', icon: FiFileText },
];

const DEFAULT_CASHIER: CashierInfo = {
    name: 'Cashier',
    email: '',
    role: 'Cashier',
    shiftActive: false,
    shiftStartedAt: null,
};

function readCashierFromStorage(): CashierInfo {
    if (typeof window === 'undefined') return DEFAULT_CASHIER;
    try {
        const raw =
            window.localStorage.getItem('admin_user') ||
            window.localStorage.getItem('soko_user') ||
            window.localStorage.getItem('user');
        if (!raw) return DEFAULT_CASHIER;
        const u = JSON.parse(raw);
        return {
            name: u.name || u.fullName || u.displayName || u.username || 'Cashier',
            email: u.email || '',
            role: u.role || 'Cashier',
            shiftActive: u.shiftActive !== false,
            shiftStartedAt: u.shiftStartedAt || u.shift_started_at || null,
        };
    } catch {
        return DEFAULT_CASHIER;
    }
}

function formatClock(d: Date): { time: string; date: string } {
    const time = d.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
    const date = d.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
    return { time, date };
}

function isItemActive(pathname: string | null, item: PosNavItem): boolean {
    if (!pathname) return false;
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export default function PosLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const settingsCtx = useOptionalSettings();
    const storeName = settingsCtx?.settings?.business_name?.trim() || 'RazeStore';
    const router = useRouter();

    const [mounted, setMounted] = useState(false);
    const [now, setNow] = useState<Date | null>(null);
    const [cashier, setCashier] = useState<CashierInfo>(DEFAULT_CASHIER);
    const [profileOpen, setProfileOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    useEffect(() => {
        setMounted(true);
        setCashier(readCashierFromStorage());
        setNow(new Date());
    }, []);

    useEffect(() => {
        if (!mounted) return;
        const t = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(t);
    }, [mounted]);

    useEffect(() => {
        setCashier(readCashierFromStorage());
    }, [pathname]);

    useEffect(() => {
        setProfileOpen(false);
        setNotificationsOpen(false);
        setMobileNavOpen(false);
    }, [pathname]);

    const clock = useMemo(
        () => (now ? formatClock(now) : { time: '--:--:--', date: '' }),
        [now]
    );

    const initials = useMemo(() => {
        const parts = cashier.name.trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) return 'C';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }, [cashier.name]);

    const closeAllMenus = useCallback(() => {
        setProfileOpen(false);
        setNotificationsOpen(false);
    }, []);

    const handleLogout = useCallback(() => {
        try {
            window.localStorage.removeItem('admin_token');
            window.localStorage.removeItem('admin_user');
            window.localStorage.removeItem('soko_user');
            window.localStorage.removeItem('user');
        } catch { }
        router.push('/admin/login');
    }, [router]);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans print:min-h-0 print:bg-white">
            <header className="sticky top-0 z-50 bg-white border-b border-slate-200 no-print print:hidden">
                <div className="max-w-[1700px] mx-auto px-2 py-2 flex flex-wrap items-center gap-2">
                    <Link
                        href="/admin/pos"
                        className="flex items-center gap-2 p-2 rounded hover:bg-slate-50 shrink-0"
                    >
                        <span className="w-9 h-9 rounded bg-blue-950 text-white flex items-center justify-center shrink-0">
                            <FaStore className="w-4 h-4" />
                        </span>
                        <span className="hidden sm:flex flex-col leading-tight">
                            <span className="text-[13px] font-semibold text-slate-900">{storeName}</span>
                            <span className="text-[12px] text-slate-500">Point of Sale</span>
                        </span>
                    </Link>

                    <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-700">
                        <FiMonitor className="w-3.5 h-3.5 text-blue-950" />
                        POS Terminal
                    </span>

                    <div className="flex-1" />

                    <div className="hidden lg:flex items-center gap-2">
                        <div className="flex items-center gap-2 px-2 py-1 rounded border border-slate-200 bg-white">
                            <span className={`w-2 h-2 rounded-full ${cashier.shiftActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <span className="text-[12px] font-medium text-slate-700">
                                {cashier.shiftActive ? 'Active Shift' : 'Off Shift'}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 px-2 py-1 rounded border border-slate-200 bg-white">
                            <FiClock className="w-3.5 h-3.5 text-blue-950" />
                            <span className="text-[12px] font-mono font-medium text-slate-800">{clock.time}</span>
                            <span className="text-[12px] text-slate-500">{clock.date}</span>
                        </div>

                        <div className="flex items-center gap-2 px-2 py-1 rounded border border-slate-200 bg-white min-w-0">
                            <span className="w-7 h-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                                {initials}
                            </span>
                            <div className="min-w-0">
                                <p className="text-[12px] font-medium text-slate-900 truncate max-w-[140px]">{cashier.name}</p>
                                <p className="text-[11px] text-slate-500 truncate max-w-[140px]">{cashier.role}</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setNotificationsOpen((v) => !v);
                                    setProfileOpen(false);
                                }}
                                className="relative bg-white border border-slate-200 rounded p-2 text-slate-700 hover:bg-slate-50"
                                title="Notifications"
                                aria-label="Notifications"
                            >
                                <FiBell className="w-4 h-4" />
                                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-rose-500" />
                            </button>

                            {notificationsOpen && (
                                <>
                                    <div className="fixed inset-0 z-[60]" onClick={() => setNotificationsOpen(false)} />
                                    <div className="absolute right-0 mt-1 w-80 max-w-[calc(100vw-16px)] bg-white border border-slate-200 rounded shadow-xl z-[70] overflow-hidden">
                                        <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
                                            <span className="text-[13px] font-semibold text-slate-900">Notifications</span>
                                            <button
                                                type="button"
                                                onClick={() => setNotificationsOpen(false)}
                                                className="text-slate-400 hover:text-slate-900 p-1 rounded hover:bg-slate-100"
                                                aria-label="Close notifications"
                                            >
                                                <FiX className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                        <div className="p-2 space-y-2 max-h-80 overflow-y-auto">
                                            <div className="flex items-start gap-2 p-2 rounded border border-slate-200 bg-slate-50">
                                                <span className="w-7 h-7 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                                    <FiActivity className="w-3.5 h-3.5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-[13px] font-medium text-slate-900">Shift active</p>
                                                    <p className="text-[12px] text-slate-500">Your POS session is running.</p>
                                                </div>
                                            </div>
                                            <div className="flex items-start gap-2 p-2 rounded border border-slate-200 bg-slate-50">
                                                <span className="w-7 h-7 rounded bg-blue-50 text-blue-950 flex items-center justify-center shrink-0">
                                                    <FiDollarSign className="w-3.5 h-3.5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-[13px] font-medium text-slate-900">Daily sales</p>
                                                    <p className="text-[12px] text-slate-500">New transactions appear in real time.</p>
                                                </div>
                                            </div>
                                            <div className="flex items-start gap-2 p-2 rounded border border-slate-200 bg-slate-50">
                                                <span className="w-7 h-7 rounded bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                                                    <FiRefreshCw className="w-3.5 h-3.5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-[13px] font-medium text-slate-900">Sync healthy</p>
                                                    <p className="text-[12px] text-slate-500">Inventory and pricing are up to date.</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="px-3 py-2 border-t border-slate-100 text-center">
                                            <Link
                                                href="/admin/pos"
                                                onClick={() => setNotificationsOpen(false)}
                                                className="text-[12px] font-medium text-blue-950 hover:underline"
                                            >
                                                Go to POS overview
                                            </Link>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        <Link
                            href="/admin/pos"
                            className="hidden sm:inline-flex items-center gap-2 px-3 py-3 rounded bg-blue-950 hover:bg-blue-900 text-white text-[13px] font-medium transition"
                        >
                            <FiHome className="w-4 h-4" />
                            POS Overview
                        </Link>

                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setProfileOpen((v) => !v);
                                    setNotificationsOpen(false);
                                }}
                                className="inline-flex items-center gap-2 px-2 py-2 rounded border border-slate-200 bg-white text-[13px] text-slate-700 hover:bg-slate-50"
                            >
                                <span className="w-7 h-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                                    {initials}
                                </span>
                                <span className="hidden md:flex flex-col items-start leading-tight min-w-0">
                                    <span className="text-[12px] font-medium text-slate-900 truncate max-w-[140px]">
                                        {cashier.name}
                                    </span>
                                    <span className="text-[11px] text-slate-500 truncate max-w-[140px]">
                                        {cashier.role}
                                    </span>
                                </span>
                                <FiChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </button>

                            {profileOpen && (
                                <>
                                    <div className="fixed inset-0 z-[60]" onClick={closeAllMenus} />
                                    <div className="absolute right-0 mt-1 w-64 bg-white border border-slate-200 rounded shadow-xl z-[70] overflow-hidden py-1 text-[13px]">
                                        <div className="px-3 py-2 border-b border-slate-100">
                                            <p className="text-[13px] font-semibold text-slate-900 truncate">{cashier.name}</p>
                                            <p className="text-[12px] text-slate-500 truncate">{cashier.role || 'Signed in'}</p>
                                            <div className="mt-1 flex items-center gap-1.5">
                                                <span className={`w-2 h-2 rounded-full ${cashier.shiftActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                                <span className="text-[12px] text-slate-600">
                                                    {cashier.shiftActive ? 'Active shift' : 'Off shift'}
                                                </span>
                                            </div>
                                        </div>
                                        <Link
                                            href="/admin/settings?tab=pos"
                                            onClick={closeAllMenus}
                                            className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                        >
                                            <FiUser className="w-3.5 h-3.5 text-slate-500" />
                                            Cashier settings
                                        </Link>
                                        <Link
                                            href="/admin"
                                            onClick={closeAllMenus}
                                            className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                        >
                                            <FiArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                                            Return to admin
                                        </Link>
                                        <div className="border-t border-slate-100 mt-1">
                                            <button
                                                type="button"
                                                onClick={handleLogout}
                                                className="w-full text-left px-3 py-2 hover:bg-rose-50 flex items-center gap-2 text-rose-700"
                                            >
                                                <FiLogOut className="w-3.5 h-3.5" />
                                                Logout
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        <Link
                            href="/admin"
                            className="hidden sm:inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium"
                            title="Return to admin dashboard"
                        >
                            <FiArrowLeft className="w-4 h-4" />
                            Exit POS
                        </Link>

                        <button
                            type="button"
                            onClick={() => setMobileNavOpen((v) => !v)}
                            className="md:hidden bg-white border border-slate-200 rounded p-2 text-slate-700 hover:bg-slate-50"
                            aria-label="Toggle navigation"
                        >
                            {mobileNavOpen ? <FiX className="w-4 h-4" /> : <FiMenu className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            </header>

            <div className="bg-white border-b border-slate-200 relative z-40 no-print print:hidden">
                <div className="max-w-[1700px] mx-auto px-2 flex items-center gap-1 overflow-x-auto">
                    {POS_NAV.map((item) => {
                        const Icon = item.icon;
                        const active = isItemActive(pathname, item);
                        return (
                            <Link
                                key={item.key}
                                href={item.href}
                                className={`inline-flex items-center gap-2 px-3 py-2.5 text-[13px] font-medium border-b-2 -mb-px whitespace-nowrap transition ${active
                                    ? 'border-blue-950 text-blue-950 bg-blue-50/30'
                                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                                    }`}
                            >
                                <Icon className={`w-4 h-4 ${active ? 'text-blue-950' : 'text-slate-400'}`} />
                                <span className="hidden sm:inline">{item.label}</span>
                                <span className="sm:hidden">{item.shortLabel}</span>
                            </Link>
                        );
                    })}
                </div>
            </div>

            {mobileNavOpen && (
                <div className="md:hidden border-b border-slate-200 bg-white no-print print:hidden">
                    <div className="max-w-[1700px] mx-auto px-2 py-2 space-y-2">
                        <div className="flex items-center gap-2 p-2 rounded border border-slate-200 bg-slate-50">
                            <span className={`w-2 h-2 rounded-full ${cashier.shiftActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <span className="text-[12px] font-medium text-slate-700">
                                {cashier.shiftActive ? 'Active Shift' : 'Off Shift'}
                            </span>
                            <span className="flex-1" />
                            <FiClock className="w-3.5 h-3.5 text-blue-950" />
                            <span className="text-[12px] font-mono text-slate-800">{clock.time}</span>
                        </div>
                        <div className="flex items-center gap-2 p-2 rounded border border-slate-200 bg-white min-w-0">
                            <span className="w-7 h-7 rounded-full bg-blue-950 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                                {initials}
                            </span>
                            <div className="min-w-0">
                                <p className="text-[12px] font-medium text-slate-900 truncate">{cashier.name}</p>
                                <p className="text-[11px] text-slate-500 truncate">{cashier.role}</p>
                            </div>
                        </div>
                        <Link
                            href="/admin"
                            onClick={() => setMobileNavOpen(false)}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-slate-700 text-[13px] font-medium"
                        >
                            <FiArrowLeft className="w-4 h-4" />
                            Return to admin
                        </Link>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded border border-rose-200 bg-white text-rose-700 text-[13px] font-medium"
                        >
                            <FiLogOut className="w-4 h-4" />
                            Logout
                        </button>
                    </div>
                </div>
            )}

            <main className="max-w-[1700px] mx-auto p-2 space-y-2 print:max-w-none print:p-0 print:m-0 print:space-y-0">
                {children}
            </main>
        </div>
    );
}