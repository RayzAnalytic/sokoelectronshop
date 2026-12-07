'use client'

export default function StoreSkeleton() {
    return (
        <div className="min-h-screen w-full overflow-y-auto bg-white">
            {/* ---------- Top bar ---------- */}
            <header className="sticky top-0 z-10 border-b border-gray-100 bg-white">
                <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
                    <div className="h-6 w-36 animate-pulse rounded bg-gray-200" />
                    <nav className="ml-8 hidden items-center gap-6 md:flex">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-4 w-16 animate-pulse rounded bg-gray-100" />
                        ))}
                    </nav>
                    <div className="ml-auto flex items-center gap-3">
                        <div className="hidden h-9 w-56 animate-pulse rounded-full bg-gray-100 sm:block" />
                        <div className="h-9 w-9 animate-pulse rounded-full bg-gray-200" />
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
                {/* ---------- Hero ---------- */}
                <section className="mt-6 flex h-56 w-full animate-pulse items-end rounded-2xl bg-gray-100 p-6 sm:h-72">
                    <div className="space-y-3">
                        <div className="h-6 w-48 rounded bg-gray-200" />
                        <div className="h-4 w-64 rounded bg-gray-200/80" />
                        <div className="h-10 w-32 rounded-lg bg-gray-200" />
                    </div>
                </section>

                {/* ---------- Category chips ---------- */}
                <div className="mt-8 flex gap-3 overflow-hidden">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div
                            key={i}
                            className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-gray-100"
                        />
                    ))}
                </div>

                {/* ---------- Section title ---------- */}
                <div className="mt-10 flex items-center justify-between">
                    <div className="h-6 w-40 animate-pulse rounded bg-gray-200" />
                    <div className="h-4 w-20 animate-pulse rounded bg-gray-100" />
                </div>

                {/* ---------- Product grid ---------- */}
                <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="rounded-xl border border-gray-100 p-3">
                            {/* image placeholder — fixed aspect ratio, no layout shift */}
                            <div className="aspect-square w-full animate-pulse rounded-lg bg-gray-100" />
                            {/* title lines */}
                            <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-gray-200" />
                            <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-gray-100" />
                            {/* price + button */}
                            <div className="mt-3 flex items-center justify-between">
                                <div className="h-5 w-16 animate-pulse rounded bg-gray-200" />
                                <div className="h-8 w-8 animate-pulse rounded-lg bg-gray-100" />
                            </div>
                        </div>
                    ))}
                </div>
            </main>
        </div>
    )
}