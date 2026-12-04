'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
    Phone,
    MapPin,
    Navigation,
    Search,
    Clock,
    Maximize2,
    Store,
    ShoppingBag,
    MonitorPlay,
    PackageCheck,
    ShieldCheck,
    Headphones,
    RotateCcw,
    CreditCard,
    Truck,
    Info,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';

const COMPANY = {
    name: 'RAZE STORE',
    logo: '/logo.jpeg',
    tagline: 'Electronics & Technology Retail',
    description:
        'RAZE STORE is an electronics and technology retailer based in Nyeri, Kenya. We serve customers through our online shopping platform and our flagship physical store, offering genuine electronics, expert advice, and dependable after-sales support.',
    categories: [
        'Smartphones & Tablets',
        'Laptops & Computers',
        'Audio & Headphones',
        'TV & Home Entertainment',
        'Accessories & Wearables',
        'Home Appliances',
    ],
};

const STORE = {
    id: 'raze-nyeri',
    name: 'RAZE STORE Nyeri',
    type: 'Flagship Store',
    address: "Batian Building, Gakere Street (Opp. Safaricom / Bhai's Pub)",
    city: 'Nyeri',
    landmarks: "Opposite Safaricom Shop & Bhai's Pub",
    phone: '+254116103872',
    displayPhone: '0116 103 872',
    lat: -0.4215,
    lng: 36.9515,
    hours: 'Mon – Sat: 8:00 AM – 7:00 PM',
    closed: 'Sunday: Closed',
    image: '/raze.png',
};

const CONTACT = {
    phone: '+254116103872',
    displayPhone: '0116 103 872',
    whatsapp: '254116103872' as string | null,
    email: null as string | null,
    website: null as string | null,
    supportHours: 'Mon – Sat: 8:00 AM – 7:00 PM',
};

interface Service {
    icon: LucideIcon;
    title: string;
    description: string;
}

const SERVICES: Service[] = [
    {
        icon: Store,
        title: 'In-Store Shopping',
        description:
            'Browse and buy electronics in person with expert guidance at our Nyeri flagship store.',
    },
    {
        icon: ShoppingBag,
        title: 'Online Shopping',
        description:
            'Order products from our online store and have them delivered or prepared for pickup.',
    },
    {
        icon: MonitorPlay,
        title: 'Product Demonstrations',
        description:
            'Try devices and see hands-on demonstrations at our showroom before you buy.',
    },
    {
        icon: PackageCheck,
        title: 'Same-Day Pickup',
        description:
            'Order online and collect your item from the store the same day, where available.',
    },
    {
        icon: ShieldCheck,
        title: 'Warranty Assistance',
        description:
            'Get help with manufacturer warranty claims and product support.',
    },
    {
        icon: Headphones,
        title: 'After-Sales Support',
        description:
            'Ongoing help with setup, troubleshooting, and product advice after your purchase.',
    },
    {
        icon: RotateCcw,
        title: 'Returns & Exchanges',
        description:
            'Returns and exchanges handled in line with our store policy.',
    },
];

interface Policy {
    icon: LucideIcon;
    title: string;
    description: string;
}

const POLICIES: Policy[] = [
    {
        icon: ShieldCheck,
        title: 'Warranty',
        description:
            'Products are covered by applicable manufacturer warranties. Contact us for warranty assistance.',
    },
    {
        icon: RotateCcw,
        title: 'Returns & Refunds',
        description:
            'Returns and refunds are handled in line with our store policy. Please keep your proof of purchase.',
    },
    {
        icon: CreditCard,
        title: 'Payment Options',
        description:
            'Contact our team for the payment methods accepted online and in store.',
    },
    {
        icon: Truck,
        title: 'Delivery & Pickup',
        description:
            'Shop online for delivery or collect from our Nyeri flagship store. Ask us about delivery coverage.',
    },
    {
        icon: Headphones,
        title: 'Customer Support',
        description:
            'Phone and WhatsApp support available during business hours.',
    },
];

