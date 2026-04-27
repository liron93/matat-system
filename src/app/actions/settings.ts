'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createAdminClient() as any

export async function getSetting(key: string): Promise<string | null> {
  const { data } = await db()
    .from('app_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  return (data as { value: string } | null)?.value ?? null
}

export async function getSettings(keys: string[]): Promise<Record<string, string>> {
  const { data } = await db()
    .from('app_settings')
    .select('key, value')
    .in('key', keys)
  const result: Record<string, string> = {}
  for (const row of (data ?? []) as { key: string; value: string }[]) {
    result[row.key] = row.value
  }
  return result
}

export async function saveSetting(key: string, value: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db()
    .from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) return { error: error.message }
  revalidatePath('/admin/settings')
  return {}
}

export async function saveSettings(settings: Record<string, string>): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const rows = Object.entries(settings).map(([key, value]) => ({
    key,
    value,
    updated_at: new Date().toISOString(),
  }))
  const { error } = await db()
    .from('app_settings')
    .upsert(rows, { onConflict: 'key' })
  if (error) return { error: error.message }
  revalidatePath('/admin/settings')
  return {}
}
