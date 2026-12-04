'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Key, Loader2, ShieldAlert } from 'lucide-react';
import { api, ApiError, type InviteVerifyResult } from '@/lib/api';

const MIN_PASSWORD_LENGTH = 10;

const PAGE_LABELS: Record<string, string> = {
  overview: 'Overview',
  analytics: 'Analytics',
  reports: 'Reports',
  products: 'Products',
  categories: 'Categories',
  brands: 'Brands',
  inventory: 'Inventory',
  suppliers: 'Suppliers',
  discounts: 'Discounts',
  reviews: 'Reviews',
  orders: 'Orders',
  pos: 'POS',
  transactions: 'Transactions',
  payments: 'Payments',
  shipping: 'Shipping',
  'returns-refunds': 'Returns & Refunds',
  customers: 'Customers',
  users: 'Users',
  newsletter: 'Newsletter',
  campaigns: 'Campaigns',
  social: 'Social',
  tiktok: 'TikTok Business',
  whatsapp: 'WhatsApp',
  banner: 'Banner',
  posters: 'Posters',
  settings: 'Settings',
};

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [checking, setChecking] = useState(true);
  const [invite, setInvite] = useState<InviteVerifyResult | null>(null);
  const [invalidReason, setInvalidReason] = useState('');

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      setInvalidReason('Missing invitation token.');
      return;
    }

    let cancelled = false;
    api
      .verifyInvite(token)
      .then((res) => {
        if (cancelled) return;
        setInvite(res);
        setChecking(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof ApiError &&
            typeof err.data === 'object' &&
            err.data &&
            'detail' in err.data
            ? String((err.data as { detail: unknown }).detail)
            : 'This invitation link is invalid or has expired.';
        setInvalidReason(msg);
        setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.acceptInvite({
        token,
        phone: phone.trim(),
        password,
        confirm_password: confirmPassword,
      });
      if (typeof document !== 'undefined') {
        document.cookie = 'rt_staff=1; path=/; max-age=86400; samesite=lax';
      }
      setDone(true);
      router.replace(res.redirect_to || '/admin');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.data && typeof err.data === 'object') {
          const obj = err.data as Record<string, unknown>;
          if ('detail' in obj && obj.detail) {
            const d = obj.detail;
            setError(Array.isArray(d) ? d.join(' ') : String(d));
          } else {
            const firstMsg = Object.values(obj).flat().map(String).find(Boolean);
            setError(firstMsg || err.message || 'Could not complete setup. Please try again.');
          }
        } else {
          setError(err.message || `Request failed (${err.status}).`);
        }
      } else if (err instanceof Error && err.message) {
        setError(err.message);
      } else {
        setError('Could not complete setup. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-2">
        <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] text-slate-900">
          <Loader2 className="w-4 h-4 animate-spin text-blue-950" />
          Verifying invitation…
        </div>
      </div>
    );
  }

  if (invalidReason || !invite) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-2">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded p-2 text-center space-y-2">
          <div className="w-10 h-10 rounded bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="text-[16px] font-semibold text-slate-900">Invitation unavailable</h1>
          <p className="text-[13px] text-slate-900">{invalidReason}</p>
          <Link
            href="/auth/login"
            className="inline-flex items-center justify-center bg-blue-950 hover:bg-blue-900 text-white font-medium px-4 py-2.5 rounded text-[13px]"
          >
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-2">
        <div className="bg-white border border-slate-200 rounded p-2 flex items-center gap-2 text-[13px] text-emerald-700">
          <CheckCircle2 className="w-4 h-4" />
          Account activated — redirecting to your assigned page…
        </div>
      </div>
    );
  }

  const assignedPages = Array.isArray(invite.permissions) ? invite.permissions : [];

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-2">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded p-2 space-y-2 shadow-sm">
        <div className="p-2">
          <h1 className="text-[16px] font-semibold text-slate-900">Accept staff invitation</h1>
          <p className="text-[13px] text-slate-900 mt-1">
            Invited as <span className="font-medium text-slate-900">{invite.role}</span> ({invite.email})
          </p>
        </div>

        {assignedPages.length > 0 && (
          <div className="rounded border border-slate-200 bg-slate-50 p-2 space-y-1.5">
            <p className="text-[12px] font-semibold text-slate-900 inline-flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-blue-950" />
              Assigned dashboard pages ({assignedPages.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {assignedPages.map((k) => (
                <span
                  key={k}
                  className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[12px] text-slate-900"
                >
                  {PAGE_LABELS[k] || k}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded px-3 py-2.5 text-[13px] text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2 p-2">
          <label className="block">
            <span className="block font-medium text-slate-900 mb-1 text-[13px]">Phone number (optional)</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+254 712 345 678"
              className="w-full border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
          </label>

          <label className="block">
            <span className="block font-medium text-slate-900 mb-1 text-[13px]">Set password</span>
            <input
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 10 characters"
              className="w-full border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
          </label>

          <label className="block">
            <span className="block font-medium text-slate-900 mb-1 text-[13px]">Confirm password</span>
            <input
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full border border-slate-200 rounded px-3 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-950 hover:bg-blue-900 disabled:opacity-60 text-white font-medium py-2.5 rounded inline-flex items-center justify-center gap-1.5 text-[13px]"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Activate account & sign in
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <AcceptInviteContent />
    </Suspense>
  );
}
