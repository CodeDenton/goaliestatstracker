// Placeholders shown while a page's data loads. They keep each page's shape, so nothing jumps when
// the real content arrives, and the bar along the top shows something is still happening.

const Bar = ({ className = "" }: { className?: string }) => <div className={`skeleton ${className}`} />

export const LoadingBar = () => (
  <div role="progressbar" aria-label="Loading" className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-transparent">
    <div className="loading-bar h-full w-full bg-cocoa" />
  </div>
)

export const GoalieCardSkeleton = () => (
  <div className="overflow-hidden rounded-2xl border border-line bg-card">
    <div className="flex items-center gap-3.5 border-b border-line-soft bg-paper/60 px-5 py-4">
      <Bar className="h-14 w-14 shrink-0 !rounded-full" />
      <div className="flex-1 space-y-2">
        <Bar className="h-4 w-3/4" />
        <Bar className="h-3 w-1/2" />
        <Bar className="h-3 w-1/3" />
      </div>
    </div>
    <div className="space-y-4 px-5 py-4">
      <div className="space-y-2">
        <Bar className="h-2.5 w-14" />
        <Bar className="h-8 w-24" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-1.5">
            <Bar className="h-2.5 w-10" />
            <Bar className="h-4 w-12" />
          </div>
        ))}
      </div>
      <Bar className="h-3 w-full" />
    </div>
  </div>
)

export const GoalieListSkeleton = () => (
  <main className="min-h-screen bg-paper" aria-busy="true">
    <LoadingBar />
    <div className="mx-auto max-w-7xl px-6 pt-8">
      <div className="rounded-2xl border border-line bg-card/70 p-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-2">
              <Bar className="h-2.5 w-16" />
              <Bar className="h-11 w-full" />
            </div>
          ))}
        </div>
      </div>
      <Bar className="mt-5 mb-5 h-3 w-80" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5 pb-16">
        {Array.from({ length: 8 }, (_, i) => <GoalieCardSkeleton key={i} />)}
      </div>
    </div>
  </main>
)

export const ProfileSkeleton = () => (
  <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 pt-7 pb-20" aria-busy="true">
    <LoadingBar />
    <Bar className="h-7 w-48 !rounded-full" />
    <div className="overflow-hidden rounded-3xl border border-line bg-card">
      <div className="flex items-center gap-6 bg-cocoa-dark/90 px-9 py-9">
        <div className="h-24 w-24 shrink-0 animate-pulse rounded-full bg-white/15" />
        <div className="flex-1 space-y-3">
          <div className="h-3 w-40 animate-pulse rounded bg-white/15" />
          <div className="h-9 w-64 animate-pulse rounded bg-white/20" />
          <div className="h-3 w-52 animate-pulse rounded bg-white/15" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-px bg-line-soft md:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3 bg-card p-5">
            <Bar className="h-2.5 w-16" />
            <Bar className="h-8 w-20" />
            <Bar className="h-2 w-full" />
          </div>
        ))}
      </div>
    </div>
    <div className="rounded-3xl border border-line bg-card p-6">
      <Bar className="h-5 w-40" />
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Bar key={i} className="h-36 w-full !rounded-xl" />)}
      </div>
    </div>
  </main>
)

export const GameCardSkeleton = () => (
  <div className="space-y-4 rounded-2xl border border-line bg-card px-[18px] py-4">
    {Array.from({ length: 2 }, (_, i) => (
      <div key={i} className="flex items-center gap-3">
        <Bar className="h-8 w-8 shrink-0 !rounded-full" />
        <div className="flex-1 space-y-1.5">
          <Bar className="h-4 w-2/3" />
          <Bar className="h-3 w-1/2" />
        </div>
        <Bar className="h-7 w-5" />
      </div>
    ))}
    <div className="flex justify-between border-t border-line-soft pt-3">
      <Bar className="h-3 w-10" />
      <Bar className="h-3 w-20" />
    </div>
  </div>
)

export const GamesSkeleton = () => (
  <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-8 pb-20" aria-busy="true">
    <LoadingBar />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Bar className="h-4 w-56" />
      <Bar className="h-10 w-64" />
    </div>
    <div className="space-y-3.5">
      <Bar className="h-4 w-48" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-3.5">
        {Array.from({ length: 6 }, (_, i) => <GameCardSkeleton key={i} />)}
      </div>
    </div>
  </main>
)

export const GameSkeleton = () => (
  <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-7 pb-20" aria-busy="true">
    <LoadingBar />
    <Bar className="h-7 w-64 !rounded-full" />
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-7">
        <Bar className="h-14 w-40" />
        <Bar className="h-12 w-28" />
        <Bar className="h-14 w-40" />
      </div>
      <Bar className="h-4 w-56" />
    </div>
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Bar className="h-40 w-full !rounded-2xl" />
      <Bar className="h-40 w-full !rounded-2xl" />
    </div>
    <Bar className="h-96 w-full !rounded-2xl" />
  </main>
)
