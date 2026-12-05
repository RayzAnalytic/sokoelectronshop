'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
    ShieldCheck,
    Award,
    Truck,
    Headphones,
    ArrowRight,
    RotateCcw,
    Banknote,
    Phone,
    MessageCircle,
    Mail,
    FileText,
    CreditCard,
} from 'lucide-react';

const CONTACT = {
    phone: '+254116103872',
    displayPhone: '0116 103 872',
    whatsapp: '254116103872' as string | null,
    email: 'support@razestore.co.ke' as string | null,
    hours: 'Mon – Sat: 8:00 AM – 7:00 PM',
};

export default function TrustSection() {
    const trustFeatures = [
        {
            icon: ShieldCheck,
            title: 'Secure Payments',
            description:
                'Pay securely with M-Pesa at checkout. Every order receives a payment confirmation.',
        },
        {
            icon: Award,
            title: 'Product Warranty',
            description:
                'Products are covered by applicable manufacturer warranties. Contact our team for warranty assistance and claim support.',
        },
        {
            icon: Truck,
            title: 'Reliable Delivery',
            description:
                'Order online for delivery or pickup at our Nyeri store. Contact us for delivery coverage and timelines.',
        },
        {
            icon: Headphones,
            title: 'Customer Support',
            description:
                'Reach us by phone or WhatsApp during business hours for product advice and after-sales help.',
        },
    ];

    const assuranceLinks = [
        { label: 'Warranty Policy', href: '/pages/warranty', icon: Award },
        { label: 'Returns & Refunds', href: '/pages/returns', icon: RotateCcw },
        { label: 'Shipping & Delivery', href: '/pages/shipping', icon: Truck },
        { label: 'Payment Information', href: '/pages/payments', icon: CreditCard },
        { label: 'Privacy Policy', href: '/pages/privacy', icon: FileText },
        { label: 'Terms & Conditions', href: '/pages/terms', icon: FileText },
    ];

    const paymentMethods = [
        {
            name: 'M-Pesa',
            description: 'Instant mobile checkout',
            logo: '/mpesa.png',
            alt: 'M-Pesa Payment',
            icon: null,
        },
        {
            name: 'Payment on Delivery',
            description: 'Pay cash when your order arrives',
            logo: null,
            alt: 'Payment on Delivery',
            icon: Banknote,
        },
    ];

    return (
        <section
            className="bg-white py-4 sm:py-6 border-b border-blue-50"
            aria-label="Why Shop With Us"
        >
            <div className="max-w-8xl mx-auto px-3 sm:px-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-3">
                    <div className="text-center lg:text-left min-w-0">
                        
                        <h2 className="text-lg sm:text-2xl font-bold text-slate-900">
                            Built on <span className="text-blue-950">Trust</span> &amp; Reliability
                        </h2>
                        <p className="text-[12px] sm:text-[13px] text-slate-500 mt-1 max-w-2xl">
                            Shop with confidence at RAZE STORE. Reliable products, transparent policies, secure payment options and customer support you can count on.
                        </p>
                    </div>
                    <div className="flex items-center justify-center lg:justify-end gap-2 shrink-0">
                        <Link
                            href="/pages/products"
                            className="inline-flex items-center justify-center gap-2 bg-blue-950 hover:bg-blue-900 text-white font-bold text-[12px] sm:text-[13px] px-4 py-2 rounded border border-blue-50 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-blue-200"
                        >
                            Start Shopping
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                            href="/support"
                            className="inline-flex items-center justify-center gap-2 bg-white hover:bg-blue-50 text-slate-900 font-medium text-[12px] sm:text-[13px] px-4 py-2 rounded border border-blue-50 hover:border-blue-400 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-blue-200"
                        >
                            Contact Support
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-2">
                    {trustFeatures.map((feature, index) => {
                        const IconComponent = feature.icon;
                        return (
                            <div
                                key={index}
                                className="bg-white border border-blue-50 rounded p-2 flex items-start gap-2 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                            >
                                <div className="w-8 h-8 rounded bg-blue-950 text-white flex items-center justify-center shrink-0">
                                    <IconComponent className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-[12px] font-semibold text-slate-900">
                                        {feature.title}
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        {feature.description}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                    <div className="bg-slate-50 border border-blue-50 rounded p-2 flex items-start gap-2">
                        <div className="w-8 h-8 rounded bg-blue-950 text-white flex items-center justify-center shrink-0">
                            <RotateCcw className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[12px] font-semibold text-slate-900">
                                Returns &amp; Exchanges
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Returns and exchanges are handled in line with our store policy. Please keep your proof of purchase.{' '}
                                <Link
                                    href="/pages/returns"
                                    className="text-blue-950 hover:underline font-medium"
                                >
                                    View Returns Policy
                                </Link>
                            </p>
                        </div>
                    </div>

                    <div className="bg-slate-50 border border-blue-50 rounded p-2">
                        <h3 className="text-[11px] font-semibold text-slate-500 uppercase mb-1.5">
                            Accepted Payment Methods
                        </h3>
                        <div className="flex flex-wrap gap-2">
                            {paymentMethods.map((method, idx) => {
                                const IconComponent = method.icon;
                                return (
                                    <div
                                        key={idx}
                                        className="bg-white border border-blue-50 rounded px-2 py-1.5 flex items-center gap-2 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                                    >
                                        <div className="w-8 h-8 relative rounded overflow-hidden bg-slate-50 flex items-center justify-center shrink-0 border border-blue-50">
                                            {method.logo ? (
                                                <Image
                                                    src={method.logo}
                                                    alt={method.alt}
                                                    fill
                                                    sizes="32px"
                                                    className="object-cover"
                                                />
                                            ) : IconComponent ? (
                                                <IconComponent className="w-4 h-4 text-blue-950" />
                                            ) : null}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[12px] font-semibold text-slate-900">
                                                {method.name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {method.description}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="bg-white border border-blue-50 rounded p-2 mb-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                    {assuranceLinks.map((link) => {
                        const Icon = link.icon;
                        return (
                            <Link
                                key={link.label}
                                href={link.href}
                                className="flex items-center gap-1.5 text-[11px] sm:text-[12px] text-slate-600 hover:text-blue-950 transition-colors py-0.5"
                            >
                                <Icon className="w-3.5 h-3.5 text-blue-950 shrink-0" />
                                <span>{link.label}</span>
                            </Link>
                        );
                    })}
                </div>

                <div className="bg-slate-50 border border-blue-50 rounded p-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] sm:text-[12px] text-slate-600">
                    <span className="font-semibold text-slate-500 uppercase">
                        Need help?
                    </span>
                    <a
                        href={`tel:${CONTACT.phone}`}
                        className="inline-flex items-center gap-1 text-slate-900 hover:text-blue-950 font-medium transition-colors"
                    >
                        <Phone className="w-3.5 h-3.5" />
                        {CONTACT.displayPhone}
                    </a>
                    {CONTACT.whatsapp && (
                        <a
                            href={`https://wa.me/${CONTACT.whatsapp}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-900 hover:text-blue-950 font-medium transition-colors"
                        >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                        </a>
                    )}
                    {CONTACT.email && (
                        <a
                            href={`mailto:${CONTACT.email}`}
                            className="inline-flex items-center gap-1 text-slate-900 hover:text-blue-950 font-medium transition-colors break-all"
                        >
                            <Mail className="w-3.5 h-3.5" />
                            {CONTACT.email}
                        </a>
                    )}
                    <span className="text-slate-500">• {CONTACT.hours}</span>
                    <span className="text-slate-500">
                        Questions? Chat with us or email our support team.
                    </span>
                </div>
            </div>
        </section>
    );
}