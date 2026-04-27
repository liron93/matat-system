'use client'

import { useState } from 'react'
import type { FaqCategory, FaqItem } from '@/types/database'

function AccordionItem({ item, openId, setOpenId }: {
  item: FaqItem
  openId: string | null
  setOpenId: (id: string | null) => void
}) {
  const isOpen = openId === item.id
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <button
        onClick={() => setOpenId(isOpen ? null : item.id)}
        className="w-full text-right px-5 py-4 flex items-center justify-between gap-3 hover:bg-gray-50 transition-colors"
      >
        <span className="font-semibold text-gray-900 text-sm leading-snug">{item.question}</span>
        <span className={`shrink-0 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}>▼</span>
      </button>
      {isOpen && (
        <div className="px-5 pb-5 border-t border-gray-100">
          <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap pt-4">{item.answer}</p>
        </div>
      )}
    </div>
  )
}

export function FaqAccordion({
  categories,
  items,
}: {
  categories: FaqCategory[]
  items: FaqItem[]
}) {
  const [openId, setOpenId] = useState<string | null>(null)

  const itemsByCategory = (catId: string | null) =>
    items.filter((i) => (i.category_id ?? null) === catId)

  const uncategorized = itemsByCategory(null)
  // If no categories defined, show all items flat
  const hasCategories = categories.length > 0

  if (!hasCategories) {
    return (
      <div className="space-y-2">
        {items.map((item) => (
          <AccordionItem key={item.id} item={item} openId={openId} setOpenId={setOpenId} />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {categories.map((cat) => {
        const catItems = itemsByCategory(cat.id)
        if (catItems.length === 0) return null
        return (
          <div key={cat.id}>
            <h2 className="text-base font-bold text-gray-800 mb-3 pb-2 border-b border-gray-200">{cat.name}</h2>
            <div className="space-y-2">
              {catItems.map((item) => (
                <AccordionItem key={item.id} item={item} openId={openId} setOpenId={setOpenId} />
              ))}
            </div>
          </div>
        )
      })}
      {uncategorized.length > 0 && (
        <div>
          <h2 className="text-base font-bold text-gray-800 mb-3 pb-2 border-b border-gray-200">כללי</h2>
          <div className="space-y-2">
            {uncategorized.map((item) => (
              <AccordionItem key={item.id} item={item} openId={openId} setOpenId={setOpenId} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
