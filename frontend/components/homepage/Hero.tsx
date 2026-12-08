'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
    ArrowRight,
    ShieldCheck,
    Truck,
    RotateCcw,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import { type Banner, bannersApi } from '@/lib/api';

const guarantees = [
    { icon: Truck, label: 'Fast Delivery', sub: 'Free over KES 5,000' },
    { icon: ShieldCheck, label: '2-Year Warranty', sub: 'On all devices' },
    { icon: RotateCcw, label: '30-Day Returns', sub: 'No questions asked' },
];

const SLIDE_INTERVAL_MS = 4000;
const MAX_HERO_SLIDES = 10;

const API_ORIGIN =
    (typeof process !== 'undefined' &&
        process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '')) ||
    'http://localhost:8000';

function resolveImageUrl(url: string): string {
    if (!url) return '';
    if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:')) return url;
    return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

function overlayFor(slide: Banner): string {
    const o = slide.overlay_opacity / 100;
    switch (slide.overlay_style) {
        case 'DARK':
            return `linear-gradient(rgba(2,6,23,${o}),rgba(2,6,23,${o}))`;
        case 'LIGHT':
            return `linear-gradient(rgba(255,255,255,${o}),rgba(255,255,255,${o}))`;
        case 'GRADIENT':
            return `linear-gradient(90deg, rgba(2,6,23,${o}) 0%, rgba(2,6,23,${o * 0.5}) 50%, rgba(2,6,23,0) 100%)`;
        default:
            return 'none';
    }
}

function normalizeHeroHref(raw?: string | null): string {
    if (!raw) return '/pages/products';
    const [pathPart, queryPart] = raw.split('?');
    const clean = pathPart.replace(/\/+$/, '') || '/';
    const q = queryPart ? `?${queryPart}` : '';
    if (clean === '/stores') return '/#map';
    if (clean === '/holiday-deals') return '/pages/products/specialdeals';
    if (clean === '/laptops') return '/pages/categories/laptops';
    if (clean.startsWith('/smartphones')) return '/pages/categories/smartphones';
    if (clean === '/products' || clean.startsWith('/products/')) return `/pages/products${q}`;
    if (clean.startsWith('/categories/')) return `/pages${clean}${q}`;
    return raw;
}

export default function Hero() {
    const [slides, setSlides] = useState<Banner[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);

    const seenImpressions = useRef<Set<number>>(new Set());

    useEffect(() => {
        const ctrl = new AbortController();
        let cancelled = false;

        bannersApi
            .hero(ctrl.signal)
            .then((rows) => {
                if (cancelled) return;
                const valid = rows
                    .filter((s) => !!s.desktop_image)
                    .slice(0, MAX_HERO_SLIDES);
                setSlides(valid);
            })
            .catch(() => {
                if (!cancelled) setSlides([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
            ctrl.abort();
        };
    }, []);

    useEffect(() => {
        if (isPaused || slides.length < 2) return;
        const t = setInterval(() => {
            setCurrentIndex((i) => (i + 1) % slides.length);
        }, SLIDE_INTERVAL_MS);
        return () => clearInterval(t);
    }, [isPaused, slides.length]);

    const safeIndex = slides.length > 0 ? currentIndex % slides.length : 0;

    useEffect(() => {
        const slide = slides[safeIndex];
        if (!slide) return;
        if (seenImpressions.current.has(slide.id)) return;
        seenImpressions.current.add(slide.id);
        bannersApi.track(slide.id, 'impression').catch(() => { });
    }, [safeIndex, slides]);

    const handlePrev = () => {
        if (!slides.length) return;
        setCurrentIndex((i) => (i - 1 + slides.length) % slides.length);
    };

    const handleNext = () => {
        if (!slides.length) return;
        setCurrentIndex((i) => (i + 1) % slides.length);
    };

    const handleCtaClick = useCallback((slideId: number) => {
        bannersApi.track(slideId, 'click').catch(() => { });
    }, []);

    if (loading) {
        return (
            <section className="bg-white">
                <div className="max-w-8xl mx-auto px-2.5 xs:px-3 sm:px-6 lg:px-8 py-3 sm:py-5">
                    <div className="relative bg-[#17213F] overflow-hidden rounded-2xl border border-[#202D5B]/30 shadow-sm px-4 sm:px-8 md:px-10 py-8 sm:py-12">
                        <div className="max-w-2xl space-y-3">
                            <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-wider text-slate-300">
                                RAZE STORE — Feel the Quality
                            </p>
                            <h1 className="text-xl xs:text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-white">
                                Genuine Phones, Laptops &amp; Electronics
                            </h1>
                            <p className="text-[13px] sm:text-sm md:text-base text-slate-200 leading-relaxed">
                                Authentic devices backed by warranty and fast delivery across Nyeri &amp; Kenya.
                            </p>
                            <div className="pt-1">
                                <Link
                                    href="/pages/products"
                                    className="inline-flex items-center justify-center gap-2 font-bold min-h-[44px] px-5 rounded-lg text-[13px] bg-white hover:bg-slate-100 text-[#202D5B] shadow-sm transition-colors"
                                >
                                    <span>Shop All Products</span>
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    if (!slides.length) return null;

    const currentSlide = slides[safeIndex] ?? slides[0];
    if (!currentSlide) return null;

    const nextIndex = (safeIndex + 1) % slides.length;
    const isLight = currentSlide.overlay_style === 'LIGHT';
    const textColor = isLight ? 'text-slate-900' : 'text-white';
    const subColor = isLight ? 'text-slate-600' : 'text-slate-200';

    return (
        <section className="bg-white">
            <div className="max-w-8xl mx-auto px-2.5 xs:px-3 sm:px-6 lg:px-8 py-3 sm:py-5">
                <div
                    className="relative bg-[#17213F] overflow-hidden rounded-2xl border border-[#202D5B]/30 shadow-sm"
                    onMouseEnter={() => setIsPaused(true)}
                    onMouseLeave={() => setIsPaused(false)}
                >
                    <div className="absolute inset-0 z-0">
                        {slides.map((slide, index) => {
                            const isCurrent = safeIndex === index;
                            const isNext = slides.length > 1 && nextIndex === index;
                            if (!isCurrent && !isNext) return null;

                            return (
                                <div
                                    key={slide.id}
                                    className={`absolute inset-0 transition-all duration-700 ease-out ${
                                        isCurrent
                                            ? 'opacity-100 scale-100'
                                            : 'opacity-0 scale-105 pointer-events-none'
                                    }`}
                                >
                                    <picture>
                                        {slide.mobile_image && (
                                            <source
                                                media="(max-width: 660px)"
                                                srcSet={resolveImageUrl(slide.mobile_image)}
                                            />
                                        )}
                                        {slide.tablet_image && (
                                            <source
                                                media="(max-width: 1044px)"
                                                srcSet={resolveImageUrl(slide.tablet_image)}
                                            />
                                        )}
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={resolveImageUrl(slide.desktop_image)}
                                            alt=""
                                            loading={isCurrent ? 'eager' : 'lazy'}
                                            decoding={isCurrent ? "sync" : "async"}
                                            fetchPriority={isCurrent ? 'high' : 'low'}
                                            className="w-full h-full object-cover"
                                        />
                                    </picture>
                                    <div
                                        className="absolute inset-0"
                                        style={{ background: overlayFor(slide) }}
                                    />
                                </div>
                            );
                        })}
                    </div>

                    <span
                        aria-hidden="true"
                        className="pointer-events-none select-none absolute -right-4 sm:-right-10 top-1/2 -translate-y-1/2 z-10 text-[280px] sm:text-[420px] md:text-[520px] font-black text-white/[0.06]"
                    >
                        R
                    </span>

                    <div className="relative z-20 px-4 sm:px-8 md:px-10 py-6 sm:py-10 lg:py-14">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-center">
                            <div className="lg:col-span-8 space-y-3 sm:space-y-4">
                                {currentSlide.badge && (
                                    <span
                                        className={`inline-flex items-center gap-1.5 text-[11px] sm:text-[12px] font-semibold px-3 py-1 rounded-full ${
                                            isLight
                                                ? 'text-white bg-[#202D5B]'
                                                : 'text-white bg-white/15 ring-1 ring-white/30 backdrop-blur-xs'
                                        }`}
                                    >
                                        {currentSlide.badge}
                                    </span>
                                )}

                                <h1
                                    className={`text-xl xs:text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight ${textColor}`}
                                >
                                    {currentSlide.headline}
                                </h1>

                                <p
                                    className={`text-[11px] sm:text-[12px] font-semibold uppercase tracking-wider ${
                                        isLight ? 'text-[#202D5B]' : 'text-slate-300'
                                    }`}
                                >
                                    RAZE STORE — Feel the Quality
                                </p>

                                <p
                                    className={`text-[13px] sm:text-sm md:text-base max-w-xl leading-relaxed ${subColor}`}
                                >
                                    {currentSlide.description}
                                </p>

                                <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2.5 sm:gap-3 pt-1 sm:pt-2">
                                    {currentSlide.primary_cta_text && (
                                        <Link
                                            href={normalizeHeroHref(currentSlide.primary_cta_href)} prefetch={false}
                                            onClick={() => handleCtaClick(currentSlide.id)}
                                            className="group inline-flex items-center justify-center gap-2 font-bold min-h-[44px] px-5 rounded-lg text-[13px] bg-white hover:bg-slate-100 text-[#202D5B] shadow-sm transition-colors"
                                        >
                                            <span>{currentSlide.primary_cta_text}</span>
                                            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                                        </Link>
                                    )}
                                    {currentSlide.secondary_cta_text && (
                                        <Link
                                            href={normalizeHeroHref(currentSlide.secondary_cta_href)} prefetch={false}
                                            onClick={() => handleCtaClick(currentSlide.id)}
                                            className={`inline-flex items-center justify-center font-medium min-h-[44px] px-5 rounded-lg text-[13px] border transition-colors ${
                                                isLight
                                                    ? 'text-slate-900 border-slate-900/30 hover:bg-slate-900/5'
                                                    : 'text-white border-white/50 hover:bg-white/10 hover:border-white'
                                            }`}
                                        >
                                            {currentSlide.secondary_cta_text}
                                        </Link>
                                    )}
                                </div>

                                <div className="grid grid-cols-3 gap-2 pt-3 sm:pt-4 max-w-xl">
                                    {guarantees.map(({ icon: Icon, label, sub }) => (
                                        <div
                                            key={label}
                                            className={`flex items-center gap-2 rounded-xl px-2 sm:px-3 py-2 min-w-0 ${
                                                isLight
                                                    ? 'bg-slate-900/5 border border-slate-900/10'
                                                    : 'bg-white/10 border border-white/15 backdrop-blur-xs'
                                            }`}
                                        >
                                            <div className="shrink-0">
                                                <Icon
                                                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                                                        isLight ? 'text-[#202D5B]' : 'text-white'
                                                    }`}
                                                />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p
                                                    className={`text-[10px] sm:text-[11px] font-semibold leading-tight truncate ${
                                                        isLight ? 'text-slate-900' : 'text-white'
                                                    }`}
                                                >
                                                    {label}
                                                </p>
                                                <p
                                                    className={`text-[9px] sm:text-[10px] leading-tight truncate mt-0.5 ${
                                                        isLight ? 'text-slate-600' : 'text-slate-300'
                                                    }`}
                                                >
                                                    {sub}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div
                            className={`flex flex-row items-center justify-between mt-5 sm:mt-8 pt-4 sm:pt-5 border-t z-20 relative gap-2 ${
                                isLight ? 'border-slate-900/10' : 'border-white/15'
                            }`}
                        >
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                {slides.map((slide, index) => (
                                    <button
                                        key={slide.id}
                                        type="button"
                                        onClick={() => setCurrentIndex(index)}
                                        className="p-2 -m-1.5 flex items-center justify-center"
                                        aria-label={`Go to slide ${index + 1}`}
                                    >
                                        <span
                                            className={`block h-1.5 rounded-full transition-all duration-300 ${
                                                safeIndex === index
                                                    ? `w-6 sm:w-8 ${isLight ? 'bg-[#202D5B]' : 'bg-white'}`
                                                    : `w-2 sm:w-2.5 ${
                                                          isLight
                                                              ? 'bg-slate-900/30 hover:bg-slate-900/50'
                                                              : 'bg-white/40 hover:bg-white/70'
                                                      }`
                                            }`}
                                        />
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handlePrev}
                                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-full flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white bg-white hover:bg-slate-100 text-[#202D5B] shadow-sm"
                                    aria-label="Previous slide"
                                >
                                    <ChevronLeft className="w-5 h-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={handleNext}
                                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-full flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white bg-white hover:bg-slate-100 text-[#202D5B] shadow-sm"
                                    aria-label="Next slide"
                                >
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
