import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, renderEmailLayout, getAppUrl } from '@/lib/email'

/**
 * GET /api/cron/onboarding
 *
 * Daily cron job (runs at 09:00 Israel time via vercel.json).
 * Sends any pending onboarding emails whose scheduled_for <= today.
 *
 * Email sequence per project:
 *   Day 1 — Welcome + portal intro
 *   Day 3 — What the team is working on
 *   Day 7 — What the client needs to prepare for the next stage
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any

  // Respect the onboarding_enabled toggle (super admin can disable)
  const { data: toggleRow } = await admin
    .from('app_settings')
    .select('value')
    .eq('key', 'onboarding_enabled')
    .maybeSingle()
  if ((toggleRow?.value as string | undefined) === 'false') {
    return NextResponse.json({ success: true, skipped: 'onboarding disabled' })
  }

  const today = new Date().toISOString().slice(0, 10)

  const { data: pending } = await admin
    .from('onboarding_emails')
    .select(`
      id,
      day_number,
      project_id,
      client_id,
      projects ( name, client_name, pm_name, current_stage ),
      clients ( email, name )
    `)
    .lte('scheduled_for', today)
    .is('sent_at', null)

  const rows = (pending ?? []) as OnboardingRow[]
  const results = { sent: 0, failed: 0, skipped: 0 }

  for (const row of rows) {
    const project = row.projects
    const client = row.clients

    if (!client?.email || !project?.name) {
      results.skipped += 1
      continue
    }

    const appUrl = await getAppUrl()
    const html = buildOnboardingEmail(row.day_number, {
      clientName: client.name,
      projectName: project.name,
      pmName: project.pm_name ?? null,
      portalUrl: `${appUrl}/dashboard`,
    })

    if (!html) {
      results.skipped += 1
      continue
    }

    const { error } = await sendEmail({
      to: client.email,
      subject: getSubject(row.day_number, project.name),
      html,
    })

    if (error) {
      console.error(`[onboarding] day ${row.day_number} email failed for project ${row.project_id}:`, error)
      results.failed += 1
    } else {
      await admin
        .from('onboarding_emails')
        .update({ sent_at: new Date().toISOString() })
        .eq('id', row.id)
      results.sent += 1
    }
  }

  return NextResponse.json({ success: true, today, ...results })
}

// ─── Types ────────────────────────────────────────────────────────────────────

type OnboardingRow = {
  id: string
  day_number: 1 | 3 | 7
  project_id: string
  client_id: string
  projects: { name: string; client_name: string; pm_name: string | null; current_stage: number } | null
  clients: { email: string; name: string } | null
}

// ─── Email content ────────────────────────────────────────────────────────────

function getSubject(day: number, projectName: string): string {
  switch (day) {
    case 1: return `ברוכים הבאים לפורטל MATAT — ${projectName}`
    case 3: return `עדכון ראשון מהצוות — ${projectName}`
    case 7: return `מה להכין לשלב הבא — ${projectName}`
    default: return `עדכון פרויקט — ${projectName}`
  }
}

function buildOnboardingEmail(
  day: number,
  ctx: { clientName: string; projectName: string; pmName: string | null; portalUrl: string },
): string | null {
  const { clientName, projectName, pmName, portalUrl } = ctx

  if (day === 1) {
    return renderEmailLayout(`
      <div dir="rtl" style="text-align:right;">
        <h1 style="font-size:22px;color:#111827;margin:0 0 12px;">שמחים שאתם איתנו! 🎉</h1>
        <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 20px;">
          שלום ${clientName},<br/>
          הפרויקט <strong>${projectName}</strong> נמצא עכשיו בשלב קליטת פרויקט — הצוות שלנו מתחיל לעבוד.
        </p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 24px;">
          <p style="font-size:14px;font-weight:700;color:#166534;margin:0 0 10px;">מה קורה עכשיו?</p>
          <ul style="margin:0;padding-right:18px;color:#374151;font-size:14px;line-height:2;">
            <li>הגדרת חנות ה-Shopify הבסיסית</li>
            <li>בחינת הדרישות והחזון שלכם</li>
            <li>הכנת תוכנית עבודה ראשונית</li>
          </ul>
        </div>
        <p style="font-size:14px;color:#374151;margin:0 0 20px;">
          הפורטל שלנו מאפשר לכם לעקוב אחרי כל שלב בזמן אמת — מומלץ לסמן אותו לעמוד הבית.
        </p>
        <a href="${portalUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;padding:14px 28px;font-size:15px;font-weight:700;">
          פתיחת הפורטל
        </a>
      </div>
    `)
  }

  if (day === 3) {
    return renderEmailLayout(`
      <div dir="rtl" style="text-align:right;">
        <h1 style="font-size:22px;color:#111827;margin:0 0 12px;">עדכון ראשון מהצוות 👋</h1>
        <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 20px;">
          שלום ${clientName},<br/>
          3 ימים עברו מאז פתיחת הפרויקט <strong>${projectName}</strong> — הנה מה שקורה מאחורי הקלעים:
        </p>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:20px;margin:0 0 24px;">
          <p style="font-size:14px;font-weight:700;color:#1d4ed8;margin:0 0 10px;">הצוות עובד על:</p>
          <ul style="margin:0;padding-right:18px;color:#374151;font-size:14px;line-height:2;">
            <li>הגדרות ראשוניות של חנות ה-Shopify</li>
            <li>ניתוח הדרישות ובניית לוח זמנים</li>
            <li>תיאום עם ${pmName ?? 'מנהל הפרויקט'} על הצעדים הבאים</li>
          </ul>
        </div>
        <p style="font-size:14px;color:#374151;margin:0 0 20px;">
          יש לכם שאלות? בדקו את הפורטל — שם תמצאו את כל העדכונים.
        </p>
        <a href="${portalUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;padding:14px 28px;font-size:15px;font-weight:700;">
          צפייה בעדכונים
        </a>
      </div>
    `)
  }

  if (day === 7) {
    return renderEmailLayout(`
      <div dir="rtl" style="text-align:right;">
        <h1 style="font-size:22px;color:#111827;margin:0 0 12px;">שבוע ראשון — מה הלאה? 🚀</h1>
        <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 20px;">
          שלום ${clientName},<br/>
          שבוע חלף מאז פתיחת הפרויקט <strong>${projectName}</strong>. בקרוב נעבור לשלב העיצוב.
        </p>
        <div style="background:#fefce8;border:1px solid #fef08a;border-radius:12px;padding:20px;margin:0 0 24px;">
          <p style="font-size:14px;font-weight:700;color:#854d0e;margin:0 0 10px;">⏳ כדי שנוכל להתקדם — נשמח שתכינו:</p>
          <ul style="margin:0;padding-right:18px;color:#374151;font-size:14px;line-height:2;">
            <li>לוגו בפורמט SVG או PNG ברזולוציה גבוהה</li>
            <li>פלטת צבעים / מותג (אם יש)</li>
            <li>טקסטים ראשיים לעמוד הבית</li>
            <li>תמונות מוצרים ראשיות</li>
          </ul>
        </div>
        <p style="font-size:14px;color:#374151;margin:0 0 20px;">
          ניתן לצרף חומרים ישירות דרך הפורטל או לשלוח ל-${pmName ?? 'מנהל הפרויקט'} ישירות.
        </p>
        <a href="${portalUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;padding:14px 28px;font-size:15px;font-weight:700;">
          כניסה לפורטל
        </a>
      </div>
    `)
  }

  return null
}
