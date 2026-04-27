import { Resend } from 'resend'
import { createAdminClient } from '@/lib/supabase/admin'
import type { EmailTemplate } from '@/types/database'

async function getEmailConfig() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('app_settings')
    .select('key, value')
    .in('key', ['resend_api_key', 'email_from', 'app_url'])
  const map: Record<string, string> = {}
  for (const row of (data ?? []) as { key: string; value: string }[]) {
    map[row.key] = row.value
  }
  return {
    apiKey: map['resend_api_key'] ?? process.env.RESEND_API_KEY ?? '',
    from: map['email_from'] ?? process.env.EMAIL_FROM ?? 'noreply@matat.co.il',
    appUrl: map['app_url'] ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  }
}

export async function getAppUrl() {
  const config = await getEmailConfig()
  return config.appUrl
}

// ─── Layout wrapper ───────────────────────────────────────────────────────────

export function renderEmailLayout(content: string): string {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;direction:rtl;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr>
          <td style="background:#2563eb;border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
            <span style="font-size:28px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">MATAT</span>
            <p style="margin:4px 0 0;color:#bfdbfe;font-size:13px;">סוכנות e-commerce מקצועית</p>
          </td>
        </tr>
        <tr>
          <td style="background:#ffffff;padding:40px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none;">
            ${content}
            <hr style="border:none;border-top:1px solid #f3f4f6;margin:32px 0;"/>
            <p style="font-size:12px;color:#9ca3af;margin:0;text-align:center;line-height:1.6;">
              המייל הזה נשלח אוטומטית ממערכת הפורטל של MATAT.<br/>לשאלות פנו אל הצוות שלנו.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

// ─── Variable substitution ────────────────────────────────────────────────────

export function applyVars(
  text: string,
  vars: Record<string, string | null | undefined>
): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? '')
}

// ─── Core send function ───────────────────────────────────────────────────────

export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string | string[]
  subject: string
  html: string
}): Promise<{ error?: string }> {
  const config = await getEmailConfig()
  if (!config.apiKey) {
    return { error: 'Resend API Key לא מוגדר. הגדירו אותו בהגדרות המערכת.' }
  }

  const resend = new Resend(config.apiKey)

  try {
    const { data, error } = await resend.emails.send({
      from: `MATAT <${config.from}>`,
      to,
      subject,
      html,
    })

    if (error) {
      console.error('[email] Send failed:', error)
      return { error: error.message ?? 'שליחת המייל נכשלה ב-Resend' }
    }

    if (!data?.id) {
      return { error: 'Resend לא החזיר מזהה מייל. בדקו את הגדרות הדומיין והשולח.' }
    }
  } catch (err) {
    console.error('[email] Unexpected send failure:', err)
    return {
      error: err instanceof Error ? err.message : 'שגיאה לא צפויה בשליחת מייל',
    }
  }

  return {}
}

// ─── DB template sender ───────────────────────────────────────────────────────

export async function sendEmailFromTemplate(
  to: string,
  template: EmailTemplate,
  vars: Record<string, string | null | undefined>
): Promise<{ error?: string }> {
  const subject = applyVars(template.subject, vars)
  const bodyHtml = applyVars(template.body_html, vars)
  return sendEmail({ to, subject, html: renderEmailLayout(bodyHtml) })
}

// ─── Fetch template from DB + send ───────────────────────────────────────────

export async function sendTemplateByTrigger(
  triggerType: string,
  to: string,
  vars: Record<string, string | null | undefined>
): Promise<boolean> {
  try {
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const { data } = await createAdminClient()
      .from('email_templates')
      .select('*')
      .eq('trigger_type', triggerType)
      .maybeSingle()

    if (!data) {
      console.warn(`[email] No template found for trigger: ${triggerType}`)
      return false
    }

    await sendEmailFromTemplate(to, data as EmailTemplate, vars)
    return true
  } catch (err) {
    console.error(`[email] sendTemplateByTrigger(${triggerType}) failed:`, err)
    return false
  }
}
