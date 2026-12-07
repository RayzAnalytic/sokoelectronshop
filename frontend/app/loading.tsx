'use client'

import StoreSkeleton from '@/components/StoreSkeleton'

export default function Loading() {
    return (
        <div className="fixed inset-0 z-50 bg-white">
            <StoreSkeleton />
        </div>
    )
}