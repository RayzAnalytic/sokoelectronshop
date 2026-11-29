'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { adminApi } from '@/lib/admin-api';
import { FaWhatsapp } from 'react-icons/fa';
import {
    FiBell,
    FiChevronDown,
    FiLoader,
    FiAlertCircle,
    FiMenu,
} from 'react-icons/fi';

type ConnectionState =
    | 'connected'
    | 'connecting'
    | 'disconnected'
    | 'expired'
    | 'action_required'
    | 'error';

type WhatsAppAccount = {
    displayName: string;
    phoneNumber: string;
    accountId: string;
};

type WhatsAppNotification = {
    id: string;
    type:
    | 'failed_message'
    | 'sync_failure'
    | 'template_update'
    | 'webhook'
    | 'automation'
    | 'campaign';
    title: string;
    detail: string;
    at: string;
    unread: boolean;
};

type WhatsAppConnection = {
    state: ConnectionState;
    account: WhatsAppAccount | null;
    notifications: WhatsAppNotification[];
    unreadCount: number;
};

const STATE_META: Record<
    ConnectionState,
    { label: string; dot: string; text: string; bg: string; border: string }
> = {
    connected: {
        label: 'Connected',
        dot: 'bg-emerald-500',
        text: 'text-emerald-700',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
    },
    connecting: {
        label: 'Connecting',
        dot: 'bg-amber-500',
        text: 'text-amber-700',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
    },
    disconnected: {
        label: 'Disconnected',
        dot: 'bg-slate-400',
        text: 'text-slate-600',
        bg: 'bg-slate-50',
        border: 'border-slate-200',
    },
    expired: {
        label: 'Expired',
        dot: 'bg-orange-500',
        text: 'text-orange-700',
        bg: 'bg-orange-50',
        border: 'border-orange-200',
    },
    action_required: {
        label: 'Action required',
        dot: 'bg-rose-500',
        text: 'text-rose-700',
        bg: 'bg-rose-50',
        border: 'border-rose-200',
    },
    error: {
        label: 'Error',
        dot: 'bg-rose-500',
        text: 'text-rose-700',
        bg: 'bg-rose-50',
        border: 'border-rose-200',
    },
};

const QUICK_LINKS = [
    { label: 'Overview', href: '/admin/whatsapp' },
    { label: 'Inbox', href: '/admin/whatsapp/inbox' },
    { label: 'Messages', href: '/admin/whatsapp/messages' },
    { label: 'Commerce', href: '/admin/whatsapp/commerce' },
    { label: 'Analytics', href: '/admin/whatsapp/analytics' },
];

function formatRelative(iso: string | null): string {
    if (!iso) return '—';
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return iso;
    const diff = Math.max(0, Date.now() - then);
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const d = Math.floor(hr / 24);
    if (d < 7) return `${d}d ago`;
    return new Date(iso).toLocaleDateString();
}

function WhatsAppTopbarContent() {
    const pathname = usePathname();
    const [connection, setConnection] = useState<WhatsAppConnection | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [notifOpen, setNotifOpen] = useState(false);
    const [quickOpen, setQuickOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    const notifRef = useRef<HTMLDivElement>(null);
    const quickRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
        adminApi.whatsapp.connection
            .status(controller.signal)
            .then((data) => setConnection(data))
            .catch((err) => {
                if ((err as { name?: string })?.name === 'AbortError') return;
                setError('Could not load connection');
            })
            .finally(() => setLoading(false));
        return () => controller.abort();
    }, []);

    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
                setNotifOpen(false);
            }
            if (quickRef.current && !quickRef.current.contains(e.target as Node)) {
                setQuickOpen(false);
            }
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);

    useEffect(() => {
        setNotifOpen(false);
        setQuickOpen(false);
        setMobileOpen(false);
    }, [pathname]);

    const state = connection?.state ?? 'disconnected';
    const meta = STATE_META[state] ?? STATE_META.disconnected;
    const account = connection?.account ?? null;
    const notifications = connection?.notifications ?? [];
    const unread = connection?.unreadCount ?? 0;
    const showAccount = state === 'connected' && account;

    return (
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 p-2 space-y-2">
            <div className="flex items-center gap-2">
                <Link href="/admin/whatsapp" className="flex items-center gap-2 min-w-0 shrink-0">
                    <div className="w-9 h-9 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <FaWhatsapp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 hidden sm:block">
                        <h1 className="text-[13px] font-semibold text-slate-900 leading-tight truncate">
                            WhatsApp
                        </h1>
                        <p className="text-[13px] text-slate-500 leading-tight truncate">
                            Messaging &amp; catalogue
                        </p>
                    </div>
                </Link>

                <div className="hidden md:flex items-center gap-2 min-w-0">
                    {loading ? (
                        <span className="inline-flex items-center gap-2 px-2 py-1 rounded border border-slate-200 bg-slate-50 text-[13px] text-slate-500">
                            <FiLoader className="w-3.5 h-3.5 animate-spin" />
                            Checking…
                        </span>
                    ) : error ? (
                        <span className="inline-flex items-center gap-2 px-2 py-1 rounded border border-rose-200 bg-rose-50 text-[13px] text-rose-700">
                            <FiAlertCircle className="w-3.5 h-3.5" />
                            Not connected
                        </span>
                    ) : (
                        <>
                            <span
                                className={`inline-flex items-center gap-2 px-2 py-1 rounded border text-[13px] font-medium ${meta.bg} ${meta.border} ${meta.text}`}
                            >
                                <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                                {meta.label}
                            </span>
                            {showAccount && (
                                <span className="text-[13px] text-slate-600 truncate">
                                    <span className="font-medium text-slate-800">{account.displayName}</span>
                                    <span className="text-slate-400 mx-1">·</span>
                                    <span className="font-mono">{account.phoneNumber}</span>
                                </span>
                            )}
                        </>
                    )}
                </div>

                <div className="flex-1" />

                <div className="flex items-center gap-2">
                    <div className="relative" ref={notifRef}>
                        <button
                            type="button"
                            onClick={() => setNotifOpen((o) => !o)}
                            aria-label="WhatsApp notifications"
                            className="relative inline-flex items-center justify-center px-3 py-3 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
                        >
                            <FiBell className="w-4 h-4" />
                            {unread > 0 && (
                                <span className="ml-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-rose-500 text-white text-[13px] font-semibold flex items-center justify-center">
                                    {unread > 9 ? '9+' : unread}
                                </span>
                            )}
                        </button>
                        {notifOpen && (
                            <div className="absolute right-0 mt-1 w-72 sm:w-80 bg-white border border-slate-200 rounded shadow-lg z-40 p-2">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                    <span className="text-[13px] font-medium text-slate-800">
                                        Notifications
                                    </span>
                                    {unread > 0 && (
                                        <span className="text-[13px] text-slate-500">{unread} unread</span>
                                    )}
                                </div>
                                <div className="max-h-72 overflow-y-auto -mx-2">
                                    {notifications.length === 0 ? (
                                        <div className="px-2 py-4 text-center text-[13px] text-slate-500">
                                            No notifications
                                        </div>
                                    ) : (
                                        notifications.map((n) => (
                                            <div
                                                key={n.id}
                                                className={`px-2 py-2 border-b border-slate-100 last:border-0 ${n.unread ? 'bg-blue-50/40' : ''}`}
                                            >
                                                <p className="text-[13px] font-medium text-slate-800 truncate">
                                                    {n.title}
                                                </p>
                                                <p className="text-[13px] text-slate-500 truncate">
                                                    {n.detail}
                                                </p>
                                                <p className="text-[13px] text-slate-400">
                                                    {formatRelative(n.at)}
                                                </p>
                                            </div>
                                        ))
                                    )}
                                </div>
                                <div className="pt-2 border-t border-slate-100 text-center">
                                    <Link
                                        href="/admin/whatsapp"
                                        className="text-[13px] font-medium text-blue-950 hover:underline"
                                    >
                                        View overview
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="relative hidden sm:block" ref={quickRef}>
                        <button
                            type="button"
                            onClick={() => setQuickOpen((o) => !o)}
                            className="inline-flex items-center gap-2 px-3 py-3 rounded border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition"
                        >
                            Navigate
                            <FiChevronDown className="w-3.5 h-3.5" />
                        </button>
                        {quickOpen && (
                            <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded shadow-lg z-40 p-2 space-y-1">
                                {QUICK_LINKS.map((item) => {
                                    const active = pathname === item.href;
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            className={`block px-2 py-2 rounded text-[13px] ${active ? 'bg-blue-50 text-blue-950 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                                        >
                                            {item.label}
                                        </Link>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileOpen((o) => !o)}
                        aria-label="Open menu"
                        className="sm:hidden inline-flex items-center justify-center px-3 py-3 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
                    >
                        <FiMenu className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {mobileOpen && (
                <div className="sm:hidden pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
                    {QUICK_LINKS.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="px-3 py-3 rounded border border-slate-200 text-[13px] text-slate-700 hover:bg-slate-50"
                        >
                            {item.label}
                        </Link>
                    ))}
                </div>
            )}
        </header>
    );
}

function WhatsAppTopbar() {
    return (
        <Suspense
            fallback={
                <div className="p-2 bg-white border-b border-slate-200 flex items-center">
                    <FiLoader className="w-4 h-4 text-slate-400 animate-spin" />
                </div>
            }
        >
            <WhatsAppTopbarContent />
        </Suspense>
    );
}

export default function WhatsAppLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen bg-slate-50">
            <div className="mx-auto w-full max-w-[1700px]">
                <WhatsAppTopbar />
                <main className="min-h-[calc(100vh-56px)]">{children}</main>
            </div>
        </div>
    );
}
