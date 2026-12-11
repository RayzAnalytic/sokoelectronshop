'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Phone,
  Mail,
  MapPin,
  Clock,
  ChevronDown,
  ChevronRight,
  ShoppingBag,
  CreditCard,
  Truck,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Cpu,
  Wrench,
  HelpCircle,
  PackageSearch,
  AlertCircle,
  CheckCircle2,
  Paperclip,
  X,
  Loader2,
  ArrowUpRight,
  MessageSquare,
  FileText,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import {
  accountApi,
  ApiError,
  storeStatusApi,
  supportApi,
  whatsapfloatApi,
  type OrderDetail,
  type OrderListRow,
  type StoreStatus,
  type SupportCategory,
  type SupportEnquirySummary,
  type SupportEnquiryType,
  type WhatsapfloatConfig,
} from '@/lib/api';
import { useAuth } from '@/lib/hooks/use-auth';
import {
  HELP_CENTRE_CATEGORIES,
  ORDER_ISSUE_OPTIONS,
  SUPPORT_CATEGORY_LABELS,
  VERIFIED_STORE_CONTACT,
  WARRANTY_OPTIONS,
} from './supportData';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  ShoppingBag,
  CreditCard,
  Truck,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Cpu,
  Wrench,
  HelpCircle,
};

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];

