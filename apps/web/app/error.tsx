"use client"

import { useEffect } from "react"

// Shown under the nav bar when a page can't load, most often because the stats API on Render is
// down or still waking up. Retrying re-fetches the page, which usually works a moment later.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="min-h-[calc(100vh-64px)] bg-paper text-ink flex items-center justify-center px-6">
      <div role="alert" className="max-w-md w-full rounded-2xl border border-line bg-card p-8 text-center">
        <h1 className="text-xl font-semibold tracking-tight">The stats are taking a breather</h1>
        <p className="mt-2 text-sm text-muted leading-relaxed">
          We couldn&apos;t load this page&apos;s data just now. The stats server may be waking up, which can take
          up to a minute.
        </p>
        <button
          onClick={() => retry()}
          className="mt-6 rounded-full bg-cocoa px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-cocoa-dark"
        >
          Try again
        </button>
      </div>
    </main>
  )
}
