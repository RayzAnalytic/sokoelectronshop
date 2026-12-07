'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { X, Tag, ArrowRight, Check, Copy } from 'lucide-react'
import { newsletterApi } from '@/lib/api'

const STORAGE_KEY = 'raze-welcome-popup'

export default function WelcomePopup() {
    const pathname = usePathname()
    const [open, setOpen] = useState(false)
    const [email, setEmail] = useState('')
    const [claimed, setClaimed] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText('RAZE10')
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        } catch {
            // Clipboard unavailable
        }
    }

    const isExcluded =
        pathname === '/cart' ||
        pathname?.startsWith('/checkout') ||
        pathname?.startsWith('/account') ||
        pathname?.startsWith('/pages/cart') ||
        pathname?.startsWith('/pages/checkout') ||
        pathname?.startsWith('/pages/account') ||
        pathname?.startsWith('/admin') ||
        pathname?.startsWith('/auth')

    // Show once per visitor, after a short delay
    useEffect(() => {
        if (isExcluded) return
        if (typeof window === 'undefined') return
        if (localStorage.getItem(STORAGE_KEY)) return

        const t = setTimeout(() => setOpen(true), 1500)
        return () => clearTimeout(t)
    }, [isExcluded])

    // Escape to close + lock background scroll while open
    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') dismiss()
        }
        document.addEventListener('keydown', onKey)
        document.body.style.overflow = 'hidden'
        return () => {
            document.removeEventListener('keydown', onKey)
            document.body.style.overflow = ''
        }
    }, [open])

    function dismiss() {
        setOpen(false)
        localStorage.setItem(STORAGE_KEY, 'dismissed')
    }

    async function handleClaim(e: React.FormEvent) {
        e.preventDefault()
        const trimmed = email.trim()
        if (!trimmed || !trimmed.includes('@') || submitting) return

        setSubmitting(true)
        setError(null)
        try {
            await newsletterApi.subscribe({ email: trimmed, source: 'Footer Popup' })
            setClaimed(true)
            localStorage.setItem(STORAGE_KEY, 'claimed')
        } catch (err: unknown) {
            const msg =
                err instanceof Error && err.message
                    ? err.message
                    : 'Could not subscribe right now. Please try again.'
            setError(msg)
        } finally {
            setSubmitting(false)
        }
    }

    if (!open || isExcluded) return null

    return (
        <div
            className="fixed inset-0 z-[999] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={dismiss}
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-title"
        >
            <div
                className="relative w-full bg-white rounded-t-lg sm:max-w-md sm:rounded-lg shadow-xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close */}
                <button
                    onClick={dismiss}
                    aria-label="Close"
                    className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                >
                    <X className="w-4 h-4" />
                </button>

                <div className="px-6 pt-8 pb-6 sm:px-8 sm:py-8 text-center">
                    {/* Icon */}
                    <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-950 flex items-center justify-center mx-auto">
                        <Tag className="w-6 h-6" />
                    </div>

                    {/* Heading + copy */}
                    <h2
                        id="welcome-title"
                        className="text-[20px] font-semibold text-slate-900 mt-4"
                    >
                        New arrivals + 10% off
                    </h2>
                    <p className="text-[14px] text-slate-500 mt-1.5 max-w-sm mx-auto">
                        Latest phones, TVs &amp; laptops — plus 10% off your first order when you join.
                    </p>

                    {/* Form / claimed state */}
                    {!claimed ? (
                        <form onSubmit={handleClaim} className="mt-6 space-y-2">
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="your@email.com"
                                disabled={submitting}
                                className="w-full border border-slate-200 rounded px-4 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-950/20 focus:border-blue-950 transition-colors disabled:opacity-60"
                            />
                            {error && (
                                <p className="text-[12px] text-red-600 text-left">
                                    {error}
                                </p>
                            )}
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-5 py-2.5 rounded text-[13px] transition-colors disabled:opacity-60"
                            >
                                {submitting ? 'Claiming...' : 'Claim discount'}
                                {!submitting && <ArrowRight className="w-3.5 h-3.5" />}
                            </button>
                        </form>
                    ) : (
                        <div className="mt-6 space-y-2">
                            <div className="flex items-center justify-center gap-1.5 text-green-600 text-[13px] font-medium">
                                <Check className="w-3.5 h-3.5" />
                                Your code is ready — apply at checkout
                            </div>
                            <div className="flex items-center justify-between rounded border border-dashed border-blue-950 bg-blue-50 px-4 py-2.5">
                                <span className="text-[15px] font-mono font-semibold text-blue-950 tracking-widest">
                                    RAZE10
                                </span>
                                <button
                                    type="button"
                                    onClick={handleCopy}
                                    className="inline-flex items-center gap-1 rounded bg-white border border-blue-200 px-2.5 py-1 text-[12px] font-medium text-blue-950 hover:bg-blue-100 transition-colors"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copied ? 'Copied!' : 'Copy'}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Secondary action */}
                    <Link
                        href="/pages/products/newarrivals"
                        onClick={dismiss}
                        className="mt-6 inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-4 py-2 rounded text-[13px] transition-colors"
                    >
                        Shop new arrivals
                    </Link>

                    {/* Easy dismiss */}
                    <button
                        onClick={dismiss}
                        className="block mx-auto mt-4 text-[12px] text-slate-400 hover:text-slate-600 transition-colors"
                    >
                        {claimed ? 'Continue shopping' : "No thanks, I'll browse"}
                    </button>
                </div>
            </div>
        </div>
    )
}
