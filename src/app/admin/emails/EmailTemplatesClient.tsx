'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  saveEmailTemplate,
  sendTestEmail,
  sendTestEmailDraft,
} from '@/app/actions/email-templates'
import { EMAIL_TRIGGER_OPTIONS, getStageNumberFromTrigger } from '@/lib/email-trigger-options'
import type { EmailTemplate } from '@/types/database'

const DESIGN_SNIPPETS: Array<{ label: string; html: string }> = [
  {
    label: 'כותרת',
    html: '<h2 style="font-size:22px;font-weight:700;color:#111827;margin:0 0 14px;">כותרת ראשית</h2>',
  },
  {
    label: 'פסקה',
    html: '<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 18px;">טקסט תוכן המייל כאן...</p>',
  },
  {
    label: 'תיבת מידע',
    html: '<div style="background:#eff6ff;border-right:4px solid #2563eb;border-radius:8px;padding:16px 18px;margin:0 0 20px;"><p style="margin:0;font-size:14px;color:#1e40af;font-weight:600;">כותרת תיבה</p><p style="margin:8px 0 0;color:#374151;font-size:14px;">שורת מידע חשובה.</p></div>',
  },
  {
    label: 'כפתור CTA',
    html: '<div style="text-align:center;margin:24px 0;"><a href="{{portal_url}}" style="background:#2563eb;color:#fff;text-decoration:none;padding:12px 26px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">כניסה לפורטל</a></div>',
  },
]

