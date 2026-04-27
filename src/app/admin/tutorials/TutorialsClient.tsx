'use client'

import { useState, useTransition, useRef } from 'react'
import { addTutorial, updateTutorial, deleteTutorial, moveTutorial } from '@/app/actions/tutorials'
import { createClient } from '@/lib/supabase/client'
import type { TutorialVideo } from '@/types/database'

function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/)
  return m ? m[1] : null
}

function isStorageUrl(url: string): boolean {
  return url.includes('/storage/v1/object/public/')
}

async function uploadVideoFile(file: File): Promise<{ url: string } | { error: string }> {
  const supabase = createClient()
  const ext = file.name.split('.').pop() ?? 'mp4'
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from('videos').upload(path, file, { contentType: file.type })
  if (error) return { error: error.message }
  const { data } = supabase.storage.from('videos').getPublicUrl(path)
  return { url: data.publicUrl }
}

function TutorialRow({ item, isFirst, isLast }: { item: TutorialVideo; isFirst: boolean; isLast: boolean }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [url, setUrl] = useState(item.video_url)
  const [desc, setDesc] = useState(item.description ?? '')
  const [inputMode, setInputMode] = useState<'url' | 'file'>('url')
  const [uploading, setUploading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)

  const ytId = youtubeId(item.video_url)
  const isFile = isStorageUrl(item.video_url)

  async function handleSave() {
    setEditError(null)
    let finalUrl = url

    if (inputMode === 'file' && fileRef.current?.files?.[0]) {
      setUploading(true)
      const result = await uploadVideoFile(fileRef.current.files[0])
      setUploading(false)
      if ('error' in result) { setEditError(result.error); return }
      finalUrl = result.url
    }

    startTransition(async () => {
      await updateTutorial(item.id, title, finalUrl, desc)
      setSaved(true)
      setTimeout(() => { setSaved(false); setEditing(false) }, 1500)
    })
  }

  function handleDelete() {
    if (!confirm('למחוק את הסרטון?')) return
    startTransition(async () => { await deleteTutorial(item.id) })
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      {editing ? (
        <div className="space-y-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="כותרת"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none" />

          {/* URL / File toggle */}
          <div className="flex rounded-lg border border-gray-200 overflow-hidden w-fit">
            <button type="button" onClick={() => setInputMode('url')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${inputMode === 'url' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
              לינק
            </button>
            <button type="button" onClick={() => setInputMode('file')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${inputMode === 'file' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
              העלאת קובץ
            </button>
          </div>

          {inputMode === 'url' ? (
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="YouTube / Drive URL"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
          ) : (
            <input ref={fileRef} type="file" accept="video/*"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
          )}

          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="תיאור (אופציונלי)"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none resize-none" />

          {editError && <p className="text-sm text-red-600">{editError}</p>}

          <div className="flex gap-2">
            <button onClick={handleSave} disabled={isPending || uploading}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {uploading ? 'מעלה...' : isPending ? 'שומר...' : saved ? '✓ נשמר' : 'שמור'}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">ביטול</button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div className="flex flex-col gap-1">
            <button onClick={() => startTransition(() => moveTutorial(item.id, 'up'))} disabled={isFirst || isPending}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs">▲</button>
            <button onClick={() => startTransition(() => moveTutorial(item.id, 'down'))} disabled={isLast || isPending}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs">▼</button>
          </div>
          {ytId && (
            <img src={`https://img.youtube.com/vi/${ytId}/mqdefault.jpg`} alt={item.title}
              className="w-24 h-14 object-cover rounded-lg shrink-0" />
          )}
          {isFile && (
            <div className="w-24 h-14 rounded-lg shrink-0 bg-gray-100 flex items-center justify-center">
              <span className="text-2xl">🎬</span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 text-sm">{item.title}</p>
            {item.description && <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>}
            {isFile ? (
              <span className="text-xs text-green-600 mt-1 block">קובץ מועלה לאחסון</span>
            ) : (
              <a href={item.video_url} target="_blank" rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:underline truncate block mt-1">{item.video_url}</a>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setEditing(true)} className="text-xs text-blue-600 hover:text-blue-800 font-medium">ערוך</button>
            <button onClick={handleDelete} disabled={isPending} className="text-xs text-red-400 hover:text-red-600">מחק</button>
          </div>
        </div>
      )}
    </div>
  )
}

export function TutorialsClient({ tutorials }: { tutorials: TutorialVideo[] }) {
  const [showForm, setShowForm] = useState(false)
  const [inputMode, setInputMode] = useState<'url' | 'file'>('url')
  const [title, setTitle] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [desc, setDesc] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)

  function resetForm() {
    setTitle(''); setUrlInput(''); setDesc(''); setInputMode('url')
    setError(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  async function handleAdd() {
    setError(null)
    if (!title.trim()) { setError('חסרה כותרת'); return }

    let finalUrl = urlInput.trim()

    if (inputMode === 'file') {
      if (!fileRef.current?.files?.[0]) { setError('נא לבחור קובץ'); return }
      setUploading(true)
      const result = await uploadVideoFile(fileRef.current.files[0])
      setUploading(false)
      if ('error' in result) { setError(result.error); return }
      finalUrl = result.url
    } else {
      if (!finalUrl) { setError('נא להזין URL'); return }
    }

    const fd = new FormData()
    fd.set('title', title.trim())
    fd.set('video_url', finalUrl)
    fd.set('description', desc.trim())

    startTransition(async () => {
      const result = await addTutorial(fd)
      if (result.error) setError(result.error)
      else { resetForm(); setShowForm(false) }
    })
  }

  return (
    <div className="space-y-3">
      {tutorials.length === 0 && !showForm && (
        <div className="text-center py-12 text-gray-400"><p>אין סרטוני הדרכה עדיין</p></div>
      )}
      {tutorials.map((t, idx) => (
        <TutorialRow key={t.id} item={t} isFirst={idx === 0} isLast={idx === tutorials.length - 1} />
      ))}

      {showForm ? (
        <div className="bg-white rounded-xl border border-blue-200 p-4 space-y-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="כותרת הסרטון"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none" />

          {/* URL / File toggle */}
          <div className="flex rounded-lg border border-gray-200 overflow-hidden w-fit">
            <button type="button" onClick={() => setInputMode('url')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${inputMode === 'url' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
              לינק
            </button>
            <button type="button" onClick={() => setInputMode('file')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${inputMode === 'file' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
              העלאת קובץ
            </button>
          </div>

          {inputMode === 'url' ? (
            <input value={urlInput} onChange={(e) => setUrlInput(e.target.value)} type="url"
              placeholder="https://youtube.com/watch?v=... או Drive URL"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
          ) : (
            <div>
              <input ref={fileRef} type="file" accept="video/*"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              <p className="text-xs text-gray-400 mt-1">הקובץ יועלה לאחסון של Supabase</p>
            </div>
          )}

          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="תיאור קצר (אופציונלי)"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none resize-none" />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-2">
            <button type="button" onClick={handleAdd} disabled={isPending || uploading}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {uploading ? 'מעלה...' : isPending ? 'מוסיף...' : 'הוסף סרטון'}
            </button>
            <button type="button" onClick={() => { resetForm(); setShowForm(false) }}
              className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">ביטול</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setShowForm(true)} className="text-sm text-blue-600 hover:text-blue-800 font-medium">
          + הוסף סרטון
        </button>
      )}
    </div>
  )
}
