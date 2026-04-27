import { createAdminClient } from '@/lib/supabase/admin'

export type TeamsMessage = {
  id: string
  createdDateTime: string
  body: { content: string; contentType: 'text' | 'html' }
  from: { user: { displayName: string | null } | null } | null
}

async function getMicrosoftCredentials() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('app_settings')
    .select('key, value')
    .in('key', ['microsoft_tenant_id', 'microsoft_client_id', 'microsoft_client_secret'])

  const map: Record<string, string> = {}
  for (const row of (data ?? []) as { key: string; value: string }[]) {
    map[row.key] = row.value
  }

  return {
    tenantId: map['microsoft_tenant_id'] ?? process.env.MICROSOFT_TENANT_ID ?? '',
    clientId: map['microsoft_client_id'] ?? process.env.MICROSOFT_CLIENT_ID ?? '',
    clientSecret: map['microsoft_client_secret'] ?? process.env.MICROSOFT_CLIENT_SECRET ?? '',
  }
}

async function getAccessToken(): Promise<string> {
  const { tenantId, clientId, clientSecret } = await getMicrosoftCredentials()
  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('הגדרות Microsoft Azure חסרות. יש להגדיר Tenant ID, Client ID ו-Client Secret בהגדרות המערכת.')
  }

  const response = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://graph.microsoft.com/.default',
      }),
      cache: 'no-store',
    }
  )

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`שגיאת אימות Microsoft: ${details}`)
  }

  const data = (await response.json()) as { access_token: string }
  return data.access_token
}

async function graphFetch<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!response.ok) {
    const details = await response.text()
    throw new Error(`Graph API ${response.status}: ${details}`)
  }
  return response.json() as Promise<T>
}

export async function getTeamChannels(
  groupId: string
): Promise<Array<{ id: string; displayName: string }>> {
  const token = await getAccessToken()
  const data = await graphFetch<{ value: Array<{ id: string; displayName: string }> }>(
    `/teams/${groupId}/channels`,
    token
  )
  return data.value ?? []
}

export async function getChannelMessages(
  groupId: string,
  channelId: string,
  sinceDays = 7
): Promise<TeamsMessage[]> {
  const token = await getAccessToken()
  const since = new Date()
  since.setDate(since.getDate() - sinceDays)
  const sinceIso = since.toISOString()

  const data = await graphFetch<{ value: TeamsMessage[] }>(
    `/teams/${groupId}/channels/${channelId}/messages?$top=100`,
    token
  )

  return (data.value ?? []).filter((m) => m.createdDateTime >= sinceIso)
}

// Parse DD.MM date from the start of a message (e.g. "22.04 ...", "05.03 ...")
export function parseDailyUpdateDate(text: string): { date: string; content: string } | null {
  const match = text.trim().match(/^(\d{1,2})\.(\d{1,2})\s+([\s\S]+)$/)
  if (!match) return null
  const day = match[1].padStart(2, '0')
  const month = match[2].padStart(2, '0')
  const year = new Date().getFullYear()
  return { date: `${year}-${month}-${day}`, content: match[3].trim() }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

async function getAnthropicApiKey(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('app_settings')
    .select('value')
    .eq('key', 'anthropic_api_key')
    .maybeSingle()
  return (data?.value as string | undefined)?.trim() ?? process.env.ANTHROPIC_API_KEY ?? ''
}

export async function filterMessageForClient(rawText: string): Promise<string> {
  const apiKey = await getAnthropicApiKey()
  if (!apiKey) {
    return rawText
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: `אתה עוזר שמסנן עדכוני עבודה לשיתוף עם לקוח.

הנה עדכון עבודה פנימי מצוות הפיתוח:
---
${rawText}
---

משימה:
1. הסר כל מידע פנימי: ישיבות צוות, בעיות טכניות פנימיות, שמות עובדים, קישורים פנימיים
2. השאר רק התקדמות שרלוונטית ללקוח: פיצ'רים שהושלמו, עמודים שנבנו, שינויים שנעשו
3. כתוב עברית תקינה, ברורה ומקצועית
4. אם אין דבר שרלוונטי ללקוח — החזר רק: [ללא עדכון ללקוח]
5. פורמט: רשימת נקודות קצרות, כל נקודה מתחילה ב-•

החזר רק את הטקסט המסונן, ללא הסברים.`,
        },
      ],
    }),
    cache: 'no-store',
  })

  if (!response.ok) return rawText

  const data = (await response.json()) as {
    content: Array<{ type: string; text: string }>
  }
  const text = data.content?.[0]?.text?.trim() ?? rawText
  return text === '[ללא עדכון ללקוח]' ? '' : text
}

export type SyncResult = {
  processed: number
  saved: number
  skipped: number
  errors: string[]
}

export async function syncTeamsMessagesToJournal(
  projectId: string,
  groupId: string,
  channelId: string,
  sinceDays = 7
): Promise<SyncResult> {
  const result: SyncResult = { processed: 0, saved: 0, skipped: 0, errors: [] }

  const messages = await getChannelMessages(groupId, channelId, sinceDays)

  for (const msg of messages) {
    const rawContent =
      msg.body.contentType === 'html' ? stripHtml(msg.body.content) : msg.body.content
    const parsed = parseDailyUpdateDate(rawContent)
    if (!parsed) {
      result.skipped += 1
      continue
    }
    result.processed += 1

    try {
      const filtered = await filterMessageForClient(parsed.content)
      if (!filtered.trim()) {
        result.skipped += 1
        continue
      }

      const workItems = filtered
        .split('\n')
        .map((line) => line.replace(/^[•\-\*]\s*/, '').trim())
        .filter(Boolean)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = createAdminClient() as any
      const senderName =
        msg.from?.user?.displayName?.trim() ?? 'Teams'

      const { error } = await db.from('work_journal_entries').upsert(
        {
          project_id: projectId,
          worker_name: senderName,
          entry_date: parsed.date,
          work_items: workItems,
        },
        { onConflict: 'project_id,worker_name,entry_date' }
      )

      if (error) {
        result.errors.push(`${parsed.date}: ${error.message}`)
      } else {
        result.saved += 1
      }
    } catch (e) {
      result.errors.push(e instanceof Error ? e.message : 'שגיאה לא ידועה')
    }
  }

  return result
}
