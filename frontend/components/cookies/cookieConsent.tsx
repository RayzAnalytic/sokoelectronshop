'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, Cookie, Shield, SlidersHorizontal, X } from 'lucide-react';

export const CONSENT_STORAGE_KEY = 'raze.cookieConsent';
export const CONSENT_COOKIE_NAME = 'raze_cookie_consent';
export const CONSENT_VERSION = '1.0';
export const CONSENT_EXPIRY_DAYS = 180;

export type OptionalCookieCategory = 'functional' | 'analytics' | 'marketing';

export interface CookieConsentState {
  status: 'unset' | 'accepted_all' | 'rejected_optional' | 'customized';
  essential: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  version: string;
  updatedAt: string | null;
  expiresAt: string | null;
}

const DEFAULT_UNSET_CONSENT: CookieConsentState = {
  status: 'unset',
  essential: true,
  functional: false,
  analytics: false,
  marketing: false,
  version: CONSENT_VERSION,
  updatedAt: null,
  expiresAt: null,
};

interface CookieConsentContextValue {
  consent: CookieConsentState;
  mounted: boolean;
  hasResponded: boolean;
  preferencesOpen: boolean;
  openPreferences: () => void;
  closePreferences: () => void;
  acceptAll: () => void;
  rejectOptional: () => void;
  saveCustomPreferences: (prefs: {
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
  }) => void;
  withdrawConsent: () => void;
  hasCategoryConsent: (category: OptionalCookieCategory | 'essential') => boolean;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);
const emptySubscribe = () => () => {};

function readStoredConsent(): CookieConsentState {
  if (typeof window === 'undefined') return DEFAULT_UNSET_CONSENT;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_UNSET_CONSENT;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_UNSET_CONSENT;
    if (parsed.version !== CONSENT_VERSION) return DEFAULT_UNSET_CONSENT;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      return DEFAULT_UNSET_CONSENT;
    }
    return {
      status:
        parsed.status === 'accepted_all' ||
        parsed.status === 'rejected_optional' ||
        parsed.status === 'customized'
          ? parsed.status
          : 'unset',
      essential: true,
      functional: Boolean(parsed.functional),
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      version: parsed.version || CONSENT_VERSION,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : null,
    };
  } catch {
    return DEFAULT_UNSET_CONSENT;
  }
}

