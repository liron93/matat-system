'use client'

import { useState, useRef, useEffect, type ReactNode } from 'react'

const STORAGE_KEY = 'reports_block_order'
const DEFAULT_ORDER = ['employees', 'stages', 'clients', 'summary']

interface Block {
  id: string
  node: ReactNode
}

export function ReportsDragGrid({ blocks }: { blocks: Block[] }) {
  const [order, setOrder] = useState<string[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_ORDER
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed: string[] = JSON.parse(saved)
        // validate — all ids must still exist
        if (DEFAULT_ORDER.every((id) => parsed.includes(id))) return parsed
      }
    } catch {}
    return DEFAULT_ORDER
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(order))
  }, [order])

  const dragId = useRef<string | null>(null)
  const dragOverId = useRef<string | null>(null)

  function handleDragStart(id: string) {
    dragId.current = id
  }

  function handleDragOver(e: React.DragEvent, id: string) {
    e.preventDefault()
    dragOverId.current = id
  }

  function handleDrop() {
    const from = dragId.current
    const to = dragOverId.current
    if (!from || !to || from === to) return

    setOrder((prev) => {
      const next = [...prev]
      const fromIdx = next.indexOf(from)
      const toIdx = next.indexOf(to)
      next.splice(fromIdx, 1)
      next.splice(toIdx, 0, from)
      return next
    })

    dragId.current = null
    dragOverId.current = null
  }

  const blockMap = new Map(blocks.map((b) => [b.id, b.node]))

  return (
    <div className="space-y-4">
      {order.map((id) => (
        <div
          key={id}
          draggable
          onDragStart={() => handleDragStart(id)}
          onDragOver={(e) => handleDragOver(e, id)}
          onDrop={handleDrop}
          className="group relative cursor-grab active:cursor-grabbing"
        >
          {/* drag handle */}
          <div className="absolute -top-0 end-0 z-10 flex items-center gap-1 rounded-bl-xl rounded-tr-2xl border border-gray-200 bg-white px-2 py-1 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
            <svg className="h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="9" cy="5" r="1.5" />
              <circle cx="15" cy="5" r="1.5" />
              <circle cx="9" cy="12" r="1.5" />
              <circle cx="15" cy="12" r="1.5" />
              <circle cx="9" cy="19" r="1.5" />
              <circle cx="15" cy="19" r="1.5" />
            </svg>
            <span className="text-xs text-gray-400">גרור להזזה</span>
          </div>

          {blockMap.get(id)}
        </div>
      ))}
    </div>
  )
}
