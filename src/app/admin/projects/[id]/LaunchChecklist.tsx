'use client'

import { Fragment, useMemo, useState, useTransition } from 'react'
import { runChecklistAutomation, saveChecklist, saveGlobalChecklist } from '@/app/actions/admin'
import type { ChecklistItem } from '@/types/database'
import {
  CHECKLIST_KIND_OPTIONS,
  CHECKLIST_VISIBILITY_OPTIONS,
  normalizeChecklistItems,
  parseFooterContactPayload,
  serializeFooterContactPayload,
  emptyFooterContactPayload,
  parseLegacyContactAsFooter,
  parseContactPagePayload,
  serializeContactPagePayload,
  emptyContactPagePayload,
  type FooterContactPayload,
  type ContactPagePayload,
} from '@/lib/checklist-utils'

function genId() {
  return Math.random().toString(36).slice(2, 9)
}

export function LaunchChecklist({
  initialItems,
  projectId,
  mode = 'project',
}: {
  initialItems: ChecklistItem[] | null
  projectId?: string
  mode?: 'project' | 'global'
}) {
  const isGlobalTemplate = mode === 'global'
  const [items, setItems] = useState<ChecklistItem[]>(
    normalizeChecklistItems(Array.isArray(initialItems) ? initialItems : [])
  )
  const [newText, setNewText] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newTopic, setNewTopic] = useState('')
  const [newType, setNewType] = useState<'info' | 'action'>('info')
  const [newKind, setNewKind] = useState<'qa' | 'content' | 'personal'>('personal')
  const [newVisibility, setNewVisibility] = useState<'client' | 'admin'>('client')
  const [newClientCanComplete, setNewClientCanComplete] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [automationPendingIds, setAutomationPendingIds] = useState<Set<string>>(new Set())
  const [automationToast, setAutomationToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const checkedCount = items.filter((i) => i.checked).length
  const existingTopics = useMemo(
    () =>
      Array.from(
        new Set(
          items
            .map((item) => item.topic?.trim())
            .filter((value): value is string => !!value)
        )
      ),
    [items]
  )

  const groupedForDisplay = useMemo(() => {
    const map = new Map<string, Array<{ item: ChecklistItem; idx: number }>>()
    items.forEach((item, idx) => {
      const topic = topicLabel(item)
      if (!map.has(topic)) map.set(topic, [])
      map.get(topic)!.push({ item, idx })
    })
    return Array.from(map.entries()).map(([topic, entries]) => ({ topic, entries }))
  }, [items])

  function topicLabel(item: ChecklistItem) {
    const custom = item.topic?.trim()
    if (custom) return custom
    if ((item.task_kind ?? 'personal') === 'qa') return 'בדיקות'
    if ((item.task_kind ?? 'personal') === 'content') return 'תוכן'
    return 'אישי'
  }

  function persist(nextItems: ChecklistItem[]) {
    setSaved(false)
    startTransition(async () => {
      const result = isGlobalTemplate
        ? await saveGlobalChecklist(normalizeChecklistItems(nextItems))
        : await saveChecklist(projectId!, normalizeChecklistItems(nextItems))
      if (result.error) {
        setAutomationToast({ type: 'error', message: result.error })
        setTimeout(() => setAutomationToast(null), 6000)
        return
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    })
  }

  function toggleItem(id: string) {
    if (isGlobalTemplate) return
    const next = items.map((i) =>
      i.id === id ? { ...i, checked: !i.checked } : i
    )
    setItems(next)
    persist(next)
  }

  function deleteItem(id: string) {
    const next = items.filter((i) => i.id !== id)
    setItems(next)
    persist(next)
    if (expandedId === id) setExpandedId(null)
  }

  function updateItem(id: string, patch: Partial<ChecklistItem>) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  }

  function saveItem() {
    persist(items)
  }

  function setItemCompletion(id: string, checked: boolean) {
    if (isGlobalTemplate) return
    const next = items.map((i) => (i.id === id ? { ...i, checked } : i))
    setItems(next)
    persist(next)
  }

  function addItem() {
    const text = newText.trim()
    if (!text) return

    const next: ChecklistItem[] = [
      ...items,
      {
        id: genId(),
        text,
        topic:
          newTopic.trim() ||
          (newKind === 'qa' ? 'בדיקות' : newKind === 'content' ? 'תוכן' : 'אישי'),
        checked: false,
        type: newType,
        task_kind: newKind,
        visibility: newVisibility,
        client_can_complete: newClientCanComplete,
        automation_key: null,
        automation_status: 'idle',
        automation_note: null,
        automation_updated_at: null,
        description: newDescription.trim() || null,
        template: null,
        client_content: null,
      },
    ]

    setItems(next)
    setNewText('')
    setNewDescription('')
    setNewTopic('')
    setNewKind('personal')
    setNewVisibility('client')
    setNewClientCanComplete(false)
    setShowAddForm(false)
    persist(next)
  }

  function adminFillClientContent(id: string, content: string) {
    if (isGlobalTemplate) return
    const next = items.map((i) =>
      i.id === id
        ? { ...i, client_content: content.trim() || null }
        : i
    )
    setItems(next)
    persist(next)
  }

  function getItemFooterPayload(item: ChecklistItem): FooterContactPayload {
    return parseFooterContactPayload(item.client_content) ?? parseLegacyContactAsFooter(item.client_content) ?? emptyFooterContactPayload()
  }

  function getItemContactPagePayload(item: ChecklistItem): ContactPagePayload {
    return parseContactPagePayload(item.client_content) ?? emptyContactPagePayload()
  }

  function updateItemFooterPayload(itemId: string, payload: FooterContactPayload) {
    updateItem(itemId, { client_content: serializeFooterContactPayload(payload) })
  }

  function updateItemContactPagePayload(itemId: string, payload: ContactPagePayload) {
    updateItem(itemId, { client_content: serializeContactPagePayload(payload) })
  }

  function runAutomation(item: ChecklistItem) {
    if (isGlobalTemplate || !projectId) return
    if (!item.automation_key || !item.client_content) return
    if (automationPendingIds.has(item.id)) return

    setAutomationPendingIds((prev) => new Set(prev).add(item.id))

    startTransition(async () => {
      const result = await runChecklistAutomation(projectId, item.id)
      const now = new Date().toISOString()

      if (result.error) {
        setAutomationToast({ type: 'error', message: result.error })
      } else {
        setAutomationToast({ type: 'success', message: result.message ?? 'האוטומציה בוצעה בהצלחה' })
      }
      setTimeout(() => setAutomationToast(null), 6000)

      setItems((prev) =>
        prev.map((row) => {
          if (row.id !== item.id) return row
          if (result.error) {
            return {
              ...row,
              automation_status: 'error',
              automation_note: result.error,
              automation_updated_at: now,
            }
          }
          return {
            ...row,
            automation_status: 'done',
            automation_note: result.message ?? 'האוטומציה הסתיימה בהצלחה',
            automation_updated_at: now,
          }
        })
      )

      setAutomationPendingIds((prev) => {
        const s = new Set(prev)
        s.delete(item.id)
        return s
      })
    })
  }

  function moveItemToIndex(sourceId: string, targetIndex: number) {
    const sourceIndex = items.findIndex((i) => i.id === sourceId)
    if (sourceIndex < 0) return

    const next = [...items]
    const [moved] = next.splice(sourceIndex, 1)
    const normalizedTargetIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex
    next.splice(normalizedTargetIndex, 0, moved)
    setItems(next)
    persist(next)
  }

  return (
    <div className="space-y-2">
      {automationToast && (
        <div className={`rounded-lg px-4 py-3 text-sm font-medium flex items-start gap-2 ${
          automationToast.type === 'success'
            ? 'bg-green-50 border border-green-200 text-green-800'
            : 'bg-red-50 border border-red-200 text-red-800'
        }`}>
          <span>{automationToast.type === 'success' ? '✓' : '✗'}</span>
          <span>{automationToast.message}</span>
        </div>
      )}
      {isGlobalTemplate && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          זו תבנית הצ׳קליסט הגלובלית. היא תחול רק על פרויקטים חדשים. שינוי בצ׳קליסט של פרויקט קיים נשאר ידני וברמת הפרויקט בלבד.
        </div>
      )}
      <div className="flex items-center gap-3 mb-3">
        {!isGlobalTemplate ? (
          <>
            <div className="flex-1 h-1.5 rounded-full bg-gray-100">
              <div
                className="h-1.5 rounded-full bg-green-500 transition-all"
                style={{ width: items.length ? `${(checkedCount / items.length) * 100}%` : '0%' }}
              />
            </div>
            <span className="text-xs text-gray-500 shrink-0">
              {checkedCount} / {items.length}
            </span>
          </>
        ) : (
          <span className="text-xs text-gray-500 shrink-0">
            {items.length} פריטים בתבנית
          </span>
        )}
        {saved && (
          <span className="text-xs text-green-600 font-medium shrink-0">נשמר</span>
        )}
        {isPending && (
          <span className="text-xs text-gray-400 shrink-0">שומר...</span>
        )}
      </div>

      {groupedForDisplay.map(({ topic, entries }) => (
        <Fragment key={topic}>
          <div className="pt-3 pb-1 flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{topic}</span>
            <span className="text-xs text-gray-400">({entries.length})</span>
            <div className="flex-1 h-px bg-gray-100" />
          </div>

          {entries.map(({ item, idx }) => (
          <Fragment key={item.id}>
          <div
            className={`h-4 -my-1 transition-all ${draggingId ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            onDragOver={(e) => {
              e.preventDefault()
              if (!draggingId) return
              setDropIndex(idx)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (!draggingId || dropIndex === null) return
              moveItemToIndex(draggingId, dropIndex)
              setDraggingId(null)
              setDropIndex(null)
            }}
          >
            <div
              className={`mx-2 h-full rounded transition-colors ${
                dropIndex === idx ? 'bg-blue-100 border-2 border-blue-500' : 'border border-dashed border-gray-300'
              }`}
            />
          </div>

          <div
            className={`rounded-lg border overflow-hidden transition-all ${
              draggingId === item.id
                ? 'border-blue-400 bg-blue-50 opacity-60 scale-[0.99]'
                : 'border-gray-200'
            }`}
          >
            <div
              className={`flex items-center gap-3 px-3 py-2 transition-colors ${
                item.checked ? 'bg-gray-50' : 'bg-white'
              }`}
            >
              <button
                type="button"
                draggable
                onDragStart={() => {
                  setDraggingId(item.id)
                  setDropIndex(idx)
                }}
                onDragEnd={() => {
                  setDraggingId(null)
                  setDropIndex(null)
                }}
                className="shrink-0 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 text-sm px-1"
                title="גרור לשינוי סדר"
              >
                ⋮⋮
              </button>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => toggleItem(item.id)}
                disabled={isGlobalTemplate}
                className="h-4 w-4 rounded border-gray-300 text-green-600 cursor-pointer shrink-0"
              />
              <span
                title={item.type === 'action' ? 'פעולה' : 'מידע'}
                className={`text-sm shrink-0 ${item.type === 'action' ? 'text-blue-500' : 'text-gray-400'}`}
              >
                {item.type === 'action' ? '⚡' : 'ℹ️'}
              </span>
              <span
                className={`flex-1 text-sm leading-snug ${
                  item.checked ? 'line-through text-gray-400' : 'text-gray-800'
                }`}
              >
                {item.text}
              </span>

              <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700">
                {topicLabel(item)}
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
                (item.visibility ?? 'client') === 'client'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-amber-100 text-amber-700'
              }`}>
                {(item.visibility ?? 'client') === 'client' ? 'לקוח רואה' : 'אדמין בלבד'}
              </span>

              {item.client_content && (
                <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700 font-medium">
                  תוכן לקוח
                </span>
              )}
              <button
                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                className="shrink-0 text-gray-400 hover:text-gray-600 transition-colors text-xs px-1"
                title="עריכה"
              >
                {expandedId === item.id ? '▲' : '▼'}
              </button>
              <button
                onClick={() => deleteItem(item.id)}
                className="shrink-0 text-gray-300 hover:text-red-400 transition-colors text-sm"
                title="מחק"
              >
                ✕
              </button>
            </div>

            {expandedId === item.id && (
              <div className="border-t border-gray-100 bg-gray-50 px-4 py-3 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">שם משימה</label>
                  <input
                    value={item.text}
                    onChange={(e) => updateItem(item.id, { text: e.target.value })}
                    onBlur={saveItem}
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">נושא</label>
                  <input
                    list="checklist-topics"
                    value={item.topic ?? ''}
                    onChange={(e) => updateItem(item.id, { topic: e.target.value || null })}
                    onBlur={saveItem}
                    placeholder="למשל: בדיקות עיצוב"
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">סוג</label>
                  <select
                    value={item.type ?? 'info'}
                    onChange={(e) => updateItem(item.id, { type: e.target.value as 'info' | 'action' })}
                    onBlur={saveItem}
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                  >
                    <option value="info">מידע</option>
                    <option value="action">פעולה</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">קטגוריה</label>
                  <select
                    value={item.task_kind ?? 'personal'}
                    onChange={(e) => updateItem(item.id, { task_kind: e.target.value as 'qa' | 'content' | 'personal' })}
                    onBlur={saveItem}
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                  >
                    {CHECKLIST_KIND_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">חשיפה</label>
                  <select
                    value={item.visibility ?? 'client'}
                    onChange={(e) => updateItem(item.id, { visibility: e.target.value as 'client' | 'admin' })}
                    onBlur={saveItem}
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                  >
                    {CHECKLIST_VISIBILITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.client_can_complete ?? false}
                  onChange={(e) => { updateItem(item.id, { client_can_complete: e.target.checked }); saveItem() }}
                  className="rounded border-gray-300"
                />
                לקוח יכול לסמן כהושלם
              </label>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  הסבר ללקוח (description)
                </label>
                <textarea
                  value={item.description ?? ''}
                  onChange={(e) => updateItem(item.id, { description: e.target.value || null })}
                  onBlur={saveItem}
                  rows={2}
                  placeholder="הסבר קצר שיופיע ללקוח בפורטל..."
                  className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:border-green-400 focus:outline-none resize-none"
                />
              </div>

              {isGlobalTemplate ? (
                <div className="rounded border border-dashed border-gray-300 bg-white p-3 text-xs text-gray-500">
                  תוכן לקוח, סימון השלמה והרצת אוטומציה נשמרים ברמת הפרויקט בלבד, ולכן אינם ניתנים לעריכה בתבנית הגלובלית.
                </div>
              ) : (item.task_kind ?? 'personal') === 'content' && (item.automation_key === 'apply_footer_contact' || item.automation_key === 'apply_contact_info') ? (
                <div className="rounded border border-blue-200 bg-blue-50 p-3 space-y-3">
                  <label className="block text-xs font-medium text-blue-700">פרטי תקשורת — פוטר (אדמין מזין)</label>
                  {(() => {
                    const p = getItemFooterPayload(item)
                    const upd = (patch: Partial<FooterContactPayload>) => updateItemFooterPayload(item.id, { ...p, ...patch })
                    return (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {([
                            ['phone', 'מספר טלפון'],
                            ['whatsapp', 'וואטסאפ'],
                            ['address', 'כתובת'],
                            ['address_link', 'לינק לכתובת (Google Maps)'],
                            ['facebook_name', 'שם פייסבוק'],
                            ['facebook_link', 'לינק פייסבוק'],
                            ['instagram_name', 'שם אינסטגרם (@handle)'],
                            ['instagram_link', 'לינק אינסטגרם'],
                            ['tiktok_name', 'שם טיקטוק (@handle)'],
                            ['tiktok_link', 'לינק טיקטוק'],
                          ] as [keyof FooterContactPayload, string][]).map(([field, label]) => (
                            <input key={field} value={p[field] as string} onChange={(e) => upd({ [field]: e.target.value })} placeholder={label} className="rounded border border-gray-300 px-2 py-1.5 text-sm" />
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-2 text-xs text-gray-700">
                            <input type="checkbox" checked={item.checked} onChange={(e) => setItemCompletion(item.id, e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-green-600" />
                            סמן כהושלמה
                          </label>
                          <button type="button" onClick={() => adminFillClientContent(item.id, serializeFooterContactPayload(p))} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">שמור</button>
                          <span className="text-xs text-gray-500">שומר תוכן בלבד.</span>
                        </div>
                      </>
                    )
                  })()}
                </div>
              ) : (item.task_kind ?? 'personal') === 'content' && item.automation_key === 'apply_contact_page' ? (
                <div className="rounded border border-blue-200 bg-blue-50 p-3 space-y-3">
                  <label className="block text-xs font-medium text-blue-700">פרטי תקשורת — עמוד צור קשר (אדמין מזין)</label>
                  {(() => {
                    const p = getItemContactPagePayload(item)
                    const upd = (patch: Partial<ContactPagePayload>) => updateItemContactPagePayload(item.id, { ...p, ...patch })
                    return (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {([
                            ['phone', 'מספר טלפון'],
                            ['email', 'אימייל'],
                            ['facebook_name', 'שם פייסבוק'],
                            ['facebook_link', 'לינק פייסבוק'],
                            ['instagram_name', 'שם אינסטגרם (@handle)'],
                            ['instagram_link', 'לינק אינסטגרם'],
                          ] as [keyof ContactPagePayload, string][]).map(([field, label]) => (
                            <input key={field} value={p[field] as string} onChange={(e) => upd({ [field]: e.target.value })} placeholder={label} className="rounded border border-gray-300 px-2 py-1.5 text-sm" />
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-2 text-xs text-gray-700">
                            <input type="checkbox" checked={item.checked} onChange={(e) => setItemCompletion(item.id, e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-green-600" />
                            סמן כהושלמה
                          </label>
                          <button type="button" onClick={() => adminFillClientContent(item.id, serializeContactPagePayload(p))} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">שמור</button>
                          <span className="text-xs text-gray-500">שומר תוכן בלבד.</span>
                        </div>
                      </>
                    )
                  })()}
                </div>
              ) : (item.task_kind ?? 'personal') === 'content' ? (
                <div>
                  <label className="block text-xs font-medium text-blue-700 mb-1">
                    תוכן לקוח (אדמין יכול להזין במקום הלקוח)
                  </label>
                  <textarea
                    value={item.client_content ?? ''}
                    onChange={(e) => updateItem(item.id, { client_content: e.target.value || null })}
                    rows={4}
                    placeholder="אפשר למלא כאן במקום הלקוח..."
                    className="w-full rounded border border-blue-200 bg-blue-50 px-2 py-1.5 text-sm focus:border-blue-400 focus:outline-none resize-none"
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <label className="flex items-center gap-2 text-xs text-gray-700">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => setItemCompletion(item.id, e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-green-600"
                      />
                      סמן כהושלמה
                    </label>
                    <button
                      type="button"
                      onClick={() => adminFillClientContent(item.id, item.client_content ?? '')}
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      שמור
                    </button>
                    <span className="text-xs text-gray-500">שומר תוכן בלבד.</span>
                  </div>
                </div>
              ) : null}

              {!isGlobalTemplate && item.automation_key && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-indigo-700">אוטומציה</p>
                      <p className="text-xs text-indigo-600 mt-0.5">
                        {item.automation_note ?? 'לחצו להפעלה לאחר שהלקוח הזין תוכן.'}
                      </p>
                    </div>
                    <button
                      onClick={() => runAutomation(item)}
                      disabled={!item.client_content || automationPendingIds.has(item.id)}
                      className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {automationPendingIds.has(item.id) ? 'מריץ...' : 'הרץ אוטומציה'}
                    </button>
                  </div>
                </div>
              )}
              </div>
            )}
          </div>
          </Fragment>
          ))}
        </Fragment>
      ))}

      <div
        className={`h-4 -mt-1 transition-all ${draggingId ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onDragOver={(e) => {
          e.preventDefault()
          if (!draggingId) return
          setDropIndex(items.length)
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (!draggingId || dropIndex === null) return
          moveItemToIndex(draggingId, dropIndex)
          setDraggingId(null)
          setDropIndex(null)
        }}
      >
        <div
          className={`mx-2 h-full rounded transition-colors ${
            dropIndex === items.length ? 'bg-blue-100 border-2 border-blue-500' : 'border border-dashed border-gray-300'
          }`}
        />
      </div>

      <datalist id="checklist-topics">
        {existingTopics.map((topic) => (
          <option key={topic} value={topic} />
        ))}
      </datalist>

      {!showAddForm ? (
        <button
          onClick={() => setShowAddForm(true)}
          className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-2.5 text-sm text-gray-500 hover:border-green-400 hover:text-green-700 transition-colors w-full justify-center"
        >
          <span className="text-lg leading-none">+</span>
          הוסף פריט לצ׳קליסט
        </button>
      ) : (
        <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-4 space-y-3">
          <p className="text-sm font-semibold text-green-800">פריט חדש</p>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">שם המשימה <span className="text-red-500">*</span></label>
            <input
              autoFocus
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
              placeholder="לדוגמה: בדיקת סליקה חיה"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">הערות / הסבר ללקוח</label>
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              rows={2}
              placeholder="הסבר קצר שיופיע ללקוח מתחת לשם המשימה..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">נושא</label>
              <input
                list="checklist-topics"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="אישי, בדיקות..."
                className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">סוג</label>
              <select value={newType} onChange={(e) => setNewType(e.target.value as 'info' | 'action')} className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
                <option value="info">מידע</option>
                <option value="action">פעולה</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">קטגוריה</label>
              <select value={newKind} onChange={(e) => setNewKind(e.target.value as 'qa' | 'content' | 'personal')} className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
                {CHECKLIST_KIND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">חשיפה</label>
              <select value={newVisibility} onChange={(e) => setNewVisibility(e.target.value as 'client' | 'admin')} className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
                {CHECKLIST_VISIBILITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={newClientCanComplete}
              onChange={(e) => setNewClientCanComplete(e.target.checked)}
              className="rounded border-gray-300"
            />
            לקוח יכול לסמן כהושלם
          </label>

          <div className="flex gap-2 pt-1">
            <button
              onClick={addItem}
              disabled={!newText.trim() || isPending}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? 'מוסיף...' : 'הוסף פריט'}
            </button>
            <button
              onClick={() => { setShowAddForm(false); setNewText(''); setNewDescription(''); setNewTopic('') }}
              className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-white transition-colors"
            >
              ביטול
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-gray-400 mt-1">
        {isGlobalTemplate
          ? 'כאן מגדירים את מבנה הצ׳קליסט, החשיפה ללקוח והאם ללקוח מותר לסמן השלמה.'
          : 'אתם קובעים לכל משימה שם, נושא, סוג וחשיפה ללקוח.'}
      </p>
    </div>
  )
}
