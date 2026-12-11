'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  FileCheck2,
  MapPin,
  Printer,
  Scale,
} from 'lucide-react';
import { shippingApi, storeStatusApi, type StoreStatus } from '@/lib/api';
import { VERIFIED_STORE_CONTACT } from '@/components/support/supportData';
import { buildPolicies } from './policiesData';

interface SafeZoneSummary {
  id: number;
  name: string;
  region: string;
  counties: string[];
  eta: string;
}

function normalizeZone(raw: unknown, idx: number): SafeZoneSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const z = raw as Record<string, unknown>;
  const name = typeof z.name === 'string' ? z.name : '';
  if (!name) return null;
  const region = typeof z.region === 'string' ? z.region : '';
  const counties = Array.isArray(z.counties)
    ? z.counties.filter((c): c is string => typeof c === 'string')
    : [];
  const eta =
    typeof z.eta_text === 'string'
      ? z.eta_text
      : typeof z.eta === 'string'
        ? z.eta
        : '';
  return {
    id: typeof z.id === 'number' ? z.id : idx,
    name,
    region,
    counties,
    eta,
  };
}

export default function PoliciesClient() {
  const [storeStatus, setStoreStatus] = useState<StoreStatus | null>(null);
  const [zones, setZones] = useState<SafeZoneSummary[]>([]);
  const [activeId, setActiveId] = useState<string>('privacy');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();

    storeStatusApi
      .getSafe(ctrl.signal)
      .then(setStoreStatus)
      .catch(() => {});

    shippingApi
      .zones(ctrl.signal)
      .then((res) => {
        if (!Array.isArray(res)) return;
        const parsed = res
          .map((item, idx) => normalizeZone(item, idx))
          .filter((item): item is SafeZoneSummary => item !== null);
        setZones(parsed);
      })
      .catch(() => setZones([]));

    return () => ctrl.abort();
  }, []);

  const store = useMemo(
    () => ({
      name: storeStatus?.business_name?.trim() || VERIFIED_STORE_CONTACT.name,
      email: storeStatus?.contact_email?.trim() || VERIFIED_STORE_CONTACT.email,
      phone: storeStatus?.contact_phone?.trim() || VERIFIED_STORE_CONTACT.phoneDisplay,
      address: storeStatus?.address?.trim() || VERIFIED_STORE_CONTACT.address,
      currency: storeStatus?.currency?.trim() || 'KES',
    }),
    [storeStatus],
  );

  const policies = useMemo(() => buildPolicies(store), [store]);

  useEffect(() => {
    const elements = policies
      .map((p) => document.getElementById(p.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-120px 0px -60% 0px',
        threshold: 0.05,
      },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [policies]);

  const activePolicy = policies.find((p) => p.id === activeId) || policies[0];

  return (
    <div className="w-full">
      {/* Page Header */}
      <section className="bg-[#17213F] text-white border-b border-slate-200 print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-300">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 bg-white/10 px-2.5 py-1 rounded mb-3 print:hidden">
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>{store.name} Policy Centre</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Store Policies
              </h1>
              <p className="mt-2 text-[14px] sm:text-[15px] text-slate-200 leading-relaxed print:text-slate-700">
                All customer privacy, data protection, warranty, returns, refunds, shipping,
                cancellation, exchange, and product authenticity policies for {store.name}.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white text-[#17213F] hover:bg-slate-100 text-[12.5px] font-semibold transition-colors"
              >
                <Printer className="w-4 h-4" />
                Print Policies
              </button>
              <Link
                href="/terms-and-conditions"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-[12.5px] font-medium transition-colors"
              >
                <Scale className="w-4 h-4" />
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8">
        {/* Mobile Collapsible Policy Selector */}
        <div className="lg:hidden mb-6 bg-white border border-slate-200 rounded-lg overflow-hidden print:hidden">
          <button
            type="button"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-[13.5px] font-semibold text-slate-900"
          >
            <span>Jump to Policy: {activePolicy?.shortTitle}</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                mobileNavOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {mobileNavOpen && (
            <nav
              aria-label="Policy sections"
              className="border-t border-slate-100 px-3 py-2 space-y-1"
            >
              {policies.map((p) => (
                <a
                  key={p.id}
                  href={`#${p.id}`}
                  onClick={() => setMobileNavOpen(false)}
                  className={`block px-2.5 py-1.5 rounded text-[13px] transition-colors ${
                    activeId === p.id
                      ? 'bg-[#202D5B]/10 text-[#202D5B] font-semibold'
                      : 'text-slate-700 hover:bg-[#F4F6FA]'
                  }`}
                >
                  {p.shortTitle}
                </a>
              ))}
            </nav>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Sticky Sidebar Navigation */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-32 print:hidden">
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5 px-2">
                  All Policies (7)
                </div>
                <nav aria-label="Store policies navigation" className="space-y-1">
                  {policies.map((p) => {
                    const active = activeId === p.id;
                    return (
                      <a
                        key={p.id}
                        href={`#${p.id}`}
                        aria-current={active ? 'location' : undefined}
                        className={`block px-2.5 py-2 rounded text-[13px] transition-colors ${
                          active
                            ? 'bg-[#202D5B] text-white font-semibold'
                            : 'text-slate-700 hover:bg-[#F4F6FA] hover:text-[#202D5B]'
                        }`}
                      >
                        {p.shortTitle}
                      </a>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-3 border-t border-slate-100 px-2 space-y-1.5 text-[12px] text-slate-600">
                <div className="font-semibold text-slate-800">Related Pages</div>
                <Link
                  href="/customer-support"
                  className="block text-[#202D5B] hover:underline"
                >
                  Customer Support →
                </Link>
                <Link
                  href="/terms-and-conditions"
                  className="block text-[#202D5B] hover:underline"
                >
                  Terms &amp; Conditions →
                </Link>
                <Link
                  href="/cookie-session-policy"
                  className="block text-[#202D5B] hover:underline"
                >
                  Cookie &amp; Session Policy →
                </Link>
              </div>
            </div>
          </aside>

          {/* Main Policies Content */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 text-[12.5px] text-slate-600 leading-relaxed">
              <strong className="text-slate-900">Regulatory &amp; Operational Notice:</strong> These
              policies align with {store.name}&rsquo;s operational workflows, the Kenya Consumer
              Protection Act, 2012, and the Kenya Data Protection Act, 2019, and are consistent with
              our{' '}
              <Link href="/terms-and-conditions" className="text-[#202D5B] underline font-medium">
                Terms &amp; Conditions
              </Link>
              . Publishing these policies does not substitute for formal legal or data protection
              counsel review.
            </div>

            {policies.map((policy) => (
              <section
                key={policy.id}
                id={policy.id}
                className="scroll-mt-28 bg-white border border-slate-200 rounded-lg overflow-hidden"
              >
                <div className="px-5 sm:px-7 py-5 bg-[#F4F6FA] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                      {policy.title}
                    </h2>
                    <p className="text-[13px] text-slate-600 mt-1">{policy.summary}</p>
                  </div>
                  <div className="text-[11.5px] text-slate-600 shrink-0 sm:text-right">
                    <div className="font-semibold text-slate-800">Version {policy.version}</div>
                    <div>Updated {policy.lastUpdated}</div>
                  </div>
                </div>

                {/* Anchor alias for Data Protection under Privacy */}
                {policy.id === 'privacy' && <span id="data-protection" className="scroll-mt-28" />}

                <div className="p-5 sm:p-7 space-y-5">
                  {policy.subsections.map((sub) => (
                    <div key={sub.heading} className="space-y-2">
                      <h3 className="text-[15px] font-semibold text-slate-900">{sub.heading}</h3>
                      {sub.paragraphs.map((p, idx) => (
                        <p key={idx} className="text-[13.5px] sm:text-[14px] text-slate-700 leading-relaxed">
                          {p}
                        </p>
                      ))}
                      {sub.bullets && sub.bullets.length > 0 && (
                        <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] text-slate-700 leading-relaxed">
                          {sub.bullets.map((b, idx) => (
                            <li key={idx}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}

                  {/* Live Configured Delivery Zones inside Shipping & Delivery Policy */}
                  {policy.id === 'shipping-delivery' && zones.length > 0 && (
                    <div className="mt-4 bg-[#F4F6FA] border border-slate-200 rounded-md p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900">
                        <MapPin className="w-4 h-4 text-[#202D5B]" />
                        <span>Configured Active Delivery Zones</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {zones.map((z) => (
                          <div
                            key={z.id}
                            className="bg-white border border-slate-200 rounded p-3 text-[12.5px]"
                          >
                            <div className="font-semibold text-slate-900">
                              {z.name}
                              {z.region ? ` (${z.region})` : ''}
                            </div>
                            {z.counties.length > 0 && (
                              <div className="text-slate-600 mt-0.5">
                                Counties: {z.counties.join(', ')}
                              </div>
                            )}
                            {z.eta && (
                              <div className="text-slate-500 mt-0.5">Estimated ETA: {z.eta}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {policy.ctaHref && (
                    <div className="pt-2 border-t border-slate-100 print:hidden">
                      <Link
                        href={policy.ctaHref}
                        className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#202D5B] hover:underline"
                      >
                        {policy.ctaLabel || 'Learn more'}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              </section>
            ))}

            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
              <div className="text-[13px] text-slate-600">
                Questions about any policy? Contact{' '}
                <strong className="text-slate-900">{store.email}</strong> or{' '}
                <strong className="text-slate-900">{store.phone}</strong>.
              </div>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-[12.5px] font-semibold text-slate-800 self-start sm:self-auto"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                Back to top
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
