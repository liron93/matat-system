'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { TutorialVideo } from '@/types/database'
import { requireAdmin } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createAdminClient() as any

export async function getTutorials(): Promise<TutorialVideo[]> {
  const { data } = await db().from('tutorial_videos').select('*').order('sort_order', { ascending: true })
  return (data ?? []) as TutorialVideo[]
}

export async function addTutorial(formData: FormData): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { data: last } = await db().from('tutorial_videos').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle()
  const nextOrder = ((last as { sort_order: number } | null)?.sort_order ?? 0) + 1

  const { error } = await db().from('tutorial_videos').insert({
    title: (formData.get('title') as string).trim(),
    video_url: (formData.get('video_url') as string).trim(),
    description: (formData.get('description') as string).trim() || null,
    sort_order: nextOrder,
  })
  if (error) return { error: error.message }
  revalidatePath('/admin/tutorials')
  revalidatePath('/tutorials')
  return {}
}

export async function updateTutorial(
  id: string,
  title: string,
  video_url: string,
  description: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db().from('tutorial_videos').update({
    title, video_url, description: description || null,
  }).eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/tutorials')
  revalidatePath('/tutorials')
  return {}
}

export async function deleteTutorial(id: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db().from('tutorial_videos').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/tutorials')
  revalidatePath('/tutorials')
  return {}
}

export async function moveTutorial(id: string, direction: 'up' | 'down'): Promise<void> {
  if (!(await requireAdmin() === null)) return
  const { data } = await db().from('tutorial_videos').select('*').order('sort_order', { ascending: true })
  const items = (data ?? []) as TutorialVideo[]
  const idx = items.findIndex((i) => i.id === id)
  if (idx < 0) return
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= items.length) return
  const a = items[idx], b = items[swapIdx]
  await db().from('tutorial_videos').update({ sort_order: b.sort_order }).eq('id', a.id)
  await db().from('tutorial_videos').update({ sort_order: a.sort_order }).eq('id', b.id)
  revalidatePath('/admin/tutorials')
  revalidatePath('/tutorials')
}
