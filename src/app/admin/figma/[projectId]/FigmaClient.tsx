'use client'

import { useState, useRef, useCallback } from 'react'
import type { DesignTokens, DetectedSection } from '@/app/api/figma/analyze/route'

// ─── Shopify section types (mirrors SECTION_ALIASES in analyze/route.ts) ─────

const SHOPIFY_SECTION_TYPES = [
  { value: 'slideshow',                label: 'slideshow — Hero / Slider' },
  { value: 'image-banner',             label: 'image-banner — Full Width Banner' },
  { value: 'featured-collection',      label: 'featured-collection — מוצרים נבחרים' },
  { value: 'collection-list',          label: 'collection-list — קטגוריות' },
  { value: 'rich-text',                label: 'rich-text — בלוק טקסט' },
  { value: 'image-with-text',          label: 'image-with-text — תמונה + טקסט' },
  { value: 'multi-image-with-text',    label: 'multi-image-with-text — כמה תמונות + טקסט' },
  { value: 'collage',                  label: 'collage — קולאז\' / גלריה' },
  { value: 'multirow',                 label: 'multirow — יתרונות / Features' },
  { value: 'multicolumn-info-section', label: 'multicolumn-info-section — עמודות מידע' },
  { value: 'collapsible-content',      label: 'collapsible-content — שאלות נפוצות' },
  { value: 'email-signup',             label: 'email-signup — ניוזלטר' },
  { value: 'video',                    label: 'video — וידאו' },
  { value: 'blog-posts',               label: 'blog-posts — בלוג / כתבות' },
  { value: 'product-grid',             label: 'product-grid — רשת מוצרים' },
  { value: 'service-section',          label: 'service-section — שירותים' },
  { value: 'store-locator',            label: 'store-locator — מציאת חנות' },
  { value: 'shop-by-category',         label: 'shop-by-category — קנה לפי קטגוריה' },
  { value: 'story-layout-section',     label: 'story-layout-section — הסיפור שלנו' },
  { value: 'logos-layout-section',     label: 'logos-layout-section — לוגואים / Instagram' },
  { value: 'image-logo-text-section',  label: 'image-logo-text-section — לוגו + טקסט' },
  { value: 'featured-product-list',    label: 'featured-product-list — רשימת מוצרים' },
  { value: 'coming-soon-section',      label: 'coming-soon-section — בקרוב' },
  { value: 'page',                     label: 'page — עמוד סטטי' },
  { value: 'custom-liquid',            label: 'custom-liquid — קוד מותאם' },
]

// ─── Logo & footer options ────────────────────────────────────────────────────

const LOGO_POSITIONS = [
  { value: 'top-left',    label: 'שמאל — למעלה' },
  { value: 'top-center',  label: 'מרכז — למעלה' },
  { value: 'middle-left', label: 'שמאל — אמצע' },
  { value: 'middle-center', label: 'מרכז — אמצע' },
]

const FOOTER_TYPES = [
  { value: 'footer-two',    label: 'Footer Two (ברירת מחדל)' },
  { value: 'vibez-footer',  label: 'Vibez Footer' },
]

// ─── Step indicator ───────────────────────────────────────────────────────────

type StepStatus = 'idle' | 'loading' | 'ok' | 'error'

interface ProgressStep {
  id: string
  label: string
  status: StepStatus
  detail?: string
}

function StepRow({ step }: { step: ProgressStep }) {
  const icon =
    step.status === 'ok'      ? <span className="text-green-500 shrink-0">✓</span> :
    step.status === 'error'   ? <span className="text-red-500 shrink-0">✗</span> :
    step.status === 'loading' ? <span className="inline-block w-3 h-3 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin shrink-0" /> :
                                <span className="w-3 h-3 rounded-full border-2 border-gray-200 shrink-0 inline-block" />

  return (
    <div className="flex items-center gap-2 text-sm">
      {icon}
      <span className={
        step.status === 'ok'      ? 'text-gray-700' :
        step.status === 'error'   ? 'text-red-600' :
        step.status === 'loading' ? 'text-purple-700 font-medium' :
        'text-gray-400'
      }>
        {step.label}
      </span>
      {step.detail && <span className="text-xs text-gray-400">{step.detail}</span>}
    </div>
  )
}

