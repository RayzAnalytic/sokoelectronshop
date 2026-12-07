"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  MapPin,
  Phone,
  Search,
  User,
  Heart,
  ShoppingBag,
  Menu,
  X,
  Truck,
  HelpCircle,
  Clock,
  Loader2,
  ArrowUpRight,
} from "lucide-react";
import { useCart } from "@/lib/store/cart";
import { useWishlist } from "@/lib/store/wishlist";
import {
  api,
  catalogApi,
  subscribeAuth,
  type CatalogProduct,
  type Me,
} from "@/lib/api";

const RECENT_SEARCHES_KEY = "raze.recentSearches";
const MAX_RECENT_SEARCHES = 5;
const emptySubscribe = () => () => {};

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isAuthed, setIsAuthed] = useState(false);
  const [user, setUser] = useState<Me | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<CatalogProduct[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, MAX_RECENT_SEARCHES);
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const rawCartCount = useCart((s) => s.itemCount());
  const rawWishlistCount = useWishlist((s) => s.itemCount());
  const cartCount = mounted ? rawCartCount : 0;
  const wishlistCount = mounted ? rawWishlistCount : 0;

  const navLinks = [
    { name: "Shop All", href: "/pages/products" },
    { name: "New Arrivals", href: "/pages/products/newarrivals" },
    { name: "Best Sellers", href: "/pages/products/bestsellingproducts" },
    { name: "Special Deals", href: "/pages/products/specialdeals", hot: true },
    { name: "Categories", href: "/pages/categories" },
  ];

  useEffect(() => {
    return subscribeAuth((authed) => {
      setIsAuthed(authed);
      if (!authed) {
        setUser(null);
      } else {
        api
          .me()
          .then((me) => setUser(me))
          .catch(() => setUser(null));
      }
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchFocused(false);
        setMobileMenuOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;

    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setSuggestLoading(true);
      catalogApi.products
        .list({ search: q, page: 1, page_size: 5 }, ctrl.signal)
        .then((res) => {
          if (!ctrl.signal.aborted) {
            setSuggestions(res.results || []);
          }
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setSuggestions([]);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setSuggestLoading(false);
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [searchQuery]);

  const handleSearchInputChange = (val: string) => {
    setSearchQuery(val);
    if (val.trim().length < 2) {
      setSuggestions([]);
      setSuggestLoading(false);
    }
  };

  const saveRecentSearch = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    const next = [
      cleaned,
      ...recentSearches.filter((t) => t.toLowerCase() !== cleaned.toLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES);
    setRecentSearches(next);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const navigateToSearch = (term: string) => {
    const q = term.trim();
    if (!q) return;
    saveRecentSearch(q);
    setSearchFocused(false);
    setMobileMenuOpen(false);
    router.push(`/pages/products?q=${encodeURIComponent(q)}`);
  };

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    navigateToSearch(searchQuery);
  };

  const openSupport = () => {
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("raze:open-support"));
    }
  };

  const isNavActive = (href: string) => {
    if (!pathname) return false;
    if (href === "/pages/products") {
      return pathname === "/pages/products" || pathname === "/pages/products/";
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  const accountHref =
    isAuthed && (user?.role === "OWNER" || user?.role === "STAFF")
      ? "/admin"
      : isAuthed
        ? "/pages/account"
        : "/auth/login";

  const accountLabel = isAuthed
    ? user?.first_name?.trim() || "Account"
    : "Sign In";

  const activeSuggestions = searchQuery.trim().length >= 2 ? suggestions : [];
  const showDropdown =
    searchFocused &&
    (searchQuery.trim().length >= 2 || recentSearches.length > 0);

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 w-full">
      <div className="bg-[#17213F] text-white text-[11px] sm:text-[12px] py-1.5 px-2 sm:px-4 lg:px-6">
        <div className="max-w-8xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/pages/map"
            className="flex items-center gap-1.5 hover:text-slate-200 transition-colors shrink min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded"
          >
            <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
            <span className="truncate">
              RAZE STORE
              <span className="hidden sm:inline text-slate-300"> | Feel the Quality — Nyeri &amp; Nationwide Delivery</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 xs:gap-3 sm:gap-x-4 shrink-0">
            <a
              href="tel:+254116103872"
              className="flex items-center gap-1.5 hover:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded"
            >
              <Phone className="w-3.5 h-3.5 text-white shrink-0" />
              <span className="hidden sm:inline">0116 103 872</span>
              <span className="sm:hidden">Call</span>
            </a>

            <span className="w-px h-3 bg-white/30 shrink-0" />

            <Link
              href="/pages/account/orders"
              className="hover:text-slate-200 transition-colors whitespace-nowrap text-[11px] sm:text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded"
            >
              Track Order
            </Link>
          </div>
        </div>
      </div>

      <nav className="max-w-8xl mx-auto px-2 sm:px-4 lg:px-6 w-full bg-white" aria-label="Main navigation">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-4 lg:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 rounded text-slate-900 hover:text-[#202D5B] hover:bg-[#F4F6FA] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B]"
              aria-label="Toggle mobile menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link
              href="/"
              className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B] rounded"
              aria-label="RAZE STORE — Home"
            >
              <Image
                src="/logo.jpeg"
                alt="RAZE STORE"
                width={400}
                height={100}
                priority
                className="h-8 sm:h-10 w-auto object-contain"
              />
            </Link>

            <div className="hidden lg:flex lg:items-center lg:gap-1">
              {navLinks.map((cat) => {
                const active = isNavActive(cat.href);
                return (
                  <Link
                    key={cat.name}
                    href={cat.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[13.5px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B] ${
                      active
                        ? "bg-[#202D5B]/10 text-[#202D5B] font-semibold"
                        : cat.hot
                          ? "text-[#202D5B] hover:bg-[#F4F6FA]"
                          : "text-slate-700 hover:text-[#202D5B] hover:bg-[#F4F6FA]"
                    }`}
                  >
                    {cat.hot && <span className="w-1.5 h-1.5 rounded-full bg-[#202D5B]" />}
                    {cat.name}
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={openSupport}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded text-[13.5px] font-medium text-slate-700 hover:text-[#202D5B] hover:bg-[#F4F6FA] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B]"
              >
                Support
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 flex-1 md:flex-initial justify-end">
            <div ref={searchBoxRef} className="hidden md:block relative flex-1 max-w-sm lg:w-[290px] xl:w-[360px]">
              <form onSubmit={handleSearch} className="relative flex items-center">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  placeholder="Search phones, laptops, model #..."
                  aria-label="Search products"
                  className="w-full pl-9 pr-9 py-2 text-[13px] bg-[#F4F6FA] border border-slate-200 rounded-full text-slate-900 placeholder-[#64748B] focus:outline-none focus:bg-white focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/20 transition-all"
                />
                {suggestLoading ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#202D5B] animate-spin absolute right-3" />
                ) : (
                  searchQuery && (
                    <button
                      type="button"
                      onClick={() => handleSearchInputChange("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </form>

              {showDropdown && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden z-[70]">
                  {searchQuery.trim().length >= 2 ? (
                    <div className="divide-y divide-slate-100">
                      {suggestLoading && activeSuggestions.length === 0 ? (
                        <div className="px-3.5 py-3 text-[12px] text-[#64748B] flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202D5B]" />
                          Searching catalog...
                        </div>
                      ) : activeSuggestions.length > 0 ? (
                        <>
                          {activeSuggestions.map((item) => (
                            <Link
                              key={item.id}
                              href={`/pages/products?open=${item.id}`}
                              onClick={() => {
                                saveRecentSearch(item.name);
                                setSearchFocused(false);
                              }}
                              className="flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F6FA] transition-colors"
                            >
                              <img
                                src={item.images?.[0] ?? "/placeholder.jpeg"}
                                alt={item.name}
                                className="w-9 h-9 rounded object-contain bg-white border border-slate-200 shrink-0 p-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[12.5px] font-medium text-slate-900 truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-[#64748B] truncate">
                                  {item.brand} · KES {Number(item.price).toLocaleString("en-KE")}
                                </p>
                              </div>
                              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </Link>
                          ))}
                          <button
                            type="button"
                            onClick={() => navigateToSearch(searchQuery)}
                            className="w-full text-left px-3.5 py-2 text-[12px] font-semibold text-[#202D5B] bg-[#F4F6FA] hover:bg-slate-200/70 transition-colors"
                          >
                            View all results for &ldquo;{searchQuery.trim()}&rdquo; →
                          </button>
                        </>
                      ) : (
                        <div className="px-3.5 py-3 text-[12px] text-[#64748B]">
                          No quick matches. Press Enter to search all products.
                        </div>
                      )}
                    </div>
                  ) : (
                    recentSearches.length > 0 && (
                      <div className="p-2">
                        <div className="flex items-center justify-between px-2 py-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                            Recent searches
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setRecentSearches([]);
                              try {
                                window.localStorage.removeItem(RECENT_SEARCHES_KEY);
                              } catch {
                                // ignore
                              }
                            }}
                            className="text-[11px] text-[#202D5B] hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => navigateToSearch(term)}
                            className="w-full flex items-center gap-2 px-2 py-1.5 text-[12.5px] text-slate-700 hover:bg-[#F4F6FA] hover:text-[#202D5B] rounded text-left"
                          >
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{term}</span>
                          </button>
                        ))}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            <Link
              href={accountHref}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 sm:px-2.5 text-[13px] font-medium text-slate-900 hover:text-[#202D5B] rounded hover:bg-[#F4F6FA] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B]"
              aria-label={accountLabel}
            >
              <User className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline truncate max-w-[90px]">{accountLabel}</span>
            </Link>

            <Link
              href="/pages/account/wishlist"
              className="relative min-h-[44px] min-w-[44px] p-2 text-slate-900 hover:text-[#202D5B] rounded hover:bg-[#F4F6FA] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B]"
              aria-label={`Wishlist (${wishlistCount})`}
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1 bg-[#202D5B] text-white font-bold text-[10px] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center shadow">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/pages/cart"
              className="relative min-h-[44px] min-w-[44px] p-2 text-slate-900 hover:text-[#202D5B] rounded hover:bg-[#F4F6FA] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B]"
              aria-label={`Shopping Cart (${cartCount})`}
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1 bg-[#202D5B] text-white font-bold text-[10px] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center shadow">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        <form onSubmit={handleSearch} className="md:hidden pb-2.5 relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchInputChange(e.target.value)}
            placeholder="Search phones, laptops, model #..."
            aria-label="Search products"
            className="w-full pl-9 pr-9 py-2 text-[13px] bg-[#F4F6FA] border border-slate-200 rounded-full text-slate-900 placeholder-[#64748B] focus:outline-none focus:bg-white focus:border-[#202D5B] focus:ring-2 focus:ring-[#202D5B]/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => handleSearchInputChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1.5 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>
      </nav>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[96px] z-40">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile menu"
            className="relative bg-white border-t border-slate-200 shadow-xl px-3 py-3 space-y-2 max-h-[calc(100vh-96px)] overflow-y-auto"
          >
            <div className="space-y-1">
              {navLinks.map((cat) => {
                const active = isNavActive(cat.href);
                return (
                  <Link
                    key={cat.name}
                    href={cat.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2 px-3 min-h-[44px] text-[14px] font-medium rounded transition-colors ${
                      active
                        ? "bg-[#202D5B]/10 text-[#202D5B] font-semibold"
                        : cat.hot
                          ? "text-[#202D5B] hover:bg-[#F4F6FA]"
                          : "text-slate-900 hover:bg-[#F4F6FA] hover:text-[#202D5B]"
                    }`}
                  >
                    {cat.hot && <span className="w-1.5 h-1.5 rounded-full bg-[#202D5B]" />}
                    {cat.name}
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={openSupport}
                className="w-full flex items-center gap-2 px-3 min-h-[44px] text-[14px] font-medium text-slate-900 hover:bg-[#F4F6FA] hover:text-[#202D5B] rounded transition-colors text-left"
              >
                <HelpCircle className="w-4 h-4 text-[#202D5B]" />
                <span>Support</span>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-1">
              <Link
                href={accountHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 min-h-[44px] text-[14px] font-medium text-slate-900 hover:bg-[#F4F6FA] hover:text-[#202D5B] rounded"
              >
                <User className="w-4 h-4 text-[#202D5B]" />
                <span>{isAuthed ? "My Account" : "Sign In / Register"}</span>
              </Link>

              <Link
                href="/pages/account/orders"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 min-h-[44px] text-[14px] font-medium text-slate-900 hover:bg-[#F4F6FA] hover:text-[#202D5B] rounded"
              >
                <Truck className="w-4 h-4 text-[#202D5B]" />
                <span>Track Order</span>
              </Link>

              <Link
                href="/pages/map"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 min-h-[44px] text-[14px] font-medium text-slate-900 hover:bg-[#F4F6FA] hover:text-[#202D5B] rounded"
              >
                <MapPin className="w-4 h-4 text-[#202D5B]" />
                <span>Store Location (Nyeri)</span>
              </Link>
            </div>

            <div className="pt-2 border-t border-slate-200 px-3 py-2">
              <a
                href="tel:+254116103872"
                className="flex items-center gap-2 text-[13px] font-medium text-[#202D5B]"
              >
                <Phone className="w-4 h-4" />
                <span>Call Support: 0116 103 872</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
