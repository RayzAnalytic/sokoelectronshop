'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Cookie,
  Lock,
  Printer,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { storeStatusApi, type StoreStatus } from '@/lib/api';
import { VERIFIED_STORE_CONTACT } from '@/components/support/supportData';
import {
  CONSENT_COOKIE_NAME,
  CONSENT_EXPIRY_DAYS,
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  useCookieConsent,
} from '@/components/cookies/cookieConsent';

const POLICY_META = {
  version: '1.0',
  lastUpdated: '11 December 2026',
};

const NAV_SECTIONS = [
  { id: 'introduction', label: 'A. Introduction' },
  { id: 'essential-cookies', label: 'B. Essential Cookies & Storage' },
  { id: 'session-cookies', label: 'C. Session Cookies' },
  { id: 'persistent-cookies', label: 'D. Persistent Cookies' },
  { id: 'analytics-cookies', label: 'E. Analytics Cookies' },
  { id: 'marketing-cookies', label: 'F. Marketing Cookies' },
  { id: 'third-party', label: 'G. Third-Party Services' },
  { id: 'cookie-preferences', label: 'H. Cookie Preferences' },
  { id: 'session-management', label: 'I. Session Management Policy' },
];

export default function CookieSessionClient() {
  const [storeStatus, setStoreStatus] = useState<StoreStatus | null>(null);
  const [activeId, setActiveId] = useState('introduction');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const {
    consent,
    mounted,
    hasResponded,
    openPreferences,
    acceptAll,
    rejectOptional,
    withdrawConsent,
  } = useCookieConsent();

  useEffect(() => {
    const ctrl = new AbortController();
    storeStatusApi
      .getSafe(ctrl.signal)
      .then(setStoreStatus)
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  const storeName = storeStatus?.business_name?.trim() || VERIFIED_STORE_CONTACT.name;
  const storeEmail = storeStatus?.contact_email?.trim() || VERIFIED_STORE_CONTACT.email;

  useEffect(() => {
    const elements = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-120px 0px -60% 0px', threshold: 0.05 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const actualTechnologies = useMemo(
    () => [
      {
        name: 'sessionid',
        type: 'Essential Cookie (Django)',
        purpose: 'Maintains server-side session continuity and CSRF/admin session state.',
        duration: '7 days (SESSION_COOKIE_AGE = 604800s); HttpOnly, SameSite=Lax.',
      },
      {
        name: 'csrftoken',
        type: 'Essential Cookie (Django)',
        purpose: 'Protects state-changing API requests against Cross-Site Request Forgery.',
        duration: 'Django CSRF cookie lifetime; SameSite=Lax.',
      },
      {
        name: 'rt_staff',
        type: 'Essential Cookie (Next.js Staff Gate)',
        purpose: 'Signals authenticated staff access to /admin routes in Next.js middleware.',
        duration: '24 hours (max-age=86400); SameSite=Lax.',
      },
      {
        name: `${CONSENT_COOKIE_NAME} & ${CONSENT_STORAGE_KEY}`,
        type: 'Essential Preference Record',
        purpose: 'Stores your cookie consent choices, timestamp, and policy version.',
        duration: `${CONSENT_EXPIRY_DAYS} days (unless withdrawn earlier).`,
      },
      {
        name: 'myshop.access & myshop.refresh',
        type: 'Essential Browser Storage (localStorage)',
        purpose: 'Stores JWT access and rotating refresh tokens when you sign in.',
        duration: 'Access token: 60 minutes; Refresh token: 14 days (cleared on logout).',
      },
      {
        name: 'Cart, Wishlist & Checkout Storage',
        type: 'Essential Browser Storage (localStorage / sessionStorage)',
        purpose: 'Keeps shopping cart items, wishlist items, and active checkout form draft across reloads.',
        duration: 'Session-scoped (sessionStorage) or persistent until cleared.',
      },
      {
        name: 'raze.recentSearches & UI states',
        type: 'Optional Functional Storage',
        purpose: 'Remembers your recent product searches in the search bar.',
        duration: 'Persistent until cleared (automatically cleared if Optional is rejected).',
      },
    ],
    [],
  );

  return (
    <div className="w-full">
      {/* Header Banner */}
      <section className="bg-[#17213F] text-white border-b border-slate-200 print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-300">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 bg-white/10 px-2.5 py-1 rounded mb-3 print:hidden">
                <Cookie className="w-3.5 h-3.5" />
                <span>Transparency &amp; Session Security</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Cookie &amp; Session Policy
              </h1>
              <p className="mt-2 text-[14px] sm:text-[15px] text-slate-200 leading-relaxed print:text-slate-700">
                Clear details on the actual cookies, browser storage, and authentication sessions
                used by {storeName}, along with direct controls to manage your cookie consent.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-300 print:text-slate-600">
                <span>Policy Version {POLICY_META.version}</span>
                <span>·</span>
                <span>Last updated: {POLICY_META.lastUpdated}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
              <button
                type="button"
                onClick={openPreferences}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white text-[#17213F] hover:bg-slate-100 text-[12.5px] font-semibold transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Manage Cookie Preferences
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-[12.5px] font-medium transition-colors"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8">
        {/* Mobile Collapsible Navigation */}
        <div className="lg:hidden mb-6 bg-white border border-slate-200 rounded-lg overflow-hidden print:hidden">
          <button
            type="button"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-[13.5px] font-semibold text-slate-900"
          >
            <span>Jump to Section</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                mobileNavOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {mobileNavOpen && (
            <nav className="border-t border-slate-100 px-3 py-2 space-y-1">
              {NAV_SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  onClick={() => setMobileNavOpen(false)}
                  className={`block px-2.5 py-1.5 rounded text-[13px] ${
                    activeId === s.id
                      ? 'bg-[#202D5B]/10 text-[#202D5B] font-semibold'
                      : 'text-slate-700 hover:bg-[#F4F6FA]'
                  }`}
                >
                  {s.label}
                </a>
              ))}
            </nav>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Sticky Sidebar */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-32 print:hidden">
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5 px-2">
                  Contents
                </div>
                <nav aria-label="Cookie & Session sections" className="space-y-1">
                  {NAV_SECTIONS.map((s) => (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      aria-current={activeId === s.id ? 'location' : undefined}
                      className={`block px-2.5 py-1.5 rounded text-[12.5px] transition-colors ${
                        activeId === s.id
                          ? 'bg-[#202D5B] text-white font-semibold'
                          : 'text-slate-700 hover:bg-[#F4F6FA] hover:text-[#202D5B]'
                      }`}
                    >
                      {s.label}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="pt-3 border-t border-slate-100 px-2">
                <button
                  type="button"
                  onClick={openPreferences}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[12.5px] font-semibold transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Cookie Settings
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <article className="lg:col-span-8 xl:col-span-9 space-y-6">
            {/* Live Consent Status Panel */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4 print:hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-bold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#202D5B]" />
                    Your Current Cookie Consent Status
                  </h2>
                  <p className="text-[13px] text-slate-600 mt-1">
                    {!mounted
                      ? 'Checking saved preferences…'
                      : !hasResponded
                        ? 'No optional consent recorded yet. Optional categories remain disabled until you choose.'
                        : `Status: ${consent.status.replace('_', ' ').toUpperCase()} · Version ${consent.version}${
                            consent.updatedAt
                              ? ` · Updated ${new Date(consent.updatedAt).toLocaleString('en-KE')}`
                              : ''
                          }`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openPreferences}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-slate-800 text-[12.5px] font-semibold"
                  >
                    Customize
                  </button>
                  <button
                    type="button"
                    onClick={acceptAll}
                    className="px-3 py-1.5 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[12.5px] font-semibold"
                  >
                    Accept All
                  </button>
                  <button
                    type="button"
                    onClick={rejectOptional}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-slate-800 text-[12.5px] font-semibold"
                  >
                    Reject Optional
                  </button>
                  {hasResponded && (
                    <button
                      type="button"
                      onClick={withdrawConsent}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[12.5px] font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Withdraw Optional
                    </button>
                  )}
                </div>
              </div>

              {mounted && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
                  <div className="p-2.5 rounded bg-[#F4F6FA] border border-slate-200">
                    <div className="font-semibold text-slate-900">Essential</div>
                    <div className="text-emerald-700 font-medium">Always Active</div>
                  </div>
                  <div className="p-2.5 rounded bg-[#F4F6FA] border border-slate-200">
                    <div className="font-semibold text-slate-900">Functional</div>
                    <div className={consent.functional ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                      {consent.functional ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[#F4F6FA] border border-slate-200">
                    <div className="font-semibold text-slate-900">Analytics</div>
                    <div className={consent.analytics ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                      {consent.analytics ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[#F4F6FA] border border-slate-200">
                    <div className="font-semibold text-slate-900">Marketing</div>
                    <div className={consent.marketing ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                      {consent.marketing ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Policy Document Body */}
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
              <div className="p-5 sm:p-7 bg-[#F4F6FA]/70 rounded-t-lg text-[12.5px] text-slate-600 leading-relaxed">
                <strong className="text-slate-900">Transparency &amp; Kenya ODPC Notice:</strong>{' '}
                This policy documents only the cookies, browser storage, and session mechanisms
                actually observed in {storeName}&rsquo;s Next.js and Django codebase, aligned with
                Kenya&rsquo;s Data Protection Act, 2019 and Office of the Data Protection
                Commissioner (ODPC) guidance. Formal compliance review by legal/data protection
                counsel is recommended before relying on this document as compliance certification.
              </div>

              <section id="introduction" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">A. Introduction</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  Cookies are small text files stored in your browser by websites you visit. Modern
                  web applications also use browser storage (such as <code>localStorage</code> and{' '}
                  <code>sessionStorage</code>) for similar functions like preserving your shopping
                  cart or keeping you signed in.
                </p>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  {storeName} uses essential cookies and storage strictly needed to operate secure
                  authentication, shopping cart, and checkout features. Any optional non-essential
                  categories require your affirmative choice via our Cookie Consent Manager and can
                  be changed or withdrawn at any time.
                </p>
              </section>

              <section id="essential-cookies" className="p-5 sm:p-7 scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">
                  B. Essential Cookies &amp; Browser Storage
                </h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  Essential cookies and storage are strictly necessary for core storefront security
                  and shopping operations (login, CSRF protection, cart items, checkout, and saving
                  your consent selection). They cannot be disabled through the preference manager.
                </p>

                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left text-[12.5px] border-collapse">
                    <thead className="bg-[#F4F6FA] text-slate-800 border-b border-slate-200">
                      <tr>
                        <th className="p-3 font-semibold">Name / Key</th>
                        <th className="p-3 font-semibold">Category</th>
                        <th className="p-3 font-semibold">Purpose</th>
                        <th className="p-3 font-semibold">Duration / Attributes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {actualTechnologies.map((item) => (
                        <tr key={item.name}>
                          <td className="p-3 font-mono text-[11.5px] text-slate-900 align-top">
                            {item.name}
                          </td>
                          <td className="p-3 align-top">{item.type}</td>
                          <td className="p-3 align-top">{item.purpose}</td>
                          <td className="p-3 align-top">{item.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section id="session-cookies" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">C. Session Cookies &amp; Storage</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  Temporary browser storage (<code>sessionStorage</code>) holds your active checkout
                  form draft, pending registration verification state, and post-checkout order
                  confirmation reference for the life of your browser tab. When you close the tab,
                  <code>sessionStorage</code> is automatically cleared by your browser.
                </p>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  On the server side, Django&rsquo;s <code>sessionid</code> cookie uses{' '}
                  <code>HttpOnly</code> and <code>SameSite=Lax</code> (plus <code>Secure</code> over
                  HTTPS in production) so scripts cannot read raw session identifiers.
                </p>
              </section>

              <section id="persistent-cookies" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">D. Persistent Cookies &amp; Storage</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  Certain cookies and browser storage items persist across browser restarts up to
                  their configured expiration:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] text-slate-700 leading-relaxed">
                  <li>
                    Django <code>sessionid</code>: configured for <strong>7 days</strong>{' '}
                    (<code>SESSION_COOKIE_AGE = 604800</code>, <code>SESSION_EXPIRE_AT_BROWSER_CLOSE = False</code>).
                  </li>
                  <li>
                    JWT Refresh Token (<code>myshop.refresh</code>): configured for{' '}
                    <strong>14 days</strong> with token rotation enabled.
                  </li>
                  <li>
                    Staff route gate cookie (<code>rt_staff</code>): expires after{' '}
                    <strong>24 hours</strong> (<code>max-age=86400</code>).
                  </li>
                  <li>
                    Cookie consent record (<code>{CONSENT_COOKIE_NAME}</code> /{' '}
                    <code>{CONSENT_STORAGE_KEY}</code>): stored for{' '}
                    <strong>{CONSENT_EXPIRY_DAYS} days</strong> (version {CONSENT_VERSION}) unless
                    you withdraw or reset it sooner.
                  </li>
                </ul>
              </section>

              <section id="analytics-cookies" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">E. Analytics Cookies</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  An inspection of our storefront codebase confirms that{' '}
                  <strong>
                    no third-party client-side analytics scripts (such as Google Analytics) are
                    currently installed
                  </strong>
                  . Our Django backend includes an internal server-side{' '}
                  <code>PageViewMiddleware</code> for aggregate store traffic reporting without
                  injecting third-party advertising trackers.
                </p>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  If optional client-side analytics tools are enabled in the future, they are gated
                  behind our <code>ConsentGate</code> so they remain completely blocked until you
                  explicitly enable <strong>Analytics Cookies</strong>.
                </p>
              </section>

              <section id="marketing-cookies" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">F. Marketing Cookies</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  Our storefront does <strong>not</strong> currently load Meta/Facebook Pixels,
                  TikTok Pixels, or third-party retargeting advertising cookies. While our staff
                  admin dashboard provides integrations for social/WhatsApp store management, no
                  marketing tracking pixels run on customer storefront pages unless explicitly
                  integrated and consented to under <strong>Marketing Cookies</strong>.
                </p>
              </section>

              <section id="third-party" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">G. Third-Party Services</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  When you choose to use external features—such as Google Sign-In, opening WhatsApp
                  support links, viewing Google Maps directions, or paying via Safaricom M-Pesa—those
                  third parties operate under their own privacy and cookie policies.
                </p>
              </section>

              <section id="cookie-preferences" className="p-5 sm:p-7 scroll-mt-28 space-y-3">
                <h2 className="text-lg font-bold text-slate-900">H. Cookie Preferences</h2>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  You can accept all cookies, reject optional categories, customize individual
                  optional categories, or withdraw previous consent at any time using the{' '}
                  <strong>Cookie Settings</strong> link in the website footer or the controls at the
                  top of this page. You may also clear cookies and site data directly in your
                  browser settings.
                </p>
                <div className="pt-1 print:hidden">
                  <button
                    type="button"
                    onClick={openPreferences}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[13px] font-semibold transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Open Cookie Preference Manager
                  </button>
                </div>
              </section>

              <section id="session-management" className="p-5 sm:p-7 scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-[#202D5B]" />
                  I. Session Management Policy
                </h2>
                <div className="space-y-2.5 text-[14px] text-slate-700 leading-relaxed">
                  <p>
                    <strong>Login sessions &amp; authentication:</strong> Customer and staff logins
                    use Django REST Framework SimpleJWT with Bearer access tokens (60-minute
                    lifetime) and rotating refresh tokens (14-day lifetime), alongside Django
                    session/CSRF protections where applicable.
                  </p>
                  <p>
                    <strong>Session expiration &amp; inactivity:</strong> Access tokens expire
                    automatically after 60 minutes, and refresh tokens expire after 14 days without
                    renewal. Django server sessions expire after 7 days. Admin security settings
                    also track login events (IP address, device label, timestamp) and allow staff
                    session revocation.
                  </p>
                  <p>
                    <strong>Logout &amp; session termination:</strong> Signing out clears your
                    client authentication tokens (<code>myshop.access</code>,{' '}
                    <code>myshop.refresh</code>) and removes the staff gate cookie (
                    <code>rt_staff</code>) where applicable. We recommend always signing out when
                    using shared or public devices.
                  </p>
                  <p>
                    <strong>Shopping cart continuity:</strong> Guest cart items are stored locally
                    in your browser so items remain available while browsing, and signed-in
                    customers can sync/merge cart items with their account cart at checkout.
                  </p>
                  <p>
                    <strong>Security note:</strong> Our authentication architecture currently stores
                    JWT tokens in <code>localStorage</code> for cross-origin Vercel/Render API
                    compatibility; we maintain strict input handling, HTTPS transport, and CSRF
                    checks to protect sessions, and recommend keeping your browser up to date.
                  </p>
                </div>

                <div className="pt-2 text-[13px] text-slate-600">
                  For privacy or session security questions, contact{' '}
                  <strong className="text-slate-900">{storeEmail}</strong> or visit{' '}
                  <Link href="/customer-support" className="text-[#202D5B] font-medium underline">
                    Customer Support
                  </Link>
                  .
                </div>
              </section>
            </div>

            <div className="flex justify-end print:hidden">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-[12.5px] font-semibold text-slate-800"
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
