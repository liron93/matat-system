'use client'

import { useMemo, useState, useTransition } from 'react'
import { saveChecklistItemContent, toggleChecklistItem } from '@/app/actions/client-checklist'
import type { ChecklistItem } from '@/types/database'
import {
  isClientVisibleItem,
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

const CONTACT_AUTOMATION_KEYS = new Set(['apply_footer_contact', 'apply_contact_page', 'apply_contact_info'])

function getTopicLabel(item: ChecklistItem): string {
  const custom = item.topic?.trim()
  if (custom) return custom
  if ((item.task_kind ?? 'personal') === 'qa') return 'בדיקות'
  if ((item.task_kind ?? 'personal') === 'content') return 'תוכן'
  return 'אישי'
}

// ─── Footer contact form ──────────────────────────────────────────────────────

function FooterContactForm({
  payload,
  onChange,
}: {
  payload: FooterContactPayload
  onChange: (p: FooterContactPayload) => void
}) {
  const set = (field: keyof Omit<FooterContactPayload, 'format'>) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ ...payload, [field]: e.target.value })

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">פרטי ההתקשרות שיופיעו בפוטר האתר.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">מספר טלפון</label>
          <input value={payload.phone} onChange={set('phone')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="050-0000000" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">וואטסאפ</label>
          <input value={payload.whatsapp} onChange={set('whatsapp')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="050-0000000" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">כתובת</label>
          <input value={payload.address} onChange={set('address')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="הרחוב 1, עיר" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">לינק לכתובת (Google Maps)</label>
          <input value={payload.address_link} onChange={set('address_link')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="https://maps.google.com/..." />
        </div>
      </div>

      <div className="border-t border-gray-100 pt-3 space-y-2">
        <p className="text-xs font-medium text-gray-600">רשתות חברתיות</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">שם פייסבוק</label>
            <input value={payload.facebook_name} onChange={set('facebook_name')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="My Brand" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">לינק פייסבוק</label>
            <input value={payload.facebook_link} onChange={set('facebook_link')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="https://facebook.com/..." />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">שם אינסטגרם (@handle)</label>
            <input value={payload.instagram_name} onChange={set('instagram_name')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="@mybrand" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">לינק אינסטגרם</label>
            <input value={payload.instagram_link} onChange={set('instagram_link')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="https://instagram.com/..." />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">שם טיקטוק (@handle)</label>
            <input value={payload.tiktok_name} onChange={set('tiktok_name')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="@mybrand" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">לינק טיקטוק</label>
            <input value={payload.tiktok_link} onChange={set('tiktok_link')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="https://tiktok.com/@..." />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Contact page form ────────────────────────────────────────────────────────

function ContactPageForm({
  payload,
  onChange,
}: {
  payload: ContactPagePayload
  onChange: (p: ContactPagePayload) => void
}) {
  const set = (field: keyof Omit<ContactPagePayload, 'format'>) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ ...payload, [field]: e.target.value })

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">פרטי ההתקשרות שיופיעו בעמוד צור קשר.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">מספר טלפון</label>
          <input value={payload.phone} onChange={set('phone')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="050-0000000" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">אימייל</label>
          <input value={payload.email} onChange={set('email')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="info@example.com" />
        </div>
      </div>

      <div className="border-t border-gray-100 pt-3 space-y-2">
        <p className="text-xs font-medium text-gray-600">רשתות חברתיות</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">שם פייסבוק</label>
            <input value={payload.facebook_name} onChange={set('facebook_name')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="My Brand" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">לינק פייסבוק</label>
            <input value={payload.facebook_link} onChange={set('facebook_link')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="https://facebook.com/..." />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">שם אינסטגרם (@handle)</label>
            <input value={payload.instagram_name} onChange={set('instagram_name')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="@mybrand" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">לינק אינסטגרם</label>
            <input value={payload.instagram_link} onChange={set('instagram_link')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="https://instagram.com/..." />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function ChecklistPortal({
  projectId,
  initialItems,
}: {
  projectId: string
  initialItems: ChecklistItem[]
}) {
  const [items, setItems] = useState<ChecklistItem[]>(
    normalizeChecklistItems(initialItems).filter(isClientVisibleItem)
  )
  const [activeItem, setActiveItem] = useState<ChecklistItem | null>(null)
  const [editContent, setEditContent] = useState('')
  const [footerPayload, setFooterPayload] = useState<FooterContactPayload>(emptyFooterContactPayload())
  const [contactPagePayload, setContactPagePayload] = useState<ContactPagePayload>(emptyContactPagePayload())
  const [markCompleted, setMarkCompleted] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)

  const checkedCount = items.filter((i) => i.checked).length

  const grouped = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>()
    for (const item of items) {
      const topic = getTopicLabel(item)
      const group = map.get(topic)
      if (group) group.push(item)
      else map.set(topic, [item])
    }
    return Array.from(map.entries()).map(([topic, topicItems]) => ({ topic, items: topicItems }))
  }, [items])

  function openItem(item: ChecklistItem) {
    setActiveItem(item)
    setSaveStatus('idle')
    setSaveError(null)
    setMarkCompleted(item.checked)

    if (item.automation_key === 'apply_footer_contact' || item.automation_key === 'apply_contact_info') {
      // apply_contact_info is the legacy key — migrate old data to footer form
      setFooterPayload(
        parseFooterContactPayload(item.client_content) ??
        parseLegacyContactAsFooter(item.client_content) ??
        emptyFooterContactPayload()
      )
      setEditContent('')
      return
    }
    if (item.automation_key === 'apply_contact_page') {
      setContactPagePayload(parseContactPagePayload(item.client_content) ?? emptyContactPagePayload())
      setEditContent('')
      return
    }

    setEditContent(item.client_content ?? item.template ?? '')
  }

  function closeModal() {
    setActiveItem(null)
    setSaveStatus('idle')
    setSaveError(null)
  }

  function handleSaveContent() {
    if (!activeItem) return
    setSaveStatus('saving')
    setSaveError(null)

    let nextContent = editContent
    if (activeItem.automation_key === 'apply_footer_contact' || activeItem.automation_key === 'apply_contact_info') {
      nextContent = serializeFooterContactPayload(footerPayload)
    } else if (activeItem.automation_key === 'apply_contact_page') {
      nextContent = serializeContactPagePayload(contactPagePayload)
    }

    startTransition(async () => {
      const result = await saveChecklistItemContent(projectId, activeItem.id, nextContent, markCompleted)
      if (result.error) {
        setSaveStatus('error')
        setSaveError(result.error)
      } else {
        setSaveStatus('saved')
        const trimmed = nextContent.trim() || null
        setItems((prev) =>
          prev.map((i) =>
            i.id === activeItem.id ? { ...i, client_content: trimmed, checked: markCompleted } : i
          )
        )
        setActiveItem((prev) =>
          prev ? { ...prev, client_content: trimmed, checked: markCompleted } : null
        )
        setTimeout(closeModal, 800)
      }
    })
  }

  function handleToggle(item: ChecklistItem) {
    const newChecked = !item.checked
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, checked: newChecked } : i))
    )
    startTransition(async () => {
      const result = await toggleChecklistItem(projectId, item.id, newChecked)
      if (result.error) {
        setSaveStatus('error')
        setSaveError(result.error)
      }
    })
  }

  const hasContent = (item: ChecklistItem) => !!item.client_content
  const isContactAutomation = (item: ChecklistItem) =>
    !!item.automation_key && CONTACT_AUTOMATION_KEYS.has(item.automation_key)

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="flex-1 h-2 rounded-full bg-gray-100">
          <div
            className="h-2 rounded-full bg-green-500 transition-all duration-500"
            style={{ width: items.length ? `${(checkedCount / items.length) * 100}%` : '0%' }}
          />
        </div>
        <span className="text-sm text-gray-500 shrink-0 font-medium">
          {checkedCount} / {items.length} הושלמו
        </span>
      </div>

      <div className="space-y-5">
        {grouped.map((section) => (
          <div key={section.topic}>
            <div className="mb-2 flex items-center gap-2">
              <h3 className="text-sm font-semibold text-gray-800">{section.topic}</h3>
              <span className="text-xs text-gray-400">{section.items.length} משימות</span>
            </div>

            <div className="space-y-2">
              {section.items.map((item) => {
                const isClickable = !!(item.template || item.description || item.task_kind === 'content' || isContactAutomation(item))

                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-all ${
                      item.checked
                        ? 'bg-green-50 border-green-200'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                    } ${isClickable ? 'cursor-pointer' : ''}`}
                    onClick={() => isClickable && openItem(item)}
                  >
                    {item.client_can_complete ? (
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => { e.stopPropagation(); handleToggle(item) }}
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 rounded border-gray-300 text-green-600 cursor-pointer shrink-0"
                      />
                    ) : (
                      <div
                        title="הצוות יסמן כהושלם"
                        onClick={(e) => e.stopPropagation()}
                        className={`h-4 w-4 rounded border-2 shrink-0 flex items-center justify-center ${
                          item.checked ? 'bg-green-500 border-green-500' : 'border-gray-200 bg-gray-50'
                        }`}
                      >
                        {item.checked && (
                          <svg className="h-2.5 w-2.5 text-white" viewBox="0 0 12 12" fill="none">
                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <span className={`text-sm font-medium ${item.checked ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                        {item.text}
                      </span>
                      {item.description && !item.checked && (
                        <p className="text-xs text-gray-400 mt-0.5 truncate">{item.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasContent(item) && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700 font-medium">הוגש</span>
                      )}
                      {isContactAutomation(item) && !hasContent(item) && !item.checked && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 font-medium">נדרש תוכן</span>
                      )}
                      {!item.client_can_complete && !item.checked && (
                        <span className="text-xs text-gray-400">הצוות יסמן</span>
                      )}
                      {isClickable && (
                        <span className="text-gray-400 text-xs">פתח ←</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeModal} />

          <div
            className="relative z-10 bg-white w-full sm:max-w-2xl sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[90vh] flex flex-col"
            dir="rtl"
          >
            <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{activeItem.text}</h2>
                {activeItem.description && (
                  <p className="text-sm text-gray-500 mt-1 leading-relaxed">{activeItem.description}</p>
                )}
              </div>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none mr-4 shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {(activeItem.automation_key === 'apply_footer_contact' || activeItem.automation_key === 'apply_contact_info') ? (
                <FooterContactForm payload={footerPayload} onChange={setFooterPayload} />
              ) : activeItem.automation_key === 'apply_contact_page' ? (
                <ContactPageForm payload={contactPagePayload} onChange={setContactPagePayload} />
              ) : (activeItem.template || activeItem.client_content || activeItem.task_kind === 'content') ? (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-gray-700">
                      {activeItem.client_content ? 'התוכן שלכם' : activeItem.template ? 'תבנית מוכנה — ערכו לפי הצורך' : 'הזינו את התוכן'}
                    </label>
                    {activeItem.template && activeItem.client_content && (
                      <button
                        onClick={() => setEditContent(activeItem.template!)}
                        className="text-xs text-blue-500 hover:text-blue-700"
                      >
                        חזרה לתבנית המקורית
                      </button>
                    )}
                  </div>
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={14}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm leading-relaxed focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-mono"
                    placeholder="כתבו כאן את התוכן..."
                  />
                </>
              ) : (
                <p className="text-sm text-gray-500 py-4">
                  סמנו את הפריט כהושלם לאחר שביצעתם אותו.
                </p>
              )}
            </div>

            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
              <button onClick={closeModal} className="text-sm text-gray-500 hover:text-gray-700">
                סגור
              </button>
              {(activeItem.template || activeItem.client_content || activeItem.task_kind === 'content' || isContactAutomation(activeItem)) && (
                <div className="flex items-center gap-3">
                  {activeItem.client_can_complete && (
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={markCompleted}
                        onChange={(e) => setMarkCompleted(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-green-600"
                      />
                      סמן כהושלמה
                    </label>
                  )}
                  <button
                    onClick={handleSaveContent}
                    disabled={isPending || saveStatus === 'saving'}
                    className="rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 transition-colors"
                  >
                    {saveStatus === 'saving' ? 'שומר...' : saveStatus === 'saved' ? '✓ נשמר!' : 'שמור תוכן'}
                  </button>
                </div>
              )}
              {saveStatus === 'error' && (
                <span className="text-xs text-red-600">{saveError ?? 'שגיאה בשמירה, נסו שוב'}</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