// ─── Color swatch ─────────────────────────────────────────────────────────────

function ColorSwatch({ label, hex, onChange }: { label: string; hex: string; onChange?: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="w-7 h-7 rounded-lg border border-gray-200 shadow-sm cursor-pointer relative overflow-hidden"
        style={{ backgroundColor: hex }}
        title={hex}
      >
        {onChange && (
          <input
            type="color"
            value={hex}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          />
        )}
      </div>
      <div>
        <p className="text-[10px] text-gray-400 leading-none">{label}</p>
        <p className="text-xs font-mono text-gray-600">{hex}</p>
      </div>
    </div>
  )
}

// ─── Section card (step 2 review) ────────────────────────────────────────────

function SectionCard({
  section,
  onToggle,
  onTypeChange,
}: {
  section: DetectedSection
  onToggle: (id: string) => void
  onTypeChange: (id: string, type: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const confColor = section.confidence >= 0.7 ? 'text-green-600' : section.confidence >= 0.4 ? 'text-amber-600' : 'text-red-500'

  return (
    <div className={`rounded-xl border transition-all ${section.approved ? 'border-purple-200 bg-purple-50/40' : 'border-gray-200 bg-gray-50 opacity-60'}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Toggle */}
        <button
          onClick={() => onToggle(section.figmaId)}
          className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${section.approved ? 'border-purple-500 bg-purple-500 text-white' : 'border-gray-300 bg-white'}`}
        >
          {section.approved && <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
        </button>

        {/* Preview image */}
        {section.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={section.previewUrl} alt={section.figmaName} className="h-10 w-16 object-cover rounded-lg border border-gray-200 shrink-0" />
        ) : (
          <div className="h-10 w-16 rounded-lg bg-gray-100 border border-gray-200 shrink-0 flex items-center justify-center">
            <span className="text-gray-300 text-lg">⬜</span>
          </div>
        )}

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{section.figmaName}</p>
          <select
            value={SHOPIFY_SECTION_TYPES.some((t) => t.value === section.shopifyType) ? section.shopifyType : '__custom__'}
            onChange={(e) => {
              if (e.target.value !== '__custom__') onTypeChange(section.figmaId, e.target.value)
            }}
            className="mt-0.5 w-full rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-xs font-mono text-purple-700 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-300 cursor-pointer"
            title="שנה סוג סקשן ב-Shopify"
          >
            {!SHOPIFY_SECTION_TYPES.some((t) => t.value === section.shopifyType) && (
              <option value="__custom__">{section.shopifyType} (מותאם)</option>
            )}
            {SHOPIFY_SECTION_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        {/* Confidence */}
        <span className={`text-xs shrink-0 ${confColor}`}>
          {Math.round(section.confidence * 100)}%
        </span>

        {/* Expand */}
        {section.texts.length > 0 && (
          <button onClick={() => setExpanded((v) => !v)} className="text-gray-300 hover:text-gray-500 shrink-0 text-xs">
            {expanded ? '▲' : '▼'}
          </button>
        )}
      </div>

      {expanded && section.texts.length > 0 && (
        <div className="px-4 pb-3 pt-0 border-t border-purple-100">
          <p className="text-[10px] text-gray-400 mb-1">טקסטים שנמצאו:</p>
          {section.texts.slice(0, 4).map((t, i) => (
            <p key={i} className="text-xs text-gray-600 truncate">• {t}</p>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function FigmaClient({
  projectId,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  projectName: _projectName,
  savedFigmaUrl,
}: {
  projectId: string
  projectName?: string
  savedFigmaUrl: string | null
}) {
  // Step: 1=analyze, 2=review, 3=build
  const [step, setStep] = useState<1 | 2 | 3>(1)

  // Step 1
  const [figmaUrl, setFigmaUrl] = useState(savedFigmaUrl ?? '')
  const [analyzing, setAnalyzing] = useState(false)
  const [analyzeSteps, setAnalyzeSteps] = useState<ProgressStep[]>([])
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)

  // Step 2
  const [sections, setSections] = useState<DetectedSection[]>([])
  const [tokens, setTokens] = useState<DesignTokens>({})
  const [logoPosition, setLogoPosition] = useState('top-left')
  const [footerType, setFooterType] = useState('footer-two')

  // Step 3
  const [building, setBuilding] = useState(false)
  const [buildSteps, setBuildSteps] = useState<ProgressStep[]>([])
  const [buildError, setBuildError] = useState<string | null>(null)
  const [buildDone, setBuildDone] = useState(false)

  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null)

  // ── SSE reader helper ────────────────────────────────────────────────────

  async function readSSE(
    url: string,
    body: object,
    onEvent: (event: { type: string } & Record<string, unknown>) => void
  ) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    const reader = res.body!.getReader()
    readerRef.current = reader
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const parts = buffer.split('\n\n')
      buffer = parts.pop() ?? ''
      for (const part of parts) {
        const line = part.trim()
        if (line.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(line.slice(6))
            onEvent(parsed)
          } catch { /* skip malformed */ }
        }
      }
    }
  }

  // ── Step 1: Analyze ───────────────────────────────────────────────────────

  async function handleAnalyze() {
    setAnalyzeError(null)
    setAnalyzeSteps([])
    setAnalyzing(true)

    try {
      await readSSE('/api/figma/analyze', { projectId }, (event) => {
        if (event.type === 'step') {
          setAnalyzeSteps((prev) => {
            const idx = prev.findIndex((s) => s.id === event.id)
            const step: ProgressStep = {
              id: event.id as string,
              label: event.label as string,
              status: event.status as StepStatus,
              detail: event.detail as string | undefined,
            }
            if (idx >= 0) {
              const updated = [...prev]
              updated[idx] = step
              return updated
            }
            return [...prev, step]
          })
        }
        if (event.type === 'tokens') {
          setTokens(event.data as DesignTokens)
        }
        if (event.type === 'sections') {
          setSections(event.data as DetectedSection[])
        }
        if (event.type === 'done') {
          setLogoPosition((event.logoPosition as string) ?? 'top-left')
          setFooterType((event.footerType as string) ?? 'footer-two')
          setTimeout(() => setStep(2), 400)
        }
        if (event.type === 'error') {
          setAnalyzeError(event.message as string)
        }
      })
    } catch (e) {
      setAnalyzeError(e instanceof Error ? e.message : 'שגיאת רשת')
    } finally {
      setAnalyzing(false)
    }
  }

  // ── Step 2: Section management ────────────────────────────────────────────

  const toggleSection = useCallback((figmaId: string) => {
    setSections((prev) => prev.map((s) => s.figmaId === figmaId ? { ...s, approved: !s.approved } : s))
  }, [])

  const changeSectionType = useCallback((figmaId: string, type: string) => {
    setSections((prev) => prev.map((s) => s.figmaId === figmaId ? { ...s, shopifyType: type } : s))
  }, [])

  function updateToken<K extends keyof DesignTokens>(key: K, value: DesignTokens[K]) {
    setTokens((prev) => ({ ...prev, [key]: value }))
  }

  // ── Step 3: Build ─────────────────────────────────────────────────────────

  async function handleBuild() {
    setBuildError(null)
    setBuildSteps([])
    setBuildDone(false)
    setBuilding(true)
    setStep(3)

    try {
      await readSSE('/api/figma/build', { projectId, sections, designTokens: tokens, logoPosition, footerType }, (event) => {
        if (event.type === 'step') {
          setBuildSteps((prev) => {
            const idx = prev.findIndex((s) => s.id === event.id)
            const s: ProgressStep = {
              id: event.id as string,
              label: event.label as string,
              status: event.status as StepStatus,
              detail: event.detail as string | undefined,
            }
            if (idx >= 0) { const u = [...prev]; u[idx] = s; return u }
            return [...prev, s]
          })
        }
        if (event.type === 'done') setBuildDone(true)
        if (event.type === 'error') setBuildError(event.message as string)
      })
    } catch (e) {
      setBuildError(e instanceof Error ? e.message : 'שגיאת רשת')
    } finally {
      setBuilding(false)
    }
  }

  const approvedCount = sections.filter((s) => s.approved).length

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6" dir="rtl">

      {/* ── Step tabs ─────────────────────────────────────────────────────── */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {([1, 2, 3] as const).map((n) => (
          <button
            key={n}
            onClick={() => { if (n < step || (n === 2 && sections.length > 0) || (n === 3 && buildDone)) setStep(n) }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${step === n ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {n === 1 ? '1. ניתוח Figma' : n === 2 ? '2. סקירה ואישור' : '3. בנייה ב-Shopify'}
          </button>
        ))}
      </div>

      {/* ══ STEP 1: ANALYZE ══════════════════════════════════════════════════ */}
      {step === 1 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-0.5">ניתוח קובץ Figma</h2>
            <p className="text-xs text-gray-400">המערכת תזהה סקשנים, צבעים ופונטים אוטומטית</p>
          </div>

          {/* URL input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">קישור Figma</label>
            <div className="flex gap-2">
              <input
                value={figmaUrl}
                onChange={(e) => setFigmaUrl(e.target.value)}
                placeholder="https://www.figma.com/design/..."
                className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <button
                onClick={handleAnalyze}
                disabled={!figmaUrl.trim() || analyzing}
                className="flex items-center gap-2 rounded-lg bg-purple-600 px-5 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50 transition-colors shrink-0"
              >
                {analyzing
                  ? <><span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />מנתח...</>
                  : '🔍 נתח קובץ'}
              </button>
            </div>
          </div>

          {/* Progress */}
          {analyzeSteps.length > 0 && (
            <div className="rounded-xl border border-purple-100 bg-purple-50/30 p-4 space-y-2.5">
              {analyzeSteps.map((s) => <StepRow key={s.id} step={s} />)}
            </div>
          )}

          {analyzeError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
              <p className="text-sm text-red-700 font-semibold">שגיאה:</p>
              <p className="text-sm text-red-600 mt-0.5">{analyzeError}</p>
            </div>
          )}

          {!analyzing && analyzeSteps.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center">
              <p className="text-sm text-gray-400">הדביקו קישור Figma ולחצו <strong className="text-gray-600">נתח קובץ</strong></p>
              <p className="text-xs text-gray-300 mt-1">נדרש Figma Access Token בהגדרות המערכת</p>
            </div>
          )}
        </div>
      )}

      {/* ══ STEP 2: REVIEW ═══════════════════════════════════════════════════ */}
      {step === 2 && (
        <>
          {/* Design Tokens */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-gray-700">Design Tokens</h2>
                <p className="text-xs text-gray-400">חלים על כל האתר — לחצו על צבע לעריכה</p>
              </div>
              <span className="text-xs text-gray-300">נשלף מ-Figma אוטומטית</span>
            </div>

            {/* Colors */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">צבעים</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {[
                  { key: 'colors_accent_1',    label: 'Primary' },
                  { key: 'colors_accent_2',    label: 'Secondary' },
                  { key: 'colors_background_1', label: 'Background' },
                  { key: 'colors_background_2', label: 'Background 2' },
                  { key: 'colors_text',         label: 'Text' },
                ].map(({ key, label }) => {
                  const hex = tokens[key as keyof DesignTokens] as string | undefined
                  if (!hex) return null
                  return (
                    <ColorSwatch
                      key={key}
                      label={label}
                      hex={hex}
                      onChange={(v) => updateToken(key as keyof DesignTokens, v)}
                    />
                  )
                })}
              </div>
            </div>

            {/* Typography */}
            <div className="border-t border-gray-100 pt-3">
              <p className="text-xs font-medium text-gray-500 mb-2">פונטים</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'type_header_font', label: 'כותרות' },
                  { key: 'type_body_font',   label: 'גוף טקסט' },
                ].map(({ key, label }) => {
                  const val = tokens[key as keyof DesignTokens] as string | undefined
                  return (
                    <div key={key}>
                      <label className="block text-xs text-gray-400 mb-1">{label}</label>
                      <input
                        value={val ?? ''}
                        onChange={(e) => updateToken(key as keyof DesignTokens, e.target.value)}
                        className="w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-mono focus:border-purple-400 focus:outline-none"
                        placeholder="assistant_n4"
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Shape */}
            <div className="border-t border-gray-100 pt-3 flex gap-4">
              {[
                { key: 'buttons_border_radius', label: 'Border Radius כפתורים' },
                { key: 'inputs_border_radius',  label: 'Border Radius שדות' },
              ].map(({ key, label }) => (
                <div key={key} className="flex-1">
                  <label className="block text-xs text-gray-400 mb-1">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={(tokens[key as keyof DesignTokens] as number | undefined) ?? 4}
                      onChange={(e) => updateToken(key as keyof DesignTokens, parseInt(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-xs text-gray-600 w-8 text-left">
                      {(tokens[key as keyof DesignTokens] as number | undefined) ?? 4}px
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sections list */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-gray-700">סקשנים שזוהו</h2>
                <p className="text-xs text-gray-400">{approvedCount} מתוך {sections.length} מאושרים</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSections((p) => p.map((s) => ({ ...s, approved: true })))}
                  className="text-xs text-purple-600 hover:text-purple-800"
                >
                  בחר הכל
                </button>
                <span className="text-gray-300">|</span>
                <button
                  onClick={() => setSections((p) => p.map((s) => ({ ...s, approved: false })))}
                  className="text-xs text-gray-400 hover:text-gray-600"
                >
                  נקה הכל
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {sections.map((s) => (
                <SectionCard
                  key={s.figmaId}
                  section={s}
                  onToggle={toggleSection}
                  onTypeChange={changeSectionType}
                />
              ))}
            </div>
          </div>

          {/* Header & Footer settings */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">האדר ופוטר</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">מיקום לוגו</label>
                <select
                  value={logoPosition}
                  onChange={(e) => setLogoPosition(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none bg-white"
                >
                  {LOGO_POSITIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">סוג פוטר</label>
                <select
                  value={footerType}
                  onChange={(e) => setFooterType(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none bg-white"
                >
                  {FOOTER_TYPES.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Build button */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleBuild}
              disabled={approvedCount === 0}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              🛍 בנה אתר ב-Shopify ({approvedCount} סקשנים)
            </button>
            <button
              onClick={() => setStep(1)}
              className="text-sm text-gray-400 hover:text-gray-600"
            >
              ← חזור לניתוח
            </button>
          </div>
        </>
      )}

      {/* ══ STEP 3: BUILD ════════════════════════════════════════════════════ */}
      {step === 3 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-gray-700">בנייה ב-Shopify</h2>
            <p className="text-xs text-gray-400 mt-0.5">מגדיר Design Tokens, מוסיף סקשנים ומעלה תמונות</p>
          </div>

          {/* Progress */}
          {(building || buildSteps.length > 0) && (
            <div className="rounded-xl border border-green-100 bg-green-50/30 p-4 space-y-2.5">
              {buildSteps.map((s) => <StepRow key={s.id} step={s} />)}
              {building && buildSteps.length === 0 && (
                <StepRow step={{ id: 'init', label: 'מתחיל...', status: 'loading' }} />
              )}
            </div>
          )}

          {/* Success */}
          {buildDone && !building && (
            <div className="rounded-xl bg-green-50 border border-green-200 px-5 py-4">
              <p className="text-sm font-semibold text-green-800">✅ האתר נבנה בהצלחה!</p>
              <p className="text-xs text-green-600 mt-1">
                {approvedCount} סקשנים הוחלו על עמוד הבית, Design Tokens הוגדרו ותמונות הועלו.
              </p>
            </div>
          )}

          {buildError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
              <p className="text-sm text-red-700 font-semibold">שגיאה בבנייה:</p>
              <p className="text-sm text-red-600 mt-0.5">{buildError}</p>
            </div>
          )}

          <div className="flex gap-3">
            {!building && (
              <>
                <button
                  onClick={handleBuild}
                  disabled={building}
                  className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  {buildDone ? '🔄 בנה מחדש' : '🛍 בנה אתר'}
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="text-sm text-gray-400 hover:text-gray-600"
                >
                  ← חזור לסקירה
                </button>
              </>
            )}
            {building && (
              <div className="flex items-center gap-2 text-sm text-purple-600">
                <span className="inline-block w-4 h-4 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
                בונה... זה עלול לקחת כ-30–60 שניות
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
