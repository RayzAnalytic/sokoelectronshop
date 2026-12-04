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
            className="bg-white py-4 xs:py-5 sm:py-6 border-b border-slate-200"
            aria-label="Why Shop With Us"
        >
            <div className="max-w-7xl mx-auto px-3 xs:px-4 sm:px-6 lg:px-6">
                <div className="text-center max-w-2xl mx-auto mb-2">
                    <span className="inline-flex items-center text-[10px] xs:text-[11px] sm:text-[13px] font-semibold text-white bg-blue-950 border border-blue-950 px-2 xs:px-2.5 py-0.5 xs:py-1 rounded mb-1">
                        Why Shop With Us
                    </span>
                    <h2 className="text-base xs:text-lg sm:text-xl md:text-2xl font-bold text-slate-900">
                        Built on <span className="text-blue-950">Trust</span> &amp; Reliability
                    </h2>
                    <p className="text-[11px] xs:text-[12px] sm:text-[13px] text-slate-500 mt-1">
                        Shop with confidence at RAZE STORE. Enjoy reliable
                        products, transparent policies, secure payment options
                        and customer support you can count on.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 xs:gap-2.5 sm:gap-3 mb-3">
                    {trustFeatures.map((feature, index) => {
                        const IconComponent = feature.icon;
                        return (
                            <div
                                key={index}
                                className="bg-white border border-slate-200 rounded p-2 xs:p-2.5 sm:p-3 hover:border-blue-950 hover:shadow transition-all duration-150 flex flex-col"
                            >
                                <div className="w-7 h-7 xs:w-8 xs:h-8 sm:w-9 sm:h-9 rounded bg-blue-950 text-white flex items-center justify-center mb-1.5 xs:mb-2 sm:mb-2.5">
                                    <IconComponent className="w-3 h-3 xs:w-3.5 xs:h-3.5 sm:w-4 sm:h-4" />
                                </div>
                                <h3 className="text-[11px] xs:text-[12px] sm:text-[13px] font-semibold text-slate-900 mb-0.5 xs:mb-1">
                                    {feature.title}
                                </h3>
                                <p className="text-[10px] xs:text-[11px] sm:text-[13px] text-slate-500">
                                    {feature.description}
                                </p>
                            </div>
                        );
                    })}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded p-2.5 xs:p-3 mb-2 flex items-start gap-2">
                    <div className="w-7 h-7 xs:w-8 xs:h-8 sm:w-9 sm:h-9 rounded bg-blue-950 text-white flex items-center justify-center shrink-0">
                        <RotateCcw className="w-3 h-3 xs:w-3.5 xs:h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] xs:text-[12px] sm:text-[13px] font-semibold text-slate-900">
                            Returns &amp; Exchanges
                        </p>
                        <p className="text-[10px] xs:text-[11px] sm:text-[13px] text-slate-500 mt-0.5">
                            Returns and exchanges are handled in line with our
                            store policy. Please keep your proof of purchase.{' '}
                            <Link
                                href="/pages/returns"
                                className="text-blue-950 hover:underline font-medium"
                            >
                                View Returns Policy
                            </Link>
                        </p>
                    </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded p-2.5 xs:p-3 mb-2">
                    <h3 className="text-[10px] xs:text-[11px] sm:text-[13px] font-semibold text-slate-500 uppercase text-center mb-2 xs:mb-3">
                        Accepted Payment Methods
                    </h3>
                    <div className="flex flex-wrap justify-center gap-2 xs:gap-3">
                        {paymentMethods.map((method, idx) => {
                            const IconComponent = method.icon;
                            return (
                                <div
                                    key={idx}
                                    className="bg-white border border-slate-200 rounded px-2 xs:px-3 py-1.5 xs:py-2 flex items-center gap-2 xs:gap-3 hover:border-blue-950 transition-colors max-w-full"
                                >
                                    <div className="w-7 h-7 xs:w-8 xs:h-8 sm:w-10 sm:h-10 relative rounded overflow-hidden bg-slate-50 flex items-center justify-center shrink-0 border border-slate-200">
                                        {method.logo ? (
                                            <Image
                                                src={method.logo}
                                                alt={method.alt}
                                                fill
                                                sizes="40px"
                                                className="object-cover"
                                            />
                                        ) : IconComponent ? (
                                            <IconComponent className="w-3.5 h-3.5 xs:w-4 xs:h-4 sm:w-5 sm:h-5 text-blue-950" />
                                        ) : null}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] xs:text-[12px] sm:text-[13px] font-semibold text-slate-900 truncate">
                                            {method.name}
                                        </p>
                                        <p className="text-[10px] xs:text-[11px] sm:text-[13px] text-slate-500 truncate">
                                            {method.description}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded p-2.5 xs:p-3 mb-2">
                    <h3 className="text-[10px] xs:text-[11px] sm:text-[13px] font-semibold text-slate-500 uppercase text-center mb-2 xs:mb-3">
                        Customer Assurance
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 xs:gap-2">
                        {assuranceLinks.map((link) => {
                            const Icon = link.icon;
                            return (
                                <Link
                                    key={link.label}
                                    href={link.href}
                                    className="flex items-center gap-1.5 text-[10px] xs:text-[11px] sm:text-[12px] text-slate-600 hover:text-blue-950 transition-colors py-1 px-1.5 rounded hover:bg-slate-50"
                                >
                                    <Icon className="w-3 h-3 xs:w-3.5 xs:h-3.5 text-blue-950 shrink-0" />
                                    <span className="truncate">{link.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 mb-2 text-[10px] xs:text-[11px] sm:text-[12px] text-slate-600">
                    <span className="font-semibold text-slate-500 uppercase">
                        Need help?
                    </span>
                    <a
                        href={`tel:${CONTACT.phone}`}
                        className="inline-flex items-center gap-1 text-slate-900 hover:text-blue-950 font-medium transition-colors"
                    >
                        <Phone className="w-3 h-3 xs:w-3.5 xs:h-3.5" />
                        {CONTACT.displayPhone}
                    </a>
                    {CONTACT.whatsapp && (
                        <a
                            href={`https://wa.me/${CONTACT.whatsapp}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-900 hover:text-blue-950 font-medium transition-colors"
                        >
                            <MessageCircle className="w-3 h-3 xs:w-3.5 xs:h-3.5" />
                            WhatsApp
                        </a>
                    )}
                    {CONTACT.email && (
                        <a
                            href={`mailto:${CONTACT.email}`}
                            className="inline-flex items-center gap-1 text-slate-900 hover:text-blue-950 font-medium transition-colors break-all"
                        >
                            <Mail className="w-3 h-3 xs:w-3.5 xs:h-3.5" />
                            {CONTACT.email}
                        </a>
                    )}
                    <span className="text-slate-500">• {CONTACT.hours}</span>
                </div>

                <div className="flex flex-col xs:flex-row items-stretch xs:items-center justify-center gap-2 xs:gap-3 mb-2">
                    <Link
                        href="/pages/products"
                        className="inline-flex items-center justify-center gap-2 bg-blue-950 hover:bg-blue-900 text-white font-bold text-[11px] xs:text-[12px] sm:text-[13px] px-3 xs:px-4 py-1.5 xs:py-2 rounded transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-blue-950"
                    >
                        Start Shopping
                        <ArrowRight className="w-3 h-3 xs:w-3.5 xs:h-3.5" />
                    </Link>
                    <Link
                        href="/support"
                        className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-900 font-medium text-[11px] xs:text-[12px] sm:text-[13px] px-3 xs:px-4 py-1.5 xs:py-2 rounded border border-slate-200 hover:border-blue-950 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-blue-950"
                    >
                        Contact Support
                    </Link>
                </div>

                <p className="text-[10px] xs:text-[11px] sm:text-[13px] text-slate-500 text-center">
                    Questions? Chat with us or email our support team.
                </p>
            </div>
        </section>
    );
}