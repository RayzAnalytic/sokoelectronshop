'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { openCookiePreferencesModal } from '@/components/cookies/cookieConsent';
import { categories } from '@/data/categories';
import {
    FaFacebookF,
    FaInstagram,
    FaTiktok,
    FaYoutube,
    FaWhatsapp,
    FaPhoneAlt,
    FaEnvelope,
    FaMapMarkerAlt,
    FaMobileAlt,
    FaMoneyBillWave,
} from 'react-icons/fa';

export default function Footer() {
    const currentYear = new Date().getFullYear();

    const shopLinks = categories.slice(0, 6).map((cat) => ({
        name: cat.name,
        href: cat.href,
    }));

    const supportLinks = [
        { name: 'Customer Support', href: '/customer-support' },
        { name: 'Help Centre & FAQs', href: '/customer-support#help-centre' },
        { name: 'Order Assistance', href: '/customer-support#order-assistance' },
        { name: 'Warranty & Repairs', href: '/customer-support#warranty-repairs' },
        { name: 'Contact Support', href: '/customer-support#contact-support' },
        { name: 'Track Order', href: '/pages/account/orders' },
    ];

    const accountLinks = [
        { name: 'Sign In', href: '/auth/login' },
        { name: 'Register', href: '/auth/register' },
        { name: 'My Profile', href: '/pages/account' },
        { name: 'Order History', href: '/pages/account/orders' },
        { name: 'Wishlist', href: '/pages/account/wishlist' },
    ];

    const legalLinks = [
        { name: 'Terms & Conditions', href: '/terms-and-conditions' },
        { name: 'Policies', href: '/policies' },
        { name: 'Cookie & Session Policy', href: '/cookie-session-policy' },
    ];

    const socialLinks = [
        { name: 'Facebook', href: 'https://facebook.com', icon: FaFacebookF },
        { name: 'Instagram', href: 'https://instagram.com', icon: FaInstagram },
        { name: 'TikTok', href: 'https://tiktok.com', icon: FaTiktok },
        { name: 'YouTube', href: 'https://youtube.com', icon: FaYoutube },
    ];

    const paymentMethods = [
        { name: 'M-Pesa', icon: FaMobileAlt },
        { name: 'Cash on Delivery', icon: FaMoneyBillWave },
    ];

    return (
        <footer className="bg-blue-950 text-slate-300 text-[11px] xs:text-[12px] sm:text-[13px]">
            <div className="h-0.5 bg-white" />

            <div className="max-w-8xl mx-auto px-3 xs:px-3 sm:px-3 lg:px-4 py-4 lg:py-5">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 xs:gap-6 lg:gap-8">
                    <div className="col-span-2 md:col-span-1 space-y-2 xs:space-y-3">
                        <Link
                            href="/"
                            className="flex flex-col items-start shrink-0"
                            aria-label="RAZE STORE Home"
                        >
                            <Image
                                src="/logo.jpeg"
                                alt="RAZE STORE"
                                width={400}
                                height={100}
                                className="h-10 sm:h-12 w-auto object-contain"
                            />
                            <span className="mt-1.5 text-[10px] xs:text-[11px] uppercase text-slate-300 font-semibold">
                                Feel the Quality
                            </span>
                        </Link>

                        <p className="text-slate-300 max-w-xs text-[13px] xs:text-[13px]  ">
                            Premium electronics and technology products, backed by reliable customer support and applicable product warranties. Shop online or visit our flagship store in Nyeri.
                        </p>

                        <div className="space-y-2 pt-1">
                            <p className="flex items-start gap-2 text-[11px] xs:text-[12px]">
                                <FaMapMarkerAlt className="text-slate-400 mt-0.5 shrink-0" />
                                <span>Nyeri, Kenya</span>
                            </p>
                            <a
                                href="tel:+254116103872"
                                className="flex items-center gap-2 text-[11px] xs:text-[12px] hover:text-white transition-colors"
                            >
                                <FaPhoneAlt className="text-slate-400 shrink-0" />
                                <span>0116 103 872</span>
                            </a>
                            <a
                                href="mailto:support@razestore.co.ke"
                                className="flex items-center gap-2 text-[11px] xs:text-[12px] hover:text-white transition-colors break-all"
                            >
                                <FaEnvelope className="text-slate-400 shrink-0" />
                                <span>support@razestore.co.ke</span>
                            </a>
                            <a
                                href="https://wa.me/254116103872"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 text-[11px] xs:text-[12px] hover:text-white transition-colors"
                            >
                                <FaWhatsapp className="text-slate-400 shrink-0" />
                                <span>WhatsApp Support</span>
                            </a>
                        </div>
                    </div>

                    <div>
                        <h3 className="font-semibold text-white uppercase mb-2 text-[11px] xs:text-[12px] ">
                            Shop
                        </h3>
                        <ul className="space-y-2">
                            {shopLinks.map((link) => (
                                <li key={`${link.href}-${link.name}`}>
                                    <Link
                                        href={link.href}
                                        className="text-slate-300 hover:text-white transition-colors inline-block truncate max-w-full"
                                    >
                                        {link.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h3 className="font-semibold text-white uppercase mb-2 text-[11px] xs:text-[12px] ">
                            Customer Support
                        </h3>
                        <ul className="space-y-2">
                            {supportLinks.map((link) => (
                                <li key={`${link.href}-${link.name}`}>
                                    <Link
                                        href={link.href}
                                        className="text-slate-300 hover:text-white transition-colors inline-block truncate max-w-full"
                                    >
                                        {link.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h3 className="font-semibold text-white uppercase mb-2 text-[11px] xs:text-[12px] ">
                            My Account
                        </h3>
                        <ul className="space-y-2">
                            {accountLinks.map((link) => (
                                <li key={`${link.href}-${link.name}`}>
                                    <Link
                                        href={link.href}
                                        className="text-slate-300 hover:text-white transition-colors inline-block truncate max-w-full"
                                    >
                                        {link.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
                        <div className="flex flex-col items-center sm:items-start gap-2">
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                                Follow RAZE STORE
                            </span>
                            <div className="flex items-center gap-3">
                                {socialLinks.map((social) => {
                                    const Icon = social.icon;
                                    return (
                                        <a
                                            key={social.name}
                                            href={social.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={social.name}
                                            className="w-7 h-7 xs:w-8 xs:h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white transition-all"
                                        >
                                            <Icon className="w-3.5 h-3.5" />
                                        </a>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="hidden sm:block h-8 w-px bg-white/10" />

                        <div className="flex flex-col items-center sm:items-start gap-2">
                            <span className="text-[12px] uppercase text-slate-400 font-semibold">
                                We Accept
                            </span>
                            <div className="flex items-center gap-2">
                                {paymentMethods.map((method) => {
                                    const Icon = method.icon;
                                    return (
                                        <div
                                            key={method.name}
                                            className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded px-2 py-1 text-slate-300"
                                            title={method.name}
                                        >
                                            <Icon className="w-3.5 h-3.5" />
                                            <span className="text-[10px] font-medium hidden xs:inline">
                                                {method.name === 'Cash on Delivery' ? 'COD' : method.name}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full md:w-auto justify-center md:justify-end">
                        {legalLinks.map((link) => (
                            <Link
                                key={`${link.href}-${link.name}`}
                                href={link.href}
                                className="text-slate-400 hover:text-white transition-colors text-[11px] xs:text-[12px]"
                            >
                                {link.name}
                            </Link>
                        ))}
                        <button
                            type="button"
                            onClick={openCookiePreferencesModal}
                            className="text-slate-400 hover:text-white transition-colors text-[11px] xs:text-[12px] underline underline-offset-2 cursor-pointer"
                        >
                            Cookie Settings
                        </button>
                    </div>
                </div>

                <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/5">
                    <p className="text-slate-500 text-[10px] xs:text-[11px] text-center sm:text-left">
                        &copy; {currentYear} RAZE STORE. All rights reserved.
                    </p>
                    <p className="text-slate-500 text-[10px] xs:text-[11px] text-center sm:text-right">
                        Secure shopping experience.
                    </p>
                </div>
            </div>
        </footer>
    );
}