'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, Award } from 'lucide-react';
import {
  catalogApi,
  type CatalogBrand,
  type CatalogSupplier,
} from '@/lib/api';

type PartnerItem = {
  key: string;
  kind: 'Brand' | 'Supplier';
  name: string;
  subtitle: string;
  logo: string | null;
  href?: string;
  external?: boolean;
};

export default function TrustedBrandsSuppliers() {
  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [suppliers, setSuppliers] = useState<CatalogSupplier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);

    Promise.allSettled([
      catalogApi.brands.list(ctrl.signal),
      catalogApi.suppliers.list(ctrl.signal),
    ])
      .then(([brandsRes, suppliersRes]) => {
        if (ctrl.signal.aborted) return;
        if (brandsRes.status === 'fulfilled' && Array.isArray(brandsRes.value)) {
          setBrands(brandsRes.value.filter((b) => b.is_active !== false));
        }
        if (suppliersRes.status === 'fulfilled' && Array.isArray(suppliersRes.value)) {
          setSuppliers(suppliersRes.value);
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, []);

  const items = useMemo<PartnerItem[]>(() => {
    const brandItems: PartnerItem[] = brands.map((b) => ({
      key: `brand-${b.id}`,
      kind: 'Brand',
      name: b.name,
      subtitle: 'Official Brand',
      logo: b.logo || null,
      href: `/pages/products?brand=${encodeURIComponent(b.slug)}`,
      external: false,
    }));

    const supplierItems: PartnerItem[] = suppliers.map((s) => ({
      key: `supplier-${s.id}`,
      kind: 'Supplier',
      name: s.company,
      subtitle: s.type ? `${s.type}${s.city ? ` · ${s.city}` : ''}` : 'Trusted Supplier',
      logo: s.logo || null,
      href: s.website || undefined,
      external: Boolean(s.website),
    }));

    const merged: PartnerItem[] = [];
    const maxLen = Math.max(brandItems.length, supplierItems.length);
    for (let i = 0; i < maxLen; i++) {
      if (brandItems[i]) merged.push(brandItems[i]);
      if (supplierItems[i]) merged.push(supplierItems[i]);
    }
    return merged;
  }, [brands, suppliers]);

  const trackItems = useMemo(() => {
    if (items.length === 0) return [];
    let base = [...items];
    while (base.length < 10) {
      base = [...base, ...items];
    }
    return [...base, ...base];
  }, [items]);

  if (!loading && items.length === 0) {
    return null;
  }

  return (
    <section
      className="bg-[#F4F6FA] py-4 sm:py-6 border-y border-slate-200 overflow-hidden"
      aria-label="Our Trusted Brands and Suppliers"
    >
      <div className="max-w-8xl mx-auto px-2.5 sm:px-5 lg:px-6 mb-3 sm:mb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900">
              Our Trusted <span className="text-[#202D5B]">Brands</span> &amp; Suppliers
            </h2>
            <p className="text-[12px] sm:text-[13px] md:text-[14px] text-[#64748B] mt-0.5">
              Genuine products sourced directly from verified global brands and authorized suppliers.
            </p>
          </div>
          <Link
            href="/pages/products"
            className="text-[12px] sm:text-[13px] font-semibold text-[#202D5B] hover:underline inline-flex items-center shrink-0 self-start sm:self-auto"
          >
            Browse products →
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="max-w-8xl mx-auto px-2.5 sm:px-5 lg:px-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-20 bg-white border border-slate-200 rounded-lg animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="relative marquee-rtl-wrapper overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#F4F6FA] to-transparent z-10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#F4F6FA] to-transparent z-10"
          />

          <div className="marquee-rtl-track gap-3 px-2">
            {trackItems.map((item, idx) => {
              const cardContent = (
                <div className="w-[185px] sm:w-[215px] h-[82px] bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center gap-3 hover:border-[#202D5B]/50 hover:shadow-sm transition-all shrink-0">
                  <div className="w-12 h-12 rounded-md bg-[#F4F6FA] border border-slate-100 flex items-center justify-center overflow-hidden shrink-0 p-1">
                    {item.logo ? (
                      <img
                        src={item.logo}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-contain"
                      />
                    ) : item.kind === 'Brand' ? (
                      <Award className="w-5 h-5 text-[#202D5B]" />
                    ) : (
                      <Building2 className="w-5 h-5 text-[#202D5B]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        item.kind === 'Brand'
                          ? 'bg-[#202D5B]/10 text-[#202D5B]'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {item.kind}
                    </span>
                    <p className="text-[12.5px] sm:text-[13px] font-semibold text-slate-900 truncate mt-0.5">
                      {item.name}
                    </p>
                    <p className="text-[10.5px] text-[#64748B] truncate">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              );

              if (item.href && item.external) {
                return (
                  <a
                    key={`${item.key}-${idx}`}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B] rounded-lg"
                  >
                    {cardContent}
                  </a>
                );
              }

              if (item.href) {
                return (
                  <Link
                    key={`${item.key}-${idx}`}
                    href={item.href}
                    className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B] rounded-lg"
                  >
                    {cardContent}
                  </Link>
                );
              }

              return (
                <div key={`${item.key}-${idx}`}>
                  {cardContent}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
