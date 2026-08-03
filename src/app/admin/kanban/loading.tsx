export default function Loading() {
  return (
    <div className="animate-pulse" dir="rtl">
      <div className="mb-5">
        <div className="h-8 w-40 rounded bg-gray-200" />
        <div className="mt-2 h-4 w-64 rounded bg-gray-200" />
      </div>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {Array.from({ length: 8 }).map((_, col) => (
          <div key={col} className="w-64 shrink-0 rounded-2xl bg-gray-100 p-3">
            <div className="mb-3 h-4 w-24 rounded bg-gray-200" />
            <div className="space-y-2">
              {Array.from({ length: 3 - (col % 3) }).map((_, card) => (
                <div key={card} className="rounded-xl border border-gray-200 bg-white p-3">
                  <div className="h-4 w-3/4 rounded bg-gray-200" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-gray-200" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
