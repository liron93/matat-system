import { createAdminClient } from '@/lib/supabase/admin'

async function getClickUpApiToken(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('app_settings')
    .select('value')
    .eq('key', 'clickup_api_token')
    .maybeSingle()
  return (data?.value as string | undefined)?.trim() ?? process.env.CLICKUP_API_TOKEN ?? ''
}

async function getClickUpSettings(): Promise<{ teamId: string; templateSpaceId: string }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('app_settings')
    .select('key, value')
    .in('key', ['clickup_team_id', 'clickup_template_space_id'])

  const map: Record<string, string> = {}
  for (const row of (data ?? []) as { key: string; value: string }[]) {
    map[row.key] = row.value
  }

  return {
    teamId: map['clickup_team_id']?.trim() ?? process.env.CLICKUP_TEAM_ID ?? '',
    templateSpaceId: map['clickup_template_space_id']?.trim() ?? process.env.CLICKUP_TEMPLATE_SPACE_ID ?? '',
  }
}

async function clickupGet<T>(path: string, token: string): Promise<T | null> {
  const response = await fetch(`https://api.clickup.com/api/v2${path}`, {
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    cache: 'no-store',
  })
  if (!response.ok) return null
  return (await response.json()) as T
}

async function clickupPost<T>(path: string, token: string, body: unknown): Promise<T> {
  const response = await fetch(`https://api.clickup.com/api/v2${path}`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  if (!response.ok) {
    const details = await response.text()
    throw new Error(`ClickUp API ${response.status}: ${details}`)
  }
  return (await response.json()) as T
}

/**
 * Creates a ClickUp Space for a new project by duplicating the template space structure.
 * Reads template lists + tasks and recreates them in the new space.
 * Returns the new Space ID, or null if ClickUp is not configured or fails.
 */
export async function createClickUpSpaceForProject(
  projectName: string,
  clientName: string,
): Promise<string | null> {
  const [token, { teamId, templateSpaceId }] = await Promise.all([
    getClickUpApiToken(),
    getClickUpSettings(),
  ])

  if (!token || !teamId) return null

  try {
    // 1. Fetch template structure (if template ID is configured)
    let templateLists: { name: string; tasks: string[] }[] = []

    if (templateSpaceId) {
      const listsData = await clickupGet<{ lists: { id: string; name: string }[] }>(
        `/space/${templateSpaceId}/list`,
        token,
      )

      if (listsData?.lists?.length) {
        const listDetails = await Promise.all(
          listsData.lists.map(async (list) => {
            const tasksData = await clickupGet<{ tasks: { name: string }[] }>(
              `/list/${list.id}/task?page=0&include_closed=true`,
              token,
            )
            return {
              name: list.name,
              tasks: (tasksData?.tasks ?? []).map((t) => t.name),
            }
          })
        )
        templateLists = listDetails
      }
    }

    // 2. Create new space
    const space = await clickupPost<{ id: string }>(
      `/team/${teamId}/space`,
      token,
      {
        name: `${clientName} — ${projectName}`,
        private: false,
        color: '#2563eb',
      },
    )

    // 3. Recreate lists + tasks from template (or default fallback)
    const listsToCreate = templateLists.length > 0
      ? templateLists
      : [{ name: 'משימות פרויקט', tasks: ['קבלת חומרים מהלקוח', 'הגדרת חנות Shopify', 'הגדרת דומיין', 'קיקאוף עם הלקוח'] }]

    await Promise.all(
      listsToCreate.map(async ({ name, tasks }) => {
        const list = await clickupPost<{ id: string }>(
          `/space/${space.id}/list`,
          token,
          { name },
        )
        await Promise.all(
          tasks.map((taskName) =>
            clickupPost(`/list/${list.id}/task`, token, { name: taskName }).catch(
              (e) => console.error(`[clickup] task "${taskName}" failed:`, e)
            )
          )
        )
      })
    )

    return space.id
  } catch (err) {
    console.error('[clickup] createClickUpSpaceForProject failed:', err)
    return null
  }
}
