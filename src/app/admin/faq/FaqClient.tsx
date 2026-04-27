'use client'

import { useState, useTransition } from 'react'
import {
  addFaqItem, updateFaqItem, deleteFaqItem, moveFaqItem,
  addFaqCategory, updateFaqCategory, deleteFaqCategory, moveFaqCategory,
} from '@/app/actions/faq'
import type { FaqCategory, FaqItem } from '@/types/database'

// ── Item row ──────────────────────────────────────────────────

function FaqItemRow({
  item, isFirst, isLast, categories,
}: {
  item: FaqItem
  isFirst: boolean
  isLast: boolean
  categories: FaqCategory[]
}) {
  const [editing, setEditing] = useState(false)
  const [question, setQuestion] = useState(item.question)
  const [answer, setAnswer] = useState(item.answer)
  const [categoryId, setCategoryId] = useState(item.category_id ?? '')
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      await updateFaqItem(item.id, question, answer, categoryId || null)
      setSaved(true)
      setTimeout(() => { setSaved(false); setEditing(false) }, 1500)
    })
  }

  function handleDelete() {
    if (!confirm('למחוק את השאלה?')) return
    startTransition(async () => { await deleteFaqItem(item.id) })
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      {editing ? (
        <div className="space-y-3">
          <input value={question} onChange={(e) => setQuestion(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none" />
          <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={4}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none resize-none" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none">
            <option value="">ללא קטגוריה</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={isPending}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {isPending ? 'שומר...' : saved ? '✓ נשמר' : 'שמור'}
            </button>
            <button onClick={() => setEditing(false)}
              className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">ביטול</button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div className="flex flex-col gap-1">
            <button onClick={() => startTransition(() => moveFaqItem(item.id, 'up'))} disabled={isFirst || isPending}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs">▲</button>
            <button onClick={() => startTransition(() => moveFaqItem(item.id, 'down'))} disabled={isLast || isPending}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs">▼</button>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 text-sm">{item.question}</p>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed whitespace-pre-wrap">{item.answer}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setEditing(true)}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium">ערוך</button>
            <button onClick={handleDelete} disabled={isPending}
              className="text-xs text-red-400 hover:text-red-600">מחק</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Add item form ─────────────────────────────────────────────

function AddItemForm({
  defaultCategoryId,
  onDone,
}: {
  defaultCategoryId: string
  onDone: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleAdd(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await addFaqItem(formData)
      if (result.error) setError(result.error)
      else onDone()
    })
  }

  return (
    <form action={handleAdd} className="bg-white rounded-xl border border-blue-200 p-4 space-y-3 mt-2">
      <input name="question" required autoFocus placeholder="שאלה..."
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none" />
      <textarea name="answer" required rows={3} placeholder="תשובה..."
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none resize-none" />
      <input type="hidden" name="category_id" value={defaultCategoryId} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={isPending}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
          {isPending ? 'מוסיף...' : 'הוסף שאלה'}
        </button>
        <button type="button" onClick={onDone}
          className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">ביטול</button>
      </div>
    </form>
  )
}

// ── Category section ──────────────────────────────────────────

function CategorySection({
  category,
  items,
  categories,
  isFirst,
  isLast,
}: {
  category: FaqCategory | null
  items: FaqItem[]
  categories: FaqCategory[]
  isFirst: boolean
  isLast: boolean
}) {
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState(category?.name ?? '')
  const [showAddItem, setShowAddItem] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleRenameCategory() {
    if (!category) return
    startTransition(async () => {
      await updateFaqCategory(category.id, nameInput)
      setEditingName(false)
    })
  }

  function handleDeleteCategory() {
    if (!category) return
    if (!confirm(`למחוק את הקטגוריה "${category.name}"? השאלות יועברו ל"ללא קטגוריה".`)) return
    startTransition(async () => { await deleteFaqCategory(category.id) })
  }

  return (
    <div className="space-y-2">
      {/* Category header */}
      <div className="flex items-center gap-2">
        {category ? (
          <>
            <div className="flex flex-col gap-0.5">
              <button onClick={() => startTransition(() => moveFaqCategory(category.id, 'up'))} disabled={isFirst || isPending}
                className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs leading-none">▲</button>
              <button onClick={() => startTransition(() => moveFaqCategory(category.id, 'down'))} disabled={isLast || isPending}
                className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs leading-none">▼</button>
            </div>
            {editingName ? (
              <div className="flex items-center gap-2 flex-1">
                <input value={nameInput} onChange={(e) => setNameInput(e.target.value)}
                  className="rounded-lg border border-gray-300 px-2 py-1 text-sm font-semibold focus:border-blue-500 focus:outline-none" />
                <button onClick={handleRenameCategory} disabled={isPending}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium">שמור</button>
                <button onClick={() => { setEditingName(false); setNameInput(category.name) }}
                  className="text-xs text-gray-500 hover:text-gray-700">ביטול</button>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-1">
                <h3 className="font-semibold text-gray-800 text-base">{category.name}</h3>
                <span className="text-xs text-gray-400">({items.length})</span>
                <button onClick={() => setEditingName(true)}
                  className="text-xs text-gray-400 hover:text-blue-600">✏️</button>
                <button onClick={handleDeleteCategory} disabled={isPending}
                  className="text-xs text-gray-400 hover:text-red-600">🗑</button>
              </div>
            )}
          </>
        ) : (
          <h3 className="font-semibold text-gray-500 text-sm">ללא קטגוריה</h3>
        )}
      </div>

      {/* Items */}
      <div className="space-y-2 pr-4">
        {items.map((item, idx) => (
          <FaqItemRow
            key={item.id}
            item={item}
            isFirst={idx === 0}
            isLast={idx === items.length - 1}
            categories={categories}
          />
        ))}
        {items.length === 0 && !showAddItem && (
          <p className="text-xs text-gray-400 py-1">אין שאלות בקטגוריה זו</p>
        )}
        {showAddItem ? (
          <AddItemForm
            defaultCategoryId={category?.id ?? ''}
            onDone={() => setShowAddItem(false)}
          />
        ) : (
          <button onClick={() => setShowAddItem(true)}
            className="text-xs text-blue-600 hover:text-blue-800 font-medium">
            + הוסף שאלה
          </button>
        )}
      </div>
    </div>
  )
}

// ── Root client component ─────────────────────────────────────

export function FaqClient({ categories, items }: { categories: FaqCategory[]; items: FaqItem[] }) {
  const [newCatName, setNewCatName] = useState('')
  const [showAddCat, setShowAddCat] = useState(false)
  const [catError, setCatError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleAddCategory() {
    if (!newCatName.trim()) return
    setCatError(null)
    startTransition(async () => {
      const result = await addFaqCategory(newCatName.trim())
      if (result.error) setCatError(result.error)
      else { setNewCatName(''); setShowAddCat(false) }
    })
  }

  // Group items by category
  const itemsByCategory = (catId: string | null) =>
    items.filter((i) => (i.category_id ?? null) === catId)

  const uncategorized = itemsByCategory(null)

  return (
    <div className="space-y-6">
      {/* Category sections */}
      {categories.map((cat, idx) => (
        <CategorySection
          key={cat.id}
          category={cat}
          items={itemsByCategory(cat.id)}
          categories={categories}
          isFirst={idx === 0}
          isLast={idx === categories.length - 1}
        />
      ))}

      {/* Uncategorized section — always show if items exist */}
      {uncategorized.length > 0 && (
        <CategorySection
          category={null}
          items={uncategorized}
          categories={categories}
          isFirst={false}
          isLast={false}
        />
      )}

      {/* Empty state */}
      {categories.length === 0 && uncategorized.length === 0 && !showAddCat && (
        <div className="text-center py-12 text-gray-400">
          <p>אין קטגוריות ושאלות עדיין</p>
        </div>
      )}

      {/* Add category */}
      <div className="border-t border-gray-200 pt-4">
        {showAddCat ? (
          <div className="flex items-center gap-2">
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
              autoFocus
              placeholder="שם קטגוריה חדשה..."
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button onClick={handleAddCategory} disabled={isPending || !newCatName.trim()}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {isPending ? 'מוסיף...' : 'הוסף'}
            </button>
            <button onClick={() => { setShowAddCat(false); setNewCatName('') }}
              className="text-sm text-gray-500 hover:text-gray-700">ביטול</button>
            {catError && <p className="text-sm text-red-600">{catError}</p>}
          </div>
        ) : (
          <button onClick={() => setShowAddCat(true)}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium">
            + הוסף קטגוריה
          </button>
        )}
      </div>
    </div>
  )
}