function PreviewModal({ template, onClose }: { template: EmailTemplate; onClose: () => void }) {
  const previewHtml = `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:sans-serif;direction:rtl;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">
        <tr>
          <td style="background:#2563eb;border-radius:12px 12px 0 0;padding:24px 40px;text-align:center;">
            <span style="font-size:26px;font-weight:800;color:#fff;">MATAT</span>
            <p style="margin:4px 0 0;color:#bfdbfe;font-size:12px;">סוכנות e-commerce מקצועית</p>
          </td>
        </tr>
        <tr>
          <td style="background:#fff;padding:36px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none;">
            ${template.body_html}
            <hr style="border:none;border-top:1px solid #f3f4f6;margin:28px 0;"/>
            <p style="font-size:11px;color:#9ca3af;margin:0;text-align:center;">המייל הזה נשלח אוטומטית ממערכת הפורטל של MATAT.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <p className="font-semibold text-gray-900">{template.name}</p>
            <p className="text-xs text-gray-500 mt-0.5">נושא: {template.subject}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>
        <div className="flex-1 overflow-auto p-4 bg-gray-100">
          <iframe
            srcDoc={previewHtml}
            className="w-full rounded-lg bg-white"
            style={{ height: '600px', border: 'none' }}
            title="email preview"
          />
        </div>
      </div>
    </div>
  )
}

function RichEmailEditor({
  value,
  variables,
  onChange,
}: {
  value: string
  variables: string[]
  onChange: (next: string) => void
}) {
  const [mode, setMode] = useState<'visual' | 'html'>('visual')
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mode !== 'visual') return
    if (!editorRef.current) return
    if (editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value
    }
  }, [value, mode])

  function exec(command: string, commandValue?: string) {
    if (mode !== 'visual' || !editorRef.current) return
    editorRef.current.focus()
    document.execCommand(command, false, commandValue)
    onChange(editorRef.current.innerHTML)
  }

  function insertVariable(variable: string) {
    exec('insertText', `{{${variable}}}`)
  }

  function insertSnippet(html: string) {
    exec('insertHTML', html)
  }

  return (
    <div className="rounded-lg border border-gray-300 overflow-hidden">
      <div className="bg-gray-50 border-b border-gray-200 p-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('visual')}
              className={`rounded-md px-2 py-1 text-xs font-medium ${mode === 'visual' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 border border-gray-200'}`}
            >
              עורך ויזואלי
            </button>
            <button
              type="button"
              onClick={() => setMode('html')}
              className={`rounded-md px-2 py-1 text-xs font-medium ${mode === 'html' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 border border-gray-200'}`}
            >
              HTML
            </button>
          </div>
          <div className="text-[11px] text-gray-500">
            משתנים: {variables.map((v) => `{{${v}}}`).join(' ')}
          </div>
        </div>

        {mode === 'visual' && (
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => exec('bold')} className="rounded border border-gray-200 bg-white px-2 py-1 text-xs">B</button>
            <button type="button" onClick={() => exec('italic')} className="rounded border border-gray-200 bg-white px-2 py-1 text-xs">I</button>
            <button type="button" onClick={() => exec('insertUnorderedList')} className="rounded border border-gray-200 bg-white px-2 py-1 text-xs">רשימה</button>
            <button type="button" onClick={() => exec('formatBlock', 'h2')} className="rounded border border-gray-200 bg-white px-2 py-1 text-xs">כותרת</button>
            <button type="button" onClick={() => exec('formatBlock', 'p')} className="rounded border border-gray-200 bg-white px-2 py-1 text-xs">פסקה</button>
            <button
              type="button"
              onClick={() => {
                const href = window.prompt('הדבק/י קישור')
                if (href) exec('createLink', href)
              }}
              className="rounded border border-gray-200 bg-white px-2 py-1 text-xs"
            >
              לינק
            </button>

            {DESIGN_SNIPPETS.map((snippet) => (
              <button
                key={snippet.label}
                type="button"
                onClick={() => insertSnippet(snippet.html)}
                className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-xs text-blue-700"
              >
                הוסף {snippet.label}
              </button>
            ))}

            {variables.map((variable) => (
              <button
                key={variable}
                type="button"
                onClick={() => insertVariable(variable)}
                className="rounded border border-gray-200 bg-white px-2 py-1 text-xs font-mono text-gray-700"
              >
                {`{{${variable}}}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {mode === 'visual' ? (
        <div
          ref={editorRef}
          dir="rtl"
          contentEditable
          suppressContentEditableWarning
          onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
          className="min-h-[320px] bg-white p-3 text-sm leading-7 text-gray-800 focus:outline-none"
        />
      ) : (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={18}
          className="w-full p-3 text-sm font-mono focus:outline-none resize-y"
        />
      )}
    </div>
  )
}

function TemplateCard({ template }: { template: EmailTemplate }) {
  const [templateId, setTemplateId] = useState(template.id)
  const [name, setName] = useState(template.name)
  const [triggerType, setTriggerType] = useState(template.trigger_type)
  const [subject, setSubject] = useState(template.subject)
  const [bodyHtml, setBodyHtml] = useState(template.body_html)
  const [expanded, setExpanded] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [showTestInput, setShowTestInput] = useState(false)
  const [saved, setSaved] = useState(false)
  const [testStatus, setTestStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const selectedTrigger = useMemo(
    () => EMAIL_TRIGGER_OPTIONS.find((item) => item.value === triggerType),
    [triggerType]
  )

  const stageNumber = getStageNumberFromTrigger(triggerType)
  const isDraftTemplate = templateId.startsWith('draft:')

  function handleSave() {
    setError(null)

    startTransition(async () => {
      const result = await saveEmailTemplate({
        id: templateId,
        name,
        trigger_type: triggerType,
        stage_number: stageNumber,
        subject,
        body_html: bodyHtml,
      })

      if (result.error) {
        setError(result.error)
        return
      }

      if (result.id) {
        setTemplateId(result.id)
      }

      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    })
  }

  function handleSendTest() {
    if (!testEmail.trim()) return

    setTestStatus('sending')
    setError(null)

    startTransition(async () => {
      const result = isDraftTemplate
        ? await sendTestEmailDraft(testEmail.trim(), subject, bodyHtml)
        : await sendTestEmail(templateId, testEmail.trim())

      if (result.error) {
        setTestStatus('error')
        setError(result.error)
        return
      }

      setTestStatus('sent')
      setTimeout(() => setTestStatus('idle'), 3000)
    })
  }

  const previewTemplate: EmailTemplate = {
    ...template,
    id: templateId,
    name,
    trigger_type: triggerType,
    stage_number: stageNumber,
    subject,
    body_html: bodyHtml,
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 text-sm truncate">{name}</p>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
              {selectedTrigger?.label ?? triggerType}
            </span>
            {typeof stageNumber === 'number' && (
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                שלב {stageNumber}
              </span>
            )}
            {isDraftTemplate && (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                טרם נשמר
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1 truncate max-w-xl">{subject}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0 mr-4">
          <button
            onClick={(e) => { e.stopPropagation(); setShowPreview(true) }}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 transition-colors"
          >
            תצוגה מקדימה
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setShowTestInput(!showTestInput) }}
            className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors"
          >
            שליחת טסט
          </button>
          <span className="text-gray-400 text-xs">{expanded ? '▲' : '▼'}</span>
        </div>
      </div>

      {showTestInput && (
        <div className="px-5 pb-3 border-t border-gray-100 bg-blue-50">
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="כתובת מייל לטסט..."
              className="flex-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none mt-3"
            />
            <button
              onClick={handleSendTest}
              disabled={!testEmail.trim() || isPending}
              className="mt-3 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {testStatus === 'sending' ? 'שולח...' : testStatus === 'sent' ? 'נשלח' : 'שלח'}
            </button>
          </div>
          {testStatus === 'error' && error && (
            <p className="mt-2 text-xs text-red-600">{error}</p>
          )}
        </div>
      )}

      {expanded && (
        <div className="px-5 pb-5 border-t border-gray-100 space-y-4 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">שם התבנית</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">טריגר לשליחה</label>
              <select
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {EMAIL_TRIGGER_OPTIONS.map((trigger) => (
                  <option key={trigger.value} value={trigger.value}>{trigger.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">{selectedTrigger?.description}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">נושא המייל</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">תוכן המייל</label>
            <RichEmailEditor
              value={bodyHtml}
              variables={selectedTrigger?.variables ?? ['client_name', 'project_name', 'portal_url']}
              onChange={setBodyHtml}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={isPending}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {isPending ? 'שומר...' : 'שמור שינויים'}
            </button>
            {saved && <span className="text-sm text-green-600 font-medium">נשמר</span>}
          </div>
        </div>
      )}

      {showPreview && (
        <PreviewModal template={previewTemplate} onClose={() => setShowPreview(false)} />
      )}
    </div>
  )
}

export function EmailTemplatesClient({ templates }: { templates: EmailTemplate[] }) {
  return (
    <div className="space-y-3">
      {templates.map((template) => (
        <TemplateCard key={template.id} template={template} />
      ))}
    </div>
  )
}
