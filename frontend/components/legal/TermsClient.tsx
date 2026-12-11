'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  ChevronDown,
  FileText,
  Printer,
  Scale,
  ArrowUpRight,
} from 'lucide-react';
import { storeStatusApi, type StoreStatus } from '@/lib/api';
import { VERIFIED_STORE_CONTACT } from '@/components/support/supportData';
import { buildTermsSections, TERMS_META } from './termsData';

export default function TermsClient() {
  const [storeStatus, setStoreStatus] = useState<StoreStatus | null>(null);
  const [activeId, setActiveId] = useState<string>('introduction');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    storeStatusApi
      .getSafe(ctrl.signal)
      .then(setStoreStatus)
      .catch(() => {});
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

  const sections = useMemo(() => buildTermsSections(store), [store]);

  useEffect(() => {
    const elements = sections
      .map((s) => document.getElementById(s.id))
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
        rootMargin: '-120px 0px -65% 0px',
        threshold: 0.05,
      },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [sections]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full">
      {/* Header Banner */}
      <section className="bg-[#17213F] text-white border-b border-slate-200 print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-300">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 bg-white/10 px-2.5 py-1 rounded mb-3 print:hidden">
                <Scale className="w-3.5 h-3.5" />
                <span>Legal Agreement · {TERMS_META.governingJurisdiction}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Terms &amp; Conditions
              </h1>
              <p className="mt-2 text-[14px] sm:text-[15px] text-slate-200 leading-relaxed print:text-slate-700">
                Rules and legal conditions governing website access, customer accounts, orders,
                M-Pesa and Cash on Delivery payments, and purchases from {store.name}.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-300 print:text-slate-600">
                <span>Version {TERMS_META.version}</span>
                <span>·</span>
                <span>Last updated: {TERMS_META.lastUpdated}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white text-[#17213F] hover:bg-slate-100 text-[12.5px] font-semibold transition-colors"
              >
                <Printer className="w-4 h-4" />
                Print Terms
              </button>
              <Link
                href="/policies"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-[12.5px] font-medium transition-colors"
              >
                <FileText className="w-4 h-4" />
                Store Policies
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8">
        {/* Mobile Collapsible Table of Contents */}
        <div className="lg:hidden mb-6 bg-white border border-slate-200 rounded-lg overflow-hidden print:hidden">
          <button
            type="button"
            aria-expanded={mobileTocOpen}
            onClick={() => setMobileTocOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-[13.5px] font-semibold text-slate-900"
          >
            <span>Table of Contents (20 Sections)</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                mobileTocOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {mobileTocOpen && (
            <nav
              aria-label="Terms & Conditions sections"
              className="border-t border-slate-100 px-3 py-2 max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1"
            >
              {sections.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  onClick={() => setMobileTocOpen(false)}
                  className={`px-2.5 py-1.5 rounded text-[12.5px] transition-colors ${
                    activeId === s.id
                      ? 'bg-[#202D5B]/10 text-[#202D5B] font-semibold'
                      : 'text-slate-700 hover:bg-[#F4F6FA]'
                  }`}
                >
                  {s.number}. {s.title}
                </a>
              ))}
            </nav>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Sticky Sidebar Table of Contents */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-32 print:hidden">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 mb-3 px-2">
                Contents
              </div>
              <nav
                aria-label="Table of contents"
                className="space-y-0.5 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1"
              >
                {sections.map((s) => {
                  const active = activeId === s.id;
                  return (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      aria-current={active ? 'location' : undefined}
                      className={`block px-2.5 py-1.5 rounded text-[12.5px] transition-colors ${
                        active
                          ? 'bg-[#202D5B] text-white font-semibold'
                          : 'text-slate-700 hover:bg-[#F4F6FA] hover:text-[#202D5B]'
                      }`}
                    >
                      {s.number}. {s.title}
                    </a>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Main Legal Document Body */}
          <article className="lg:col-span-8 xl:col-span-9 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 print:border-0">
            <div className="p-5 sm:p-7 bg-[#F4F6FA]/70 rounded-t-lg text-[12.5px] text-slate-600 leading-relaxed">
              <strong className="text-slate-900">Notice:</strong> These Terms &amp; Conditions
              reflect the current configuration and operations of {store.name} and are drafted with
              reference to the Kenya Consumer Protection Act, 2012 and Data Protection Act, 2019.
              Nothing herein limits mandatory statutory rights. Formal review by qualified Kenyan
              legal counsel is recommended prior to relying on this document as final legal advice.
            </div>

            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="p-5 sm:p-7 scroll-mt-28 space-y-3"
              >
                <h2 className="text-[17px] sm:text-lg font-bold text-slate-900">
                  {section.number}. {section.title}
                </h2>
                <div className="space-y-2.5 text-[14px] text-slate-700 leading-relaxed">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] text-slate-700 leading-relaxed">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
                {section.linkHref && (
                  <div className="pt-1 print:hidden">
                    <Link
                      href={section.linkHref}
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#202D5B] hover:underline"
                    >
                      {section.linkLabel || 'Learn more'}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </section>
            ))}

            <div className="p-5 sm:p-7 flex items-center justify-between gap-4 bg-[#F4F6FA]/50 rounded-b-lg print:hidden">
              <span className="text-[12.5px] text-slate-600">
                End of Terms &amp; Conditions (Version {TERMS_META.version})
              </span>
              <button
                type="button"
                onClick={scrollToTop}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-[12.5px] font-semibold text-slate-800 transition-colors"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                Back to top
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