export default function StoreLocator() {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');

    const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const q = searchQuery.trim();
        if (!q) return;
        router.push(`/pages/products?q=${encodeURIComponent(q)}`);
    };

    const fullMapUrl = `https://www.google.com/maps/search/?api=1&query=${STORE.lat},${STORE.lng}`;
    const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${STORE.lat},${STORE.lng}`;

    return (
        <section
            className="relative w-full min-h-screen bg-cover bg-center bg-no-repeat bg-fixed"
            style={{ backgroundImage: `url(${STORE.image})` }}
            aria-label="RAZE STORE Company Profile and Store Location"
        >
            <div
                className="absolute inset-0 bg-gradient-to-b from-blue-950/40 via-blue-950/60 to-blue-950/70"
                aria-hidden="true"
            />

            <div className="relative w-full px-3 sm:px-4 py-3 space-y-2.5 text-white">
                <div className="flex items-center gap-3 flex-wrap">
                    <img
                        src={COMPANY.logo}
                        alt="RAZE STORE logo"
                        className="h-14 w-14 rounded object-cover shrink-0 ring-2 ring-white/60"
                    />
                    <div className="min-w-0">
                        <p className="text-[12px] font-semibold uppercase text-blue-100 tracking-widest leading-none">
                            Company Profile
                        </p>
                        <h1 className="text-2xl sm:text-3xl font-bold drop-shadow-lg leading-tight">
                            {COMPANY.name}
                        </h1>
                        <p className="text-[13px] font-medium text-blue-50 uppercase tracking-wide leading-none">
                            {COMPANY.tagline}
                        </p>
                    </div>
                </div>

                <p className="text-[14px] sm:text-[15px] text-white leading-snug max-w-4xl">
                    {COMPANY.description}
                </p>

                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-white">
                    {COMPANY.categories.map((cat) => (
                        <span key={cat} className="flex items-center gap-1.5">
                            <span className="h-1 w-1 rounded-full bg-blue-100" />
                            {cat}
                        </span>
                    ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <form onSubmit={handleSearch} className="relative flex-1">
                        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-white pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search electronics..."
                            className="w-full bg-transparent border-0 border-b border-white/60 pl-7 pr-2 py-1.5 text-[14px] text-white placeholder:text-white/80 focus:outline-none focus:border-white transition-all"
                        />
                    </form>
                    <a
                        href={`tel:${STORE.phone}`}
                        className="inline-flex items-center justify-center gap-1.5 bg-white text-blue-950 hover:bg-blue-50 font-bold px-4 py-2 rounded-full transition-colors text-[13px] whitespace-nowrap shadow-lg"
                    >
                        <Phone className="h-4 w-4" />
                        {STORE.displayPhone}
                    </a>
                </div>

                <div className="border-t border-white/40 pt-2.5">
                    <div className="flex flex-col md:flex-row gap-3">
                        <div className="md:w-2/5 shrink-0">
                            <div className="relative rounded-lg overflow-hidden shadow-2xl ring-1 ring-white/50">
                                <img
                                    src={STORE.image}
                                    alt={`${STORE.name} storefront`}
                                    className="w-full aspect-[4/3] object-cover"
                                />
                                <span className="absolute top-2 left-2 bg-blue-950 text-white text-[11px] font-bold uppercase px-2 py-0.5 rounded">
                                    {STORE.type}
                                </span>
                            </div>
                        </div>

                        <div className="md:w-3/5 space-y-1">
                            <h2 className="text-xl sm:text-2xl font-bold drop-shadow-lg leading-tight">
                                {STORE.name}
                            </h2>

                            <p className="text-[13px] sm:text-[14px] text-white flex items-start gap-2 leading-tight">
                                <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-blue-100" />
                                <span>
                                    {STORE.address}, {STORE.city}
                                </span>
                            </p>

                            <p className="text-[13px] sm:text-[14px] text-white flex items-start gap-2 leading-tight">
                                <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-100" />
                                <span>Nearby: {STORE.landmarks}</span>
                            </p>

                            <p className="text-[13px] sm:text-[14px] text-white flex items-center gap-2 leading-tight">
                                <Clock className="h-4 w-4 shrink-0 text-blue-100" />
                                <span>{STORE.hours}</span>
                            </p>

                            <p className="text-[13px] sm:text-[14px] text-white flex items-center gap-2 leading-tight">
                                <Clock className="h-4 w-4 shrink-0 text-blue-100" />
                                <span>{STORE.closed}</span>
                            </p>

                            <a
                                href={`tel:${STORE.phone}`}
                                className="text-[13px] sm:text-[14px] text-white hover:text-blue-100 flex items-center gap-2 font-semibold transition-colors leading-tight"
                            >
                                <Phone className="h-4 w-4 shrink-0 text-blue-100" />
                                {STORE.displayPhone}
                            </a>

                            <div className="flex flex-row gap-2 pt-1.5">
                                <a
                                    href={directionsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-1.5 bg-white text-blue-950 hover:bg-blue-50 font-bold py-1.5 px-3 rounded-full transition-colors text-[13px]"
                                >
                                    <Navigation className="h-4 w-4" />
                                    Get Directions
                                </a>
                                <a
                                    href={fullMapUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-1.5 bg-transparent hover:bg-white/15 text-white border border-white/80 font-bold py-1.5 px-3 rounded-full transition-colors text-[13px]"
                                >
                                    <Maximize2 className="h-4 w-4" />
                                    Full Map
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border-t border-white/40 pt-2.5">
                    <h2 className="text-lg sm:text-xl font-bold drop-shadow-lg mb-1.5 leading-tight">
                        Our Services
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5">
                        {SERVICES.map((s) => {
                            const Icon = s.icon;
                            return (
                                <div key={s.title} className="flex items-start gap-2">
                                    <Icon className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <h3 className="text-[13px] sm:text-[14px] font-semibold leading-tight">
                                            {s.title}
                                        </h3>
                                        <p className="text-[12px] sm:text-[13px] text-white leading-tight">
                                            {s.description}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="border-t border-white/40 pt-2.5">
                    <h2 className="text-lg sm:text-xl font-bold drop-shadow-lg mb-1.5 leading-tight">
                        Contact &amp; Customer Support
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1.5">
                        <a
                            href={`tel:${CONTACT.phone}`}
                            className="flex items-start gap-2 group"
                        >
                            <Phone className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold uppercase text-blue-100 tracking-wide leading-none">
                                    Phone
                                </p>
                                <p className="text-[13px] sm:text-[14px] font-semibold group-hover:text-blue-100 leading-tight">
                                    {CONTACT.displayPhone}
                                </p>
                            </div>
                        </a>

                        {CONTACT.whatsapp && (
                            <a
                                href={`https://wa.me/${CONTACT.whatsapp}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-start gap-2 group"
                            >
                                <FaWhatsapp className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-semibold uppercase text-blue-100 tracking-wide leading-none">
                                        WhatsApp
                                    </p>
                                    <p className="text-[13px] sm:text-[14px] font-semibold group-hover:text-blue-100 leading-tight">
                                        Chat with us
                                    </p>
                                </div>
                            </a>
                        )}

                        <a
                            href={fullMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-start gap-2 group"
                        >
                            <MapPin className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold uppercase text-blue-100 tracking-wide leading-none">
                                    Visit Us
                                </p>
                                <p className="text-[13px] sm:text-[14px] font-semibold group-hover:text-blue-100 leading-tight">
                                    {STORE.address}, {STORE.city}
                                </p>
                            </div>
                        </a>

                        <div className="flex items-start gap-2">
                            <Clock className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold uppercase text-blue-100 tracking-wide leading-none">
                                    Support Hours
                                </p>
                                <p className="text-[13px] sm:text-[14px] font-semibold leading-tight">
                                    {CONTACT.supportHours}
                                </p>
                            </div>
                        </div>

                        {CONTACT.email && (
                            <a
                                href={`mailto:${CONTACT.email}`}
                                className="flex items-start gap-2 group"
                            >
                                <Info className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-semibold uppercase text-blue-100 tracking-wide leading-none">
                                        Email
                                    </p>
                                    <p className="text-[13px] sm:text-[14px] font-semibold group-hover:text-blue-100 leading-tight">
                                        {CONTACT.email}
                                    </p>
                                </div>
                            </a>
                        )}
                    </div>
                </div>

                <div className="border-t border-white/40 pt-2.5">
                    <h2 className="text-lg sm:text-xl font-bold drop-shadow-lg mb-1.5 leading-tight">
                        Business Information &amp; Policies
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5">
                        {POLICIES.map((p) => {
                            const Icon = p.icon;
                            return (
                                <div key={p.title} className="flex items-start gap-2">
                                    <Icon className="h-4 w-4 text-blue-100 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <h3 className="text-[13px] sm:text-[14px] font-semibold leading-tight">
                                            {p.title}
                                        </h3>
                                        <p className="text-[12px] sm:text-[13px] text-white leading-tight">
                                            {p.description}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}