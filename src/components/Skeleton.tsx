/**
 * Shared loading skeletons. Rendered by route-level loading.tsx files so a
 * navigation paints instantly instead of appearing frozen while the server
 * fetches data.
 */

export function SkeletonPageHeader() {
  return (
    <div>
      <div className="h-8 w-40 rounded bg-gray-200" />
      <div className="mt-2 h-4 w-56 rounded bg-gray-200" />
    </div>
  )
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-4 h-5 w-1/3 rounded bg-gray-200" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-4 rounded bg-gray-200" style={{ width: `${90 - i * 12}%` }} />
        ))}
      </div>
    </div>
  )
}

export function SkeletonTable({ rows = 6, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex gap-4 border-b border-gray-200 bg-gray-50 px-4 py-3">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-4 flex-1 rounded bg-gray-200" />
        ))}
      </div>
      <div className="divide-y divide-gray-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex gap-4 px-4 py-4">
            {Array.from({ length: cols }).map((_, c) => (
              <div key={c} className="h-4 flex-1 rounded bg-gray-200" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Header + table: the shape of most admin list pages. */
export function SkeletonListPage({ rows = 6, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="animate-pulse space-y-6" dir="rtl">
      <SkeletonPageHeader />
      <SkeletonTable rows={rows} cols={cols} />
    </div>
  )
}

/** Header + stacked cards: the shape of most portal pages. */
export function SkeletonCardsPage({ cards = 3 }: { cards?: number }) {
  return (
    <div className="animate-pulse space-y-6" dir="rtl">
      <SkeletonPageHeader />
      {Array.from({ length: cards }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}