export default function CustomerSupportClient() {
  const { me, isSignedIn, loading: authLoading } = useAuth();
  const formRef = useRef<HTMLElement>(null);

  const [storeStatus, setStoreStatus] = useState<StoreStatus | null>(null);
  const [waConfig, setWaConfig] = useState<WhatsapfloatConfig | null>(null);

  // Help Centre & FAQs state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('all');
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [activeFaqGroup, setActiveFaqGroup] = useState<string>('all');

  // Authenticated customer order + enquiry state
  const [orders, setOrders] = useState<OrderListRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedOrderRef, setSelectedOrderRef] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [myEnquiries, setMyEnquiries] = useState<SupportEnquirySummary[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(false);

  // Contact Support form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderReference, setOrderReference] = useState('');
  const [enquiryType, setEnquiryType] = useState<SupportEnquiryType>('general');
  const [category, setCategory] = useState<SupportCategory>('orders');
  const [issueSubtype, setIssueSubtype] = useState('');
  const [serialOrImei, setSerialOrImei] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<{
    reference: string;
    message: string;
  } | null>(null);

  // Load verified live store info & WhatsApp config
  useEffect(() => {
    const ctrl = new AbortController();

    storeStatusApi
      .getSafe(ctrl.signal)
      .then(setStoreStatus)
      .catch(() => {});

    whatsapfloatApi
      .config(ctrl.signal)
      .then(setWaConfig)
      .catch(() => setWaConfig(null));

    return () => ctrl.abort();
  }, []);

  // Load signed-in customer's own orders & support enquiries
  useEffect(() => {
    if (!isSignedIn || !me) return;

    const derivedName = `${me.first_name || ''} ${me.last_name || ''}`.trim();
    if (derivedName && !fullName) setFullName(derivedName);
    if (me.email && !email) setEmail(me.email);
    if (me.phone && !phone) setPhone(me.phone);

    const ctrl = new AbortController();
    setOrdersLoading(true);
    setEnquiriesLoading(true);

    accountApi.orders
      .list(ctrl.signal)
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setOrders(list);
        if (list.length > 0 && !selectedOrderRef) {
          setSelectedOrderRef(list[0].reference);
        }
      })
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));

    supportApi
      .myEnquiries(undefined, ctrl.signal)
      .then((rows) => setMyEnquiries(Array.isArray(rows) ? rows : []))
      .catch(() => setMyEnquiries([]))
      .finally(() => setEnquiriesLoading(false));

    return () => ctrl.abort();
  }, [isSignedIn, me]);

  // Fetch full OrderDetail (items, warranty_months, serial/IMEI, tracking) when user selects one of their orders
  useEffect(() => {
    if (!isSignedIn || !selectedOrderRef) {
      setSelectedOrderDetail(null);
      return;
    }

    const ctrl = new AbortController();
    setDetailLoading(true);
    accountApi.orders
      .detail(selectedOrderRef, ctrl.signal)
      .then(setSelectedOrderDetail)
      .catch(() => setSelectedOrderDetail(null))
      .finally(() => setDetailLoading(false));

    return () => ctrl.abort();
  }, [isSignedIn, selectedOrderRef]);

  const shopName = storeStatus?.business_name?.trim() || VERIFIED_STORE_CONTACT.name;
  const contactEmail = storeStatus?.contact_email?.trim() || VERIFIED_STORE_CONTACT.email;
  const contactPhone = storeStatus?.contact_phone?.trim() || VERIFIED_STORE_CONTACT.phoneDisplay;
  const storeAddress = storeStatus?.address?.trim() || VERIFIED_STORE_CONTACT.address;
  const waDigits =
    (waConfig?.phoneNumber || VERIFIED_STORE_CONTACT.whatsappDigits).replace(/\D/g, '');
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    waConfig?.defaultMessage || `Hello ${shopName}, I need customer support assistance.`,
  )}`;

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return HELP_CENTRE_CATEGORIES.filter(
      (cat) => activeCategorySlug === 'all' || cat.slug === activeCategorySlug,
    )
      .map((cat) => {
        if (!q) return cat;
        const catMatches =
          cat.name.toLowerCase().includes(q) ||
          cat.description.toLowerCase().includes(q);
        const items = cat.items.filter(
          (item) =>
            catMatches ||
            item.question.toLowerCase().includes(q) ||
            item.answer.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q),
        );
        return { ...cat, items };
      })
      .filter((cat) => cat.items.length > 0);
  }, [searchQuery, activeCategorySlug]);

  const popularQuestions = useMemo(() => {
    const all = HELP_CENTRE_CATEGORIES.flatMap((cat) =>
      cat.items.map((item) => ({
        ...item,
        categoryName: cat.name,
        categorySlug: cat.slug,
      })),
    );
    const popular = all.filter((i) => i.isPopular);
    return (popular.length > 0 ? popular : all).slice(0, 6);
  }, []);

  const faqGroups = [
    { key: 'all', label: 'All Topics' },
    { key: 'shopping', label: 'Shopping' },
    { key: 'orders', label: 'Orders' },
    { key: 'payments', label: 'Payments' },
    { key: 'delivery', label: 'Delivery' },
    { key: 'returns', label: 'Returns' },
    { key: 'warranty', label: 'Warranty' },
    { key: 'accounts', label: 'Accounts' },
    { key: 'technical', label: 'Technical Support' },
  ];

  const displayedFaqItems = useMemo(() => {
    return HELP_CENTRE_CATEGORIES.filter(
      (cat) => activeFaqGroup === 'all' || cat.faqGroup === activeFaqGroup,
    ).flatMap((cat) =>
      cat.items.map((item) => ({
        ...item,
        categoryName: cat.name,
      })),
    );
  }, [activeFaqGroup]);

  const warrantyEnquiries = useMemo(
    () => myEnquiries.filter((e) => e.enquiry_type === 'warranty_repair'),
    [myEnquiries],
  );

  const toggleFaq = (key: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const prefillSupportForm = (opts: {
    enquiryType: SupportEnquiryType;
    category: SupportCategory;
    subtype?: string;
    orderRef?: string;
    serial?: string;
    subject: string;
  }) => {
    setEnquiryType(opts.enquiryType);
    setCategory(opts.category);
    setIssueSubtype(opts.subtype || '');
    if (opts.orderRef !== undefined) setOrderReference(opts.orderRef);
    if (opts.serial !== undefined) setSerialOrImei(opts.serial);
    setSubject(opts.subject);
    setSubmitSuccess(null);
    setSubmitError(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSubmitError(null);
    if (!file) {
      setAttachment(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setSubmitError('Unsupported attachment format. Please upload JPG, PNG, WEBP, or PDF.');
      e.target.value = '';
      setAttachment(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setSubmitError('Attachment must be 5 MB or smaller.');
      e.target.value = '';
      setAttachment(null);
      return;
    }
    setAttachment(file);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (fullName.trim().length < 2) {
      setSubmitError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 4) {
      setSubmitError('Please enter a brief subject (at least 4 characters).');
      return;
    }
    if (message.trim().length < 15) {
      setSubmitError('Please describe your request in at least 15 characters.');
      return;
    }

    const fd = new FormData();
    fd.append('full_name', fullName.trim());
    fd.append('email', email.trim());
    if (phone.trim()) fd.append('phone', phone.trim());
    if (orderReference.trim()) fd.append('order_reference', orderReference.trim());
    fd.append('enquiry_type', enquiryType);
    fd.append('category', category);
    if (issueSubtype) fd.append('issue_subtype', issueSubtype);
    if (serialOrImei.trim()) fd.append('product_serial_or_imei', serialOrImei.trim());
    fd.append('subject', subject.trim());
    fd.append('message', message.trim());
    if (attachment) fd.append('attachment', attachment);
    fd.append('website', honeypot);

    setSubmitting(true);
    try {
      const res = await supportApi.submitEnquiry(fd);
      setSubmitSuccess({
        reference: res.reference,
        message: res.message || 'Your support request has been submitted.',
      });
      setSubject('');
      setMessage('');
      setIssueSubtype('');
      setSerialOrImei('');
      setAttachment(null);

      if (isSignedIn) {
        supportApi
          .myEnquiries()
          .then((rows) => setMyEnquiries(Array.isArray(rows) ? rows : []))
          .catch(() => {});
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setSubmitError(
            'You have submitted several requests recently. Please wait before trying again or contact us on WhatsApp or phone.',
          );
        } else {
          setSubmitError(err.message || 'Could not submit your request. Please check your inputs.');
        }
      } else {
        setSubmitError('Network error while submitting your request. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      {/* A. Support Landing Section */}
      <section className="bg-[#17213F] text-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 bg-white/10 px-2.5 py-1 rounded mb-3">
              <span>{shopName} Support Centre</span>
              {storeStatus?.status && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Store {storeStatus.status}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Customer Support
            </h1>
            <p className="mt-2.5 text-[14px] sm:text-[15px] text-slate-200 leading-relaxed">
              Get fast assistance with your orders, M-Pesa payments, shipping across Kenya,
              returns, and warranty claims—or reach our Nyeri support team directly.
            </p>
          </div>

          {/* Help Centre Live Search */}
          <div className="mt-6 max-w-2xl">
            <label htmlFor="support-search" className="sr-only">
              Search help articles and FAQs
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="support-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeCategorySlug !== 'all') setActiveCategorySlug('all');
                }}
                placeholder="Search help articles (e.g., M-Pesa, delivery, warranty, return)..."
                className="w-full bg-white text-slate-900 placeholder:text-slate-500 pl-10 pr-10 py-3 rounded-lg text-[14px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-white/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a
              href="#help-centre"
              className="text-[12.5px] font-medium bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-md transition-colors"
            >
              Help Centre
            </a>
            <a
              href="#order-assistance"
              className="text-[12.5px] font-medium bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-md transition-colors"
            >
              Order Assistance
            </a>
            <a
              href="#warranty-repairs"
              className="text-[12.5px] font-medium bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-md transition-colors"
            >
              Warranty &amp; Repairs
            </a>
            <a
              href="#faqs"
              className="text-[12.5px] font-medium bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-md transition-colors"
            >
              FAQs
            </a>
            <a
              href="#contact-support"
              className="text-[12.5px] font-semibold bg-white text-[#17213F] hover:bg-slate-100 px-3.5 py-1.5 rounded-md transition-colors ml-auto sm:ml-2"
            >
              Submit a Support Request
            </a>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* Direct Contact Channels & Popular Topics */}
        <section
          aria-label="Direct contact channels and popular topics"
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-slate-900">
              Direct Contact Channels
            </h2>
            <div className="space-y-3 text-[13px]">
              <a
                href={`mailto:${contactEmail}`}
                className="flex items-start gap-3 p-2.5 rounded-md border border-slate-100 hover:border-slate-300 hover:bg-[#F4F6FA] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#202D5B] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">Email Support</div>
                  <div className="text-slate-600 break-all">{contactEmail}</div>
                </div>
              </a>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 p-2.5 rounded-md border border-slate-100 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors"
              >
                <FaWhatsapp className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">WhatsApp Support</div>
                  <div className="text-slate-600">
                    {waConfig?.displayNumber || contactPhone} ·{' '}
                    {waConfig?.hoursLabel || 'Quick chat assistance'}
                  </div>
                </div>
              </a>

              <a
                href={VERIFIED_STORE_CONTACT.phoneHref}
                className="flex items-start gap-3 p-2.5 rounded-md border border-slate-100 hover:border-slate-300 hover:bg-[#F4F6FA] transition-colors"
              >
                <Phone className="w-4 h-4 text-[#202D5B] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">Telephone Support</div>
                  <div className="text-slate-600">{contactPhone}</div>
                </div>
              </a>

              <div className="flex items-start gap-3 p-2.5 rounded-md bg-[#F4F6FA] border border-slate-100">
                <MapPin className="w-4 h-4 text-[#202D5B] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">Flagship Store</div>
                  <div className="text-slate-600">{storeAddress}</div>
                  <div className="text-[12px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{VERIFIED_STORE_CONTACT.hours}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-[15px] font-semibold text-slate-900">
                  Popular Support Topics
                </h2>
                <Link
                  href="/policies"
                  className="text-[12.5px] font-medium text-[#202D5B] hover:underline inline-flex items-center gap-1"
                >
                  View Store Policies
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {popularQuestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveCategorySlug(item.categorySlug);
                      setOpenFaqIds((prev) => ({ ...prev, [item.id]: true }));
                      document
                        .getElementById('help-centre')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-left p-3 rounded-md border border-slate-200 hover:border-[#202D5B] hover:bg-[#F4F6FA] transition-colors group"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#202D5B] mb-1">
                      {item.categoryName}
                    </div>
                    <div className="text-[13px] font-medium text-slate-900 group-hover:text-[#202D5B] flex items-start justify-between gap-2">
                      <span>{item.question}</span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <span className="text-slate-600">
                Need instant product or delivery help? Open our live support assistant.
              </span>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('raze:open-support'))
                }
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#202D5B] hover:underline"
              >
                <MessageSquare className="w-4 h-4" />
                Open AI &amp; WhatsApp Assistant
              </button>
            </div>
          </div>
        </section>

        {/* B. Searchable Help Centre */}
        <section id="help-centre" className="scroll-mt-24 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Help Centre</h2>
            <p className="text-[13.5px] text-slate-600 mt-1">
              Browse support guides across all 8 store assistance categories.
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Help Centre categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategorySlug === 'all'}
              onClick={() => setActiveCategorySlug('all')}
              className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium border transition-colors ${
                activeCategorySlug === 'all'
                  ? 'bg-[#202D5B] text-white border-[#202D5B]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#202D5B]'
              }`}
            >
              All Categories ({HELP_CENTRE_CATEGORIES.length})
            </button>
            {HELP_CENTRE_CATEGORIES.map((cat) => {
              const active = activeCategorySlug === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategorySlug(cat.slug)}
                  className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium border transition-colors ${
                    active
                      ? 'bg-[#202D5B] text-white border-[#202D5B]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#202D5B]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {filteredCategories.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-2">
              <p className="text-[14px] font-medium text-slate-900">
                No help articles matched &ldquo;{searchQuery}&rdquo;.
              </p>
              <p className="text-[13px] text-slate-600">
                Try another keyword or submit your question directly using the Contact Support form.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategorySlug('all');
                  }}
                  className="text-[13px] font-medium text-[#202D5B] hover:underline"
                >
                  Reset filters
                </button>
                <a
                  href="#contact-support"
                  className="text-[13px] font-semibold text-[#202D5B] hover:underline"
                >
                  Contact Support →
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.iconName] || HelpCircle;
                return (
                  <div
                    key={cat.slug}
                    className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-md bg-[#F4F6FA] border border-slate-200 text-[#202D5B] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-[15px] font-semibold text-slate-900">{cat.name}</h3>
                        <p className="text-[12.5px] text-slate-600 mt-0.5">{cat.description}</p>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                      {cat.items.map((item) => {
                        const expanded = !!openFaqIds[item.id];
                        return (
                          <div key={item.id} className="py-2.5">
                            <button
                              type="button"
                              aria-expanded={expanded}
                              onClick={() => toggleFaq(item.id)}
                              className="w-full flex items-start justify-between gap-2 text-left text-[13.5px] font-medium text-slate-900 hover:text-[#202D5B] py-1"
                            >
                              <span>{item.question}</span>
                              <ChevronDown
                                className={`w-4 h-4 text-slate-500 shrink-0 mt-0.5 transition-transform ${
                                  expanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                            {expanded && (
                              <div className="mt-2 text-[13px] text-slate-600 leading-relaxed space-y-2">
                                <p>{item.answer}</p>
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                  {item.relatedHref && (
                                    <Link
                                      href={item.relatedHref}
                                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#202D5B] hover:underline"
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      {item.relatedLabel || 'Read related policy'}
                                    </Link>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      prefillSupportForm({
                                        enquiryType: 'general',
                                        category:
                                          (cat.faqGroup === 'shopping'
                                            ? 'products'
                                            : cat.faqGroup === 'accounts'
                                              ? 'account'
                                              : cat.faqGroup === 'technical'
                                                ? 'website'
                                                : (cat.faqGroup as SupportCategory)) || 'orders',
                                        subject: `Question: ${item.question.slice(0, 120)}`,
                                      })
                                    }
                                    className="text-[12px] font-medium text-slate-600 hover:text-[#202D5B] underline"
                                  >
                                    Still need help? Ask us
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* D. Order Assistance */}
        <section
          id="order-assistance"
          className="scroll-mt-24 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <PackageSearch className="w-5 h-5 text-[#202D5B]" />
                Order Assistance
              </h2>
              <p className="text-[13.5px] text-slate-600 mt-1">
                Get help with confirmations, pending orders, failed M-Pesa payments, delayed or
                missing deliveries, incorrect items, or damaged parcels.
              </p>
            </div>
            <Link
              href="/pages/account/orders"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#202D5B] hover:underline shrink-0"
            >
              Open Full Order History
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-[#F4F6FA] border border-slate-200 rounded-lg p-4">
            {authLoading || ordersLoading ? (
              <div className="flex items-center gap-2 text-[13px] text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-[#202D5B]" />
                Checking your account orders…
              </div>
            ) : !isSignedIn ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-[13px] text-slate-700">
                  <strong className="text-slate-900">Have an account?</strong> Sign in to view
                  your orders and pre-fill an order reference. Customers can only access their own
                  orders.
                </div>
                <Link
                  href="/auth/login?next=/customer-support#order-assistance"
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[13px] font-semibold shrink-0 transition-colors"
                >
                  Sign In to View Orders
                </Link>
              </div>
            ) : orders.length === 0 ? (
              <div className="text-[13px] text-slate-700">
                No orders found under your account ({me?.email}). If you checked out as a guest, you
                can claim guest orders on{' '}
                <Link href="/pages/account/orders" className="text-[#202D5B] font-semibold underline">
                  My Orders
                </Link>{' '}
                or enter your order reference manually below.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label
                    htmlFor="select-customer-order"
                    className="text-[13px] font-semibold text-slate-900"
                  >
                    Select one of your recent orders ({orders.length})
                  </label>
                  <select
                    id="select-customer-order"
                    value={selectedOrderRef}
                    onChange={(e) => setSelectedOrderRef(e.target.value)}
                    className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-[13px] text-slate-900 focus:outline-none focus:border-[#202D5B]"
                  >
                    {orders.map((ord) => (
                      <option key={ord.id} value={ord.reference}>
                        {ord.reference} · {ord.status} ({ord.payment_status}) · {ord.currency}{' '}
                        {Number(ord.total).toLocaleString('en-KE')}
                      </option>
                    ))}
                  </select>
                </div>

                {detailLoading ? (
                  <div className="flex items-center gap-2 text-[12.5px] text-slate-600">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202D5B]" />
                    Loading order details…
                  </div>
                ) : (
                  selectedOrderDetail && (
                    <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-900">
                          Order {selectedOrderDetail.reference} ·{' '}
                          <span className="uppercase text-[#202D5B]">
                            {selectedOrderDetail.status}
                          </span>
                        </div>
                        <div className="text-slate-600 text-[12px]">
                          Payment: {selectedOrderDetail.payment_method} (
                          {selectedOrderDetail.payment_status.toUpperCase()}) · Delivery:{' '}
                          {selectedOrderDetail.delivery_method}
                          {selectedOrderDetail.tracking_number
                            ? ` · Tracking: ${selectedOrderDetail.tracking_number}`
                            : ''}
                        </div>
                      </div>
                      <Link
                        href={`/pages/account/orders/${encodeURIComponent(selectedOrderDetail.reference)}`}
                        className="text-[12.5px] font-semibold text-[#202D5B] hover:underline shrink-0"
                      >
                        View Full Order →
                      </Link>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ORDER_ISSUE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  prefillSupportForm({
                    enquiryType: 'order_issue',
                    category: opt.category,
                    subtype: opt.id,
                    orderRef: selectedOrderRef || orderReference,
                    subject: `${opt.label}${selectedOrderRef ? ` (${selectedOrderRef})` : ''}`,
                  })
                }
                className="text-left p-3.5 rounded-md border border-slate-200 hover:border-[#202D5B] hover:bg-[#F4F6FA] transition-colors flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="text-[13.5px] font-semibold text-slate-900">{opt.label}</div>
                  <p className="text-[12.5px] text-slate-600 mt-1">{opt.description}</p>
                </div>
                <span className="text-[12px] font-semibold text-[#202D5B]">
                  Report this issue →
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* E. Warranty & Repair Assistance */}
        <section
          id="warranty-repairs"
          className="scroll-mt-24 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#202D5B]" />
                Warranty &amp; Repair Assistance
              </h2>
              <p className="text-[13.5px] text-slate-600 mt-1">
                Report defective products, request warranty or repair assessments, report missing
                accessories, or review your submitted warranty requests.
              </p>
            </div>
            <Link
              href="/policies#warranty"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#202D5B] hover:underline shrink-0"
            >
              Read Warranty Policy
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {WARRANTY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  prefillSupportForm({
                    enquiryType: 'warranty_repair',
                    category: opt.category,
                    subtype: opt.id,
                    orderRef: selectedOrderRef || orderReference,
                    subject: opt.label,
                  })
                }
                className="text-left p-3.5 rounded-md border border-slate-200 hover:border-[#202D5B] hover:bg-[#F4F6FA] transition-colors flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="text-[13.5px] font-semibold text-slate-900">{opt.label}</div>
                  <p className="text-[12.5px] text-slate-600 mt-1">{opt.description}</p>
                </div>
                <span className="text-[12px] font-semibold text-[#202D5B]">
                  Start request →
                </span>
              </button>
            ))}
          </div>

          {/* Real Warranty & Claim Status (No fake tracking) */}
          <div className="bg-[#F4F6FA] border border-slate-200 rounded-lg p-4 space-y-4">
            <h3 className="text-[14.5px] font-semibold text-slate-900">
              Warranty &amp; Claim Status
            </h3>

            {!isSignedIn ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
                <p className="text-slate-700">
                  Sign in to view your ordered items and any submitted warranty or repair requests
                  linked to your account.
                </p>
                <Link
                  href="/auth/login?next=/customer-support#warranty-repairs"
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[13px] font-semibold shrink-0 transition-colors"
                >
                  Sign In to Check Status
                </Link>
              </div>
            ) : detailLoading || enquiriesLoading ? (
              <div className="flex items-center gap-2 text-[13px] text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-[#202D5B]" />
                Checking your order items and warranty requests…
              </div>
            ) : (
              <div className="space-y-4">
                {selectedOrderDetail && selectedOrderDetail.items.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                      Items in Order {selectedOrderDetail.reference}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {selectedOrderDetail.items.map((item, idx) => {
                        const rawItem = item as unknown as Record<string, unknown>;
                        const warrantyMonths =
                          typeof rawItem.warranty_months === 'number'
                            ? rawItem.warranty_months
                            : null;
                        const serial =
                          typeof rawItem.serial_number === 'string'
                            ? rawItem.serial_number
                            : '';
                        const imei =
                          typeof rawItem.imei === 'string' ? rawItem.imei : '';
                        const itemName =
                          typeof rawItem.name === 'string' ? rawItem.name : 'Order item';

                        return (
                          <div
                            key={`${selectedOrderDetail.reference}-${idx}`}
                            className="bg-white border border-slate-200 rounded-md p-3 text-[12.5px] flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-semibold text-slate-900 truncate">
                                {itemName}
                              </div>
                              <div className="text-slate-600">
                                {warrantyMonths !== null
                                  ? warrantyMonths > 0
                                    ? `${warrantyMonths}-month recorded warranty`
                                    : 'No separate warranty recorded'
                                  : 'Check product listing or receipt for warranty period'}
                              </div>
                              {(serial || imei) && (
                                <div className="text-[11.5px] text-slate-500">
                                  {serial ? `S/N: ${serial}` : ''} {imei ? `IMEI: ${imei}` : ''}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                prefillSupportForm({
                                  enquiryType: 'warranty_repair',
                                  category: 'warranty',
                                  subtype: 'warranty_assistance',
                                  orderRef: selectedOrderDetail.reference,
                                  serial: serial || imei || '',
                                  subject: `Warranty / Repair Request: ${itemName}`,
                                })
                              }
                              className="text-[12px] font-semibold text-[#202D5B] hover:underline shrink-0"
                            >
                              Claim →
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {warrantyEnquiries.length > 0 ? (
                  <div className="space-y-2">
                    <div className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                      Your Submitted Warranty &amp; Repair Requests
                    </div>
                    <div className="space-y-2">
                      {warrantyEnquiries.map((c) => (
                        <div
                          key={c.reference}
                          className="bg-white border border-slate-200 rounded-md p-3 text-[12.5px] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{c.reference}</span> —{' '}
                            {c.subject}
                            {c.order_reference ? ` (Order ${c.order_reference})` : ''}
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#202D5B]/10 text-[#202D5B] font-semibold text-[11px]">
                            {c.status_label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[13px] text-slate-600">
                    You have no submitted warranty or repair requests on file yet. Use the options
                    above to submit a claim with your proof of purchase.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* F. Frequently Asked Questions */}
        <section id="faqs" className="scroll-mt-24 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Frequently Asked Questions</h2>
            <p className="text-[13.5px] text-slate-600 mt-1">
              Quick answers organized by shopping, orders, payments, delivery, returns, warranty,
              accounts, and technical support.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {faqGroups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setActiveFaqGroup(g.key)}
                className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium border transition-colors ${
                  activeFaqGroup === g.key
                    ? 'bg-[#202D5B] text-white border-[#202D5B]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#202D5B]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {displayedFaqItems.map((item) => {
              const faqKey = `faq-${item.id}`;
              const expanded = !!openFaqIds[faqKey];
              return (
                <div key={faqKey} className="px-5 py-3.5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => toggleFaq(faqKey)}
                    className="w-full flex items-center justify-between gap-3 text-left text-[14px] font-semibold text-slate-900 hover:text-[#202D5B]"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {expanded && (
                    <div className="mt-2 text-[13.5px] text-slate-600 leading-relaxed space-y-2">
                      <p>{item.answer}</p>
                      {item.relatedHref && (
                        <Link
                          href={item.relatedHref}
                          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#202D5B] hover:underline"
                        >
                          {item.relatedLabel || 'View Policy'}
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* C. Contact Support Enquiry Form */}
        <section
          id="contact-support"
          ref={formRef}
          className="scroll-mt-24 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-6"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold text-slate-900">Contact Support</h2>
            <p className="text-[13.5px] text-slate-600 mt-1">
              Submit your enquiry below and attach receipts, screenshots, or photos if helpful.
            </p>
          </div>

          {submitSuccess && (
            <div
              role="status"
              className="rounded-md bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-[13.5px] text-emerald-900"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Support Request Received — Reference: {submitSuccess.reference}
                </p>
                <p className="mt-0.5 text-emerald-800">{submitSuccess.message}</p>
              </div>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-md bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-[13.5px] text-rose-900"
            >
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>{submitError}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="hidden" aria-hidden="true">
              <label htmlFor="support-website">Website</label>
              <input
                id="support-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="support-fullname"
                  className="block text-[13px] font-medium text-slate-800 mb-1"
                >
                  Full name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="support-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Wanjiku"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="support-email"
                  className="block text-[13px] font-medium text-slate-800 mb-1"
                >
                  Email address <span className="text-rose-600">*</span>
                </label>
                <input
                  id="support-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="support-phone"
                  className="block text-[13px] font-medium text-slate-800 mb-1"
                >
                  Phone number (optional)
                </label>
                <input
                  id="support-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="07XX XXX XXX"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="support-order-ref"
                  className="block text-[13px] font-medium text-slate-800 mb-1"
                >
                  Order number (optional)
                </label>
                <input
                  id="support-order-ref"
                  type="text"
                  value={orderReference}
                  onChange={(e) => setOrderReference(e.target.value)}
                  placeholder="ORD-XXXXXXXXXX"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="support-category"
                  className="block text-[13px] font-medium text-slate-800 mb-1"
                >
                  Support category <span className="text-rose-600">*</span>
                </label>
                <select
                  id="support-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportCategory)}
                  className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
                >
                  {SUPPORT_CATEGORY_LABELS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {enquiryType === 'warranty_repair' && (
              <div>
                <label
                  htmlFor="support-serial"
                  className="block text-[13px] font-medium text-slate-800 mb-1"
                >
                  Device Serial Number or IMEI (if applicable)
                </label>
                <input
                  id="support-serial"
                  type="text"
                  value={serialOrImei}
                  onChange={(e) => setSerialOrImei(e.target.value)}
                  placeholder="Enter serial number or 15-digit IMEI"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="support-subject"
                className="block text-[13px] font-medium text-slate-800 mb-1"
              >
                Subject <span className="text-rose-600">*</span>
              </label>
              <input
                id="support-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of how we can help"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
              />
            </div>

            <div>
              <label
                htmlFor="support-message"
                className="block text-[13px] font-medium text-slate-800 mb-1"
              >
                Detailed message <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="support-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include relevant dates, M-Pesa confirmation details, product name, or description of the issue..."
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/15"
              />
            </div>

            <div>
              <label
                htmlFor="support-attachment"
                className="block text-[13px] font-medium text-slate-800 mb-1"
              >
                Attachment (optional — JPG, PNG, WEBP, or PDF up to 5 MB)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="support-attachment"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-slate-300 bg-[#F4F6FA] hover:bg-slate-200/70 text-[13px] font-medium text-slate-800 cursor-pointer transition-colors"
                >
                  <Paperclip className="w-4 h-4 text-[#202D5B]" />
                  <span>{attachment ? 'Change file' : 'Choose file'}</span>
                </label>
                <input
                  id="support-attachment"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                {attachment && (
                  <span className="inline-flex items-center gap-2 text-[12.5px] text-slate-700 bg-slate-100 px-2.5 py-1 rounded">
                    <span>
                      {attachment.name} ({Math.round(attachment.size / 1024)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label="Remove attachment"
                      className="text-slate-500 hover:text-rose-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-slate-500">
                Your enquiry details are used to respond to your request in line with our{' '}
                <Link href="/policies#privacy" className="text-[#202D5B] underline">
                  Privacy Policy
                </Link>
                .
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#202D5B] hover:bg-[#17213F] disabled:opacity-60 text-white text-[13.5px] font-semibold transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Submitting Request…' : 'Submit Support Request'}
              </button>
            </div>
          </form>

          {isSignedIn && (
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <h3 className="text-[14.5px] font-semibold text-slate-900">
                My Recent Support Enquiries
              </h3>
              {enquiriesLoading ? (
                <div className="flex items-center gap-2 text-[13px] text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading your support history…
                </div>
              ) : myEnquiries.length === 0 ? (
                <p className="text-[13px] text-slate-600">
                  You have not submitted any support requests from this account yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {myEnquiries.slice(0, 8).map((enq) => (
                    <div
                      key={enq.reference}
                      className="p-3 rounded-md border border-slate-200 bg-[#F4F6FA] flex flex-wrap items-center justify-between gap-2 text-[13px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {enq.reference} — {enq.subject}
                        </div>
                        <div className="text-[12px] text-slate-600">
                          {enq.category_label}
                          {enq.order_reference ? ` · Order ${enq.order_reference}` : ''} ·{' '}
                          {new Date(enq.created_at).toLocaleDateString('en-KE')}
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded bg-white border border-slate-200 text-[#202D5B] text-[11.5px] font-semibold">
                        {enq.status_label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
