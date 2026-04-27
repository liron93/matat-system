'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function db() { return createAdminClient() as any }

async function getClickUpToken(): Promise<string> {
  const { data } = await db()
    .from('app_settings')
    .select('value')
    .eq('key', 'clickup_api_token')
    .maybeSingle()
  return (data?.value as string | undefined)?.trim() ?? process.env.CLICKUP_API_TOKEN ?? ''
}

type ClickUpUser = {
  id: number
  username: string
  email: string | null
  profilePicture: string | null
}

export async function syncWorkersFromClickUp(): Promise<{
  error?: string
  synced?: number
  names?: string[]
}> {
  const authError = await requireAdmin()
  if (authError) return authError
  const token = await getClickUpToken()
  if (!token) return { error: 'ClickUp API Token לא מוגדר בהגדרות.' }

  const response = await fetch('https://api.clickup.com/api/v2/team', {
    headers: { Authorization: token },
    cache: 'no-store',
  })

  if (!response.ok) {
    const details = await response.text()
    return { error: `שגיאת ClickUp API (${response.status}): ${details}` }
  }

  const data = (await response.json()) as {
    teams: Array<{ members: Array<{ user: ClickUpUser }> }>
  }

  const seen = new Set<number>()
  const users: ClickUpUser[] = []
  for (const team of data.teams ?? []) {
    for (const { user } of team.members ?? []) {
      if (!seen.has(user.id)) {
        seen.add(user.id)
        users.push(user)
      }
    }
  }

  if (users.length === 0) return { error: 'לא נמצאו עובדים ב-Workspace.' }

  const rows = users.map((u) => ({
    clickup_user_id: String(u.id),
    name: u.username,
    email: u.email ?? null,
    avatar_url: u.profilePicture ?? null,
  }))

  const { error } = await db()
    .from('workers')
    .upsert(rows, { onConflict: 'clickup_user_id', ignoreDuplicates: false })

  if (error) return { error: `שגיאה בשמירת העובדים: ${error.message}` }

  revalidatePath('/admin/workers')
  return { synced: rows.length, names: rows.map((r) => r.name) }
}

export async function setWorkerRole(
  workerId: string,
  role: 'pm' | 'designer' | 'developer' | null
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db()
    .from('workers')
    .update({ role, updated_at: new Date().toISOString() })
    .eq('id', workerId)

  if (error) return { error: error.message }
  revalidatePath('/admin/workers')
  return {}
}

export async function toggleWorkerActive(
  workerId: string,
  isActive: boolean
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db()
    .from('workers')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', workerId)

  if (error) return { error: error.message }
  revalidatePath('/admin/workers')
  revalidatePath('/admin/reports')
  return {}
}