function persistConsent(state: CookieConsentState) {
  if (typeof window === 'undefined') return;
  try {
    if (state.status === 'unset') {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      document.cookie = `${CONSENT_COOKIE_NAME}=; path=/; max-age=0; samesite=lax`;
      return;
    }

    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));

    const maxAgeSeconds = CONSENT_EXPIRY_DAYS * 24 * 60 * 60;
    const compact = encodeURIComponent(
      JSON.stringify({
        v: state.version,
        s: state.status,
        f: state.functional ? 1 : 0,
        a: state.analytics ? 1 : 0,
        m: state.marketing ? 1 : 0,
      }),
    );
    const secureFlag = window.location.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${CONSENT_COOKIE_NAME}=${compact}; path=/; max-age=${maxAgeSeconds}; samesite=lax${secureFlag}`;

    // If functional cookies are rejected/disabled, clear non-essential convenience recent-searches
    if (!state.functional) {
      window.localStorage.removeItem('raze.recentSearches');
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function openCookiePreferencesModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('raze:open-cookie-preferences'));
  }
}

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [consent, setConsent] = useState<CookieConsentState>(() => readStoredConsent());
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    setConsent(readStoredConsent());
  }, []);

  useEffect(() => {
    const onOpen = () => setPreferencesOpen(true);
    window.addEventListener('raze:open-cookie-preferences', onOpen);
    return () => window.removeEventListener('raze:open-cookie-preferences', onOpen);
  }, []);

  const buildTimestamped = (
    status: CookieConsentState['status'],
    functional: boolean,
    analytics: boolean,
    marketing: boolean,
  ): CookieConsentState => {
    const now = new Date();
    const exp = new Date(now.getTime() + CONSENT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
    return {
      status,
      essential: true,
      functional,
      analytics,
      marketing,
      version: CONSENT_VERSION,
      updatedAt: now.toISOString(),
      expiresAt: exp.toISOString(),
    };
  };

  const acceptAll = useCallback(() => {
    const next = buildTimestamped('accepted_all', true, true, true);
    setConsent(next);
    persistConsent(next);
    setPreferencesOpen(false);
  }, []);

  const rejectOptional = useCallback(() => {
    const next = buildTimestamped('rejected_optional', false, false, false);
    setConsent(next);
    persistConsent(next);
    setPreferencesOpen(false);
  }, []);

  const saveCustomPreferences = useCallback(
    (prefs: { functional: boolean; analytics: boolean; marketing: boolean }) => {
      const next = buildTimestamped(
        'customized',
        prefs.functional,
        prefs.analytics,
        prefs.marketing,
      );
      setConsent(next);
      persistConsent(next);
      setPreferencesOpen(false);
    },
    [],
  );

  const withdrawConsent = useCallback(() => {
    const next = buildTimestamped('rejected_optional', false, false, false);
    setConsent(next);
    persistConsent(next);
  }, []);

  const hasCategoryConsent = useCallback(
    (category: OptionalCookieCategory | 'essential') => {
      if (category === 'essential') return true;
      if (consent.status === 'unset') return false;
      return Boolean(consent[category]);
    },
    [consent],
  );

  const value: CookieConsentContextValue = {
    consent,
    mounted,
    hasResponded: consent.status !== 'unset',
    preferencesOpen,
    openPreferences: () => setPreferencesOpen(true),
    closePreferences: () => setPreferencesOpen(false),
    acceptAll,
    rejectOptional,
    saveCustomPreferences,
    withdrawConsent,
    hasCategoryConsent,
  };

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
      <CookieConsentBanner />
      <CookiePreferencesModal />
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error('useCookieConsent must be used within CookieConsentProvider');
  }
  return ctx;
}

/**
 * Use this wrapper around any future optional analytics/marketing script
 * so trackers remain completely unmounted until explicit consent is granted.
 */
export function ConsentGate({
  category,
  children,
}: {
  category: OptionalCookieCategory;
  children: React.ReactNode;
}) {
  const { mounted, hasCategoryConsent } = useCookieConsent();
  if (!mounted || !hasCategoryConsent(category)) return null;
  return <>{children}</>;
}

function CookieConsentBanner() {
  const pathname = usePathname();
  const {
    mounted,
    hasResponded,
    preferencesOpen,
    acceptAll,
    rejectOptional,
    openPreferences,
  } = useCookieConsent();

  // Do not interrupt staff inside the /admin or /auth flows
  if (!mounted || hasResponded || preferencesOpen) return null;
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/accept-invite')) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Cookie consent notice"
      className="fixed bottom-0 inset-x-0 z-[85] p-3 sm:p-4 pointer-events-none print:hidden"
    >
      <div className="max-w-5xl mx-auto bg-white border border-slate-300 rounded-lg shadow-2xl p-4 sm:p-5 pointer-events-auto">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-[14px] font-bold text-slate-900">
              <Cookie className="w-4 h-4 text-[#202D5B] shrink-0" />
              <span>We value your privacy</span>
            </div>
            <p className="text-[12.5px] sm:text-[13px] text-slate-600 leading-relaxed">
              We use cookies to provide essential website functionality, improve your shopping
              experience and understand how visitors interact with our website. You can manage your
              preferences at any time.{' '}
              <Link
                href="/cookie-session-policy"
                className="text-[#202D5B] font-medium underline hover:text-[#17213F]"
              >
                Cookie &amp; Session Policy
              </Link>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openPreferences}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-slate-800 text-[12.5px] font-semibold transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Preferences
            </button>
            <button
              type="button"
              onClick={rejectOptional}
              className="px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-[#F4F6FA] text-slate-800 text-[12.5px] font-semibold transition-colors"
            >
              Reject Optional
            </button>
            <button
              type="button"
              onClick={acceptAll}
              className="px-4 py-2 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[12.5px] font-semibold transition-colors"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CookiePreferencesModal() {
  const {
    consent,
    preferencesOpen,
    closePreferences,
    acceptAll,
    rejectOptional,
    saveCustomPreferences,
  } = useCookieConsent();

  // Never preselect optional categories if the user has not responded yet
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (!preferencesOpen) return;
    setFunctional(consent.status === 'unset' ? false : consent.functional);
    setAnalytics(consent.status === 'unset' ? false : consent.analytics);
    setMarketing(consent.status === 'unset' ? false : consent.marketing);
  }, [preferencesOpen, consent]);

  useEffect(() => {
    if (!preferencesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreferences();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [preferencesOpen, closePreferences]);

  if (!preferencesOpen) return null;

  const optionalCategories: {
    key: OptionalCookieCategory;
    title: string;
    description: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }[] = [
    {
      key: 'functional',
      title: 'Functional Cookies & Storage',
      description:
        'Optional convenience features such as remembering your recent product searches and UI dismissal states. Core cart and account functions remain active under Essential.',
      checked: functional,
      onChange: setFunctional,
    },
    {
      key: 'analytics',
      title: 'Analytics Cookies',
      description:
        'Optional measurement tools used to understand page performance and visitor navigation. No third-party analytics trackers are loaded unless you grant consent here.',
      checked: analytics,
      onChange: setAnalytics,
    },
    {
      key: 'marketing',
      title: 'Marketing Cookies',
      description:
        'Optional advertising and campaign measurement cookies, if enabled in the future. Never activated without your explicit opt-in consent.',
      checked: marketing,
      onChange: setMarketing,
    },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 print:hidden">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs"
        onClick={closePreferences}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-modal-title"
        className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F4F6FA]">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#202D5B]" />
            <h2 id="cookie-modal-title" className="text-[16px] font-bold text-slate-900">
              Customize Cookie Preferences
            </h2>
          </div>
          <button
            type="button"
            onClick={closePreferences}
            aria-label="Close cookie preferences"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-[13px]">
          <p className="text-slate-600 leading-relaxed">
            Choose which optional categories you want to allow. Essential cookies and storage
            required for security, login authentication, cart continuity, and checkout cannot be
            disabled.{' '}
            <Link
              href="/cookie-session-policy"
              onClick={closePreferences}
              className="text-[#202D5B] font-medium underline"
            >
              Read full Cookie &amp; Session Policy
            </Link>
          </p>

          {/* Essential Category (Always Active) */}
          <div className="p-4 rounded-md border border-slate-200 bg-[#F4F6FA] flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="font-semibold text-slate-900">Essential Cookies &amp; Storage</div>
              <p className="text-[12.5px] text-slate-600 leading-relaxed">
                Required for website security (CSRF protection), login sessions, shopping cart,
                checkout, and saving your cookie consent choice.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#202D5B]/10 text-[#202D5B] text-[11.5px] font-semibold shrink-0">
              <Check className="w-3.5 h-3.5" />
              Always Active
            </span>
          </div>

          {/* Optional Categories */}
          {optionalCategories.map((cat) => (
            <div
              key={cat.key}
              className="p-4 rounded-md border border-slate-200 bg-white flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <label
                  htmlFor={`cookie-toggle-${cat.key}`}
                  className="font-semibold text-slate-900 cursor-pointer"
                >
                  {cat.title}
                </label>
                <p className="text-[12.5px] text-slate-600 leading-relaxed">
                  {cat.description}
                </p>
              </div>
              <button
                id={`cookie-toggle-${cat.key}`}
                type="button"
                role="switch"
                aria-checked={cat.checked}
                onClick={() => cat.onChange(!cat.checked)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B] ${
                  cat.checked
                    ? 'bg-[#202D5B] border-[#202D5B]'
                    : 'bg-slate-200 border-slate-300'
                }`}
              >
                <span className="sr-only">Toggle {cat.title}</span>
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    cat.checked ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-[#F4F6FA] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={closePreferences}
            className="px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[12.5px] font-semibold"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={rejectOptional}
              className="px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-[12.5px] font-semibold"
            >
              Reject Optional
            </button>
            <button
              type="button"
              onClick={acceptAll}
              className="px-3.5 py-2 rounded-md border border-[#202D5B] text-[#202D5B] bg-white hover:bg-[#202D5B]/5 text-[12.5px] font-semibold"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() =>
                saveCustomPreferences({ functional, analytics, marketing })
              }
              className="px-4 py-2 rounded-md bg-[#202D5B] hover:bg-[#17213F] text-white text-[12.5px] font-semibold"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
