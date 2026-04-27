'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { FaqCategory, FaqItem } from '@/types/database'
import { requireAdmin } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createAdminClient() as any

// ── Categories ─────────────────────────────────────────────────

export async function getFaqCategories(): Promise<FaqCategory[]> {
  const { data } = await db().from('faq_categories').select('*').order('sort_order', { ascending: true })
  return (data ?? []) as FaqCategory[]
}

export async function addFaqCategory(name: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { data: last } = await db().from('faq_categories').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle()
  const nextOrder = ((last as { sort_order: number } | null)?.sort_order ?? 0) + 1
  const { error } = await db().from('faq_categories').insert({ name: name.trim(), sort_order: nextOrder })
  if (error) return { error: error.message }
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
  return {}
}

export async function updateFaqCategory(id: string, name: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db().from('faq_categories').update({ name: name.trim() }).eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
  return {}
}

export async function deleteFaqCategory(id: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  // Nullify items in this category first
  await db().from('faq_items').update({ category_id: null }).eq('category_id', id)
  const { error } = await db().from('faq_categories').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
  return {}
}

export async function moveFaqCategory(id: string, direction: 'up' | 'down'): Promise<void> {
  if (!(await requireAdmin() === null)) return
  const { data } = await db().from('faq_categories').select('*').order('sort_order', { ascending: true })
  const cats = (data ?? []) as FaqCategory[]
  const idx = cats.findIndex((c) => c.id === id)
  if (idx < 0) return
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= cats.length) return
  const a = cats[idx], b = cats[swapIdx]
  await db().from('faq_categories').update({ sort_order: b.sort_order }).eq('id', a.id)
  await db().from('faq_categories').update({ sort_order: a.sort_order }).eq('id', b.id)
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
}

// ── Items ──────────────────────────────────────────────────────

export async function getFaqItems(): Promise<FaqItem[]> {
  const { data } = await db().from('faq_items').select('*').order('sort_order', { ascending: true })
  return (data ?? []) as FaqItem[]
}

export async function addFaqItem(formData: FormData): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const categoryId = (formData.get('category_id') as string | null) || null
  const { data: last } = await db()
    .from('faq_items').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle()
  const nextOrder = ((last as { sort_order: number } | null)?.sort_order ?? 0) + 1

  const { error } = await db().from('faq_items').insert({
    question: (formData.get('question') as string).trim(),
    answer: (formData.get('answer') as string).trim(),
    sort_order: nextOrder,
    category_id: categoryId,
  })
  if (error) return { error: error.message }
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
  return {}
}

export async function updateFaqItem(
  id: string,
  question: string,
  answer: string,
  category_id?: string | null
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const update: Record<string, unknown> = { question, answer }
  if (category_id !== undefined) update.category_id = category_id
  const { error } = await db().from('faq_items').update(update).eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
  return {}
}

export async function deleteFaqItem(id: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db().from('faq_items').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
  return {}
}

export async function moveFaqItem(id: string, direction: 'up' | 'down'): Promise<void> {
  if (!(await requireAdmin() === null)) return
  const { data } = await db().from('faq_items').select('*').order('sort_order', { ascending: true })
  const items = (data ?? []) as FaqItem[]
  const idx = items.findIndex((i) => i.id === id)
  if (idx < 0) return
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= items.length) return

  const a = items[idx]
  const b = items[swapIdx]
  await db().from('faq_items').update({ sort_order: b.sort_order }).eq('id', a.id)
  await db().from('faq_items').update({ sort_order: a.sort_order }).eq('id', b.id)
  revalidatePath('/admin/faq')
  revalidatePath('/faq')
}
