'use client'

import { useEffect, useState } from 'react'
import StoreSkeleton from '@/components/StoreSkeleton'

export default function SplashScreen() {
    const [fading, setFading] = useState(false)
    const [visible, setVisible] = useState(true)

    useEffect(() => {
        // Keep it brief — just long enough to avoid a white flash.
        const fadeTimer = setTimeout(() => setFading(true), 300)
        const hideTimer = setTimeout(() => setVisible(false), 500)

        return () => {
            clearTimeout(fadeTimer)
            clearTimeout(hideTimer)
        }
    }, [])

    if (!visible) return null

    return (
        <div
            className={`fixed inset-0 z-[999] bg-white transition-opacity duration-300 ${fading ? 'opacity-0' : 'opacity-100'
                }`}
        >
            <StoreSkeleton />
        </div>
    )
}