'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { EmailTemplate } from '@/types/database'
import { requireAdmin } from '@/lib/auth'
import { EMAIL_TRIGGER_OPTIONS, getStageNumberFromTrigger, sortEmailTemplatesByTrigger } from '@/lib/email-trigger-options'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createAdminClient() as any

// ─── Default templates ────────────────────────────────────────────────────────

const DEFAULTS: Omit<EmailTemplate, 'id' | 'updated_at'>[] = [
  {
    trigger_type: 'project_created',
    stage_number: null,
    name: 'פרויקט חדש נוצר',
    subject: 'פרויקט חדש נפתח עבורכם ב-MATAT',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  שמחים להודיע על פתיחת הפרויקט <strong>{{project_name}}</strong> במערכת הפורטל שלנו.
</p>
<div style="background:#eff6ff;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #2563eb;">
  <p style="font-size:14px;font-weight:600;color:#1e40af;margin:0 0 12px;">פרטי הפרויקט שלכם</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>שם הפרויקט: <strong>{{project_name}}</strong></li>
    <li>מנהל הפרויקט: <strong>{{pm_name}}</strong></li>
    <li>גישה לפורטל: <strong>{{portal_url}}</strong></li>
  </ul>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">כניסה לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_1',
    stage_number: 1,
    name: 'שלב 1 — ברוכים הבאים',
    subject: 'ברוכים הבאים ל-MATAT — הפרויקט שלכם התקבל!',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  שמחים לבשר לכם שהפרויקט <strong>{{project_name}}</strong> התקבל רשמית למערכת שלנו ואנחנו מתחילים לעבוד!
</p>
<div style="background:#eff6ff;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #2563eb;">
  <p style="font-size:14px;font-weight:600;color:#1e40af;margin:0 0 12px;">מה הצעדים הבאים?</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>הצוות שלנו יצור איתכם קשר תוך 24 שעות</li>
    <li>נתאם פגישת קיק-אוף להבנת הצרכים שלכם</li>
    <li>נעביר אתכם לשלב העיצוב</li>
  </ul>
</div>
<p style="color:#374151;font-size:15px;margin:0 0 20px;">מנהל הפרויקט שלכם הוא <strong>{{pm_name}}</strong>, שישמח לענות על כל שאלה.</p>
<p style="color:#374151;font-size:15px;margin:0 0 24px;">ניתן לעקוב אחר התקדמות הפרויקט בכל עת דרך הפורטל שלנו:</p>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">כניסה לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_2',
    stage_number: 2,
    name: 'שלב 2 — עיצוב',
    subject: 'הפרויקט שלכם עבר לשלב העיצוב',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  חדשות טובות! הפרויקט <strong>{{project_name}}</strong> עבר לשלב העיצוב.
</p>
<div style="background:#faf5ff;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #7c3aed;">
  <p style="font-size:14px;font-weight:600;color:#6d28d9;margin:0 0 12px;">מה קורה בשלב הזה?</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>המעצב/ת שלנו יצור/תצור איתכם קשר תוך 48 שעות</li>
    <li>נציג לכם עיצוב ראשוני ונאסוף פידבק</li>
    <li>לאחר אישורכם נעבור לשלב הפיתוח</li>
  </ul>
</div>
<p style="color:#374151;font-size:15px;margin:0 0 20px;">המעצב/ת שיעבוד/תעבוד איתכם הוא/היא <strong>{{designer_name}}</strong>.</p>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">מעבר לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_3',
    stage_number: 3,
    name: 'שלב 3 — התחלת פיתוח',
    subject: 'התחלנו לפתח את האתר שלכם!',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  שלב הפיתוח של <strong>{{project_name}}</strong> החל! הצוות הטכני שלנו עובד עכשיו על האתר שלכם.
</p>
<div style="background:#f0fdf4;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #16a34a;">
  <p style="font-size:14px;font-weight:600;color:#15803d;margin:0 0 12px;">מידע חשוב</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>צפי לסיום: <strong>{{estimated_end}}</strong></li>
    <li>עדכונים שוטפים יופיעו בפורטל</li>
    <li>אם יש לנו שאלות נפנה אליכם דרך הפורטל</li>
  </ul>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">לפורטל ולמשימות שלי</a>
</div>`,
  },
  {
    trigger_type: 'stage_4',
    stage_number: 4,
    name: 'שלב 4 — פיתוח',
    subject: 'עדכון התקדמות בפיתוח — {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  רצינו לעדכן אתכם שהפרויקט <strong>{{project_name}}</strong> מתקדם בשלב הפיתוח.
</p>
<div style="background:#f9fafb;border-radius:8px;padding:20px;margin:0 0 24px;border:1px solid #e5e7eb;">
  <p style="font-size:14px;font-weight:600;color:#374151;margin:0 0 12px;">סטטוס עדכני</p>
  <p style="font-size:15px;color:#111827;margin:0;"><strong>שלב:</strong> {{stage_name}}</p>
  <p style="font-size:14px;color:#6b7280;margin:8px 0 0;"><strong>צפי סיום:</strong> {{estimated_end}}</p>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">מעבר לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_5',
    stage_number: 5,
    name: 'שלב 5 — בדיקות QA',
    subject: 'הפרויקט עבר לשלב בדיקות QA — {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  הפרויקט <strong>{{project_name}}</strong> עבר לשלב בדיקות האיכות.
</p>
<div style="background:#ecfeff;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #0891b2;">
  <p style="font-size:14px;font-weight:600;color:#0e7490;margin:0 0 12px;">מה קורה עכשיו?</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>בדיקות פונקציונליות לכל רכיבי האתר</li>
    <li>בדיקות תאימות למובייל ודפדפנים</li>
    <li>תיקוני איכות לפני השלב הבא</li>
  </ul>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">מעבר לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_6',
    stage_number: 6,
    name: 'שלב 6 — בדיקת עיצוב',
    subject: 'הפרויקט עבר לשלב בדיקת עיצוב — {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  הפרויקט <strong>{{project_name}}</strong> נמצא בשלב בדיקת העיצוב הסופית.
</p>
<div style="background:#f0fdfa;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #0d9488;">
  <p style="font-size:14px;font-weight:600;color:#0f766e;margin:0 0 12px;">מה קורה עכשיו?</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>בדיקת התאמה לעיצוב המאושר</li>
    <li>דיוק מרווחים, צבעים וטיפוגרפיה</li>
    <li>הכנה למעבר לבדיקה הסופית</li>
  </ul>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">מעבר לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_7',
    stage_number: 7,
    name: 'שלב 7 — בדיקה סופית',
    subject: 'האתר שלכם כמעט מוכן! — {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  אנחנו בשלב הבדיקה הסופית של <strong>{{project_name}}</strong> — כמעט שם!
</p>
<div style="background:#fffbeb;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #d97706;">
  <p style="font-size:14px;font-weight:600;color:#b45309;margin:0 0 12px;">מה קורה עכשיו?</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>הצוות שלנו עובר על כל פרטי האתר</li>
    <li>בדיקות תאימות מובייל ודפדפנים</li>
    <li>לאחר אישור הצוות — נקבע תאריך עלייה לאוויר</li>
  </ul>
</div>
<p style="color:#374151;font-size:15px;margin:0 0 24px;">בקרוב תקבלו עדכון סופי עם מועד העלייה לאוויר. הכינו שמפניה! 🍾</p>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">מעבר לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'stage_8',
    stage_number: 8,
    name: 'שלב 8 — עלייה לאוויר',
    subject: 'מזל טוב! האתר שלכם באוויר 🚀 — {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<div style="text-align:center;margin:0 0 28px;">
  <span style="font-size:48px;">🚀</span>
  <h1 style="font-size:24px;font-weight:800;color:#111827;margin:8px 0 4px;">האתר שלכם חי!</h1>
  <p style="color:#6b7280;font-size:15px;margin:0;">{{project_name}} עלה לאוויר בהצלחה</p>
</div>
<div style="background:#f0fdf4;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #16a34a;">
  <p style="font-size:14px;font-weight:600;color:#15803d;margin:0 0 12px;">צ׳קליסט ליום הראשון</p>
  <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
    <li>שתפו את הלינק לאתר ברשתות החברתיות שלכם</li>
    <li>ודאו שמערכת התשלומים פעילה ועובדת</li>
    <li>בדקו שמיילים אוטומטיים מגיעים</li>
    <li>עקבו אחרי ה-Analytics בימים הראשונים</li>
  </ul>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">כניסה לפורטל</a>
</div>`,
  },
  {
    trigger_type: 'task_assigned',
    stage_number: null,
    name: 'משימה חדשה — התראה ללקוח',
    subject: 'משימה חדשה בפרויקט {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  נוספה משימה חדשה עבורכם בפרויקט <strong>{{project_name}}</strong>.
</p>
<div style="background:#eff6ff;border-radius:8px;padding:16px 20px;margin:0 0 24px;border-right:4px solid #2563eb;">
  <p style="font-size:14px;color:#1e40af;margin:0 0 4px;font-weight:600;">המשימה החדשה:</p>
  <p style="font-size:15px;color:#111827;margin:0;font-weight:500;">{{task_title}}</p>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}/tasks" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">צפייה במשימה</a>
</div>`,
  },
  {
    trigger_type: 'task_reminder',
    stage_number: null,
    name: 'תזכורת משימה — איחור',
    subject: 'תזכורת: משימה ממתינה בפרויקט {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  רצינו להזכיר לכם שיש משימה פתוחה בפרויקט <strong>{{project_name}}</strong> שממתינה לטיפולכם.
</p>
<div style="background:#fef2f2;border-radius:8px;padding:16px 20px;margin:0 0 24px;border-right:4px solid #dc2626;">
  <p style="font-size:14px;color:#991b1b;margin:0 0 4px;font-weight:600;">משימה ממתינה:</p>
  <p style="font-size:15px;color:#111827;margin:0;font-weight:500;">{{task_title}}</p>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}/tasks" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">לטיפול במשימה</a>
</div>`,
  },
  {
    trigger_type: 'weekly_update',
    stage_number: null,
    name: 'עדכון שבועי',
    subject: 'עדכון שבועי — {{project_name}}',
    body_html: `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום {{client_name}},</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
  הנה העדכון השבועי שלכם על פרויקט <strong>{{project_name}}</strong>.
</p>
<div style="background:#f9fafb;border-radius:8px;padding:20px;margin:0 0 24px;border:1px solid #e5e7eb;">
  <p style="font-size:14px;font-weight:600;color:#374151;margin:0 0 12px;">סטטוס נוכחי</p>
  <p style="font-size:15px;color:#111827;margin:0;"><strong>שלב:</strong> {{stage_name}}</p>
  <p style="font-size:14px;color:#6b7280;margin:8px 0 0;"><strong>צפי סיום:</strong> {{estimated_end}}</p>
</div>
<div style="text-align:center;margin:28px 0;">
  <a href="{{portal_url}}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">מעבר לפורטל</a>
</div>`,
  },
]

// ─── Actions ──────────────────────────────────────────────────────────────────

export async function getEmailTemplates(): Promise<EmailTemplate[]> {
  const { data } = await db()
    .from('email_templates')
    .select('*')
    .order('stage_number', { ascending: true, nullsFirst: false })
  const rows = (data ?? []) as EmailTemplate[]

  // Auto-seed if empty
  if (rows.length === 0) {
    await seedEmailTemplates()
    const { data: seeded } = await db()
      .from('email_templates')
      .select('*')
      .order('stage_number', { ascending: true, nullsFirst: false })
    return ensureTemplatesCoverage((seeded ?? []) as EmailTemplate[])
  }
  return ensureTemplatesCoverage(rows)
}

export async function seedEmailTemplates(): Promise<void> {
  await db().from('email_templates').insert(DEFAULTS)
}

export async function updateEmailTemplate(
  id: string,
  subject: string,
  body_html: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { error } = await db()
    .from('email_templates')
    .update({ subject, body_html, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/admin/emails')
  return {}
}

export async function saveEmailTemplate(input: {
  id?: string
  name: string
  trigger_type: string
  stage_number: number | null
  subject: string
  body_html: string
}): Promise<{ error?: string; id?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const subject = input.subject.trim()
  const body_html = input.body_html.trim()

  if (!input.trigger_type) return { error: 'חובה לבחור טריגר לשליחת המייל' }
  if (!subject) return { error: 'נושא המייל לא יכול להיות ריק' }
  if (!body_html) return { error: 'תוכן המייל לא יכול להיות ריק' }

  const now = new Date().toISOString()
  const trigger_type = input.trigger_type
  const stage_number = input.stage_number ?? getStageNumberFromTrigger(trigger_type)
  const name = (input.name ?? '').trim() || getNameByTrigger(trigger_type)

  const templateId = input.id && !input.id.startsWith('draft:') ? input.id : undefined

  if (templateId) {
    const { data: duplicate } = await db()
      .from('email_templates')
      .select('id')
      .eq('trigger_type', trigger_type)
      .neq('id', templateId)
      .maybeSingle()

    if (duplicate) {
      return { error: 'קיימת כבר תבנית אחרת עם אותו טריגר. בחרו טריגר אחר.' }
    }

    const { error } = await db()
      .from('email_templates')
      .update({ name, trigger_type, stage_number, subject, body_html, updated_at: now })
      .eq('id', templateId)
    if (error) return { error: error.message }
    revalidatePath('/admin/emails')
    return { id: templateId }
  }

  const { data: existingByTrigger } = await db()
    .from('email_templates')
    .select('id')
    .eq('trigger_type', trigger_type)
    .maybeSingle()

  if (existingByTrigger?.id) {
    const { error } = await db()
      .from('email_templates')
      .update({ name, trigger_type, stage_number, subject, body_html, updated_at: now })
      .eq('id', existingByTrigger.id)
    if (error) return { error: error.message }
    revalidatePath('/admin/emails')
    return { id: existingByTrigger.id as string }
  }

  const { data: inserted, error } = await db()
    .from('email_templates')
    .insert({ name, trigger_type, stage_number, subject, body_html, updated_at: now })
    .select('id')
    .single()
  if (error) return { error: error.message }

  revalidatePath('/admin/emails')
  return { id: inserted?.id as string | undefined }
}

export async function sendTestEmail(
  templateId: string,
  toEmail: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const { data } = await db()
    .from('email_templates')
    .select('*')
    .eq('id', templateId)
    .maybeSingle()
  const tpl = data as EmailTemplate | null
  if (!tpl) return { error: 'תבנית לא נמצאה' }

  const { getAppUrl, sendEmailFromTemplate } = await import('@/lib/email')
  const appUrl = await getAppUrl()
  return sendEmailFromTemplate(toEmail, tpl, {
    client_name: 'לקוח לדוגמה',
    project_name: 'פרויקט לדוגמה',
    pm_name: 'ישראל ישראלי',
    designer_name: 'שרה כהן',
    estimated_end: '1 ינואר 2025',
    portal_url: appUrl,
    task_title: 'לשלוח תמונות מוצרים',
    stage_name: 'פיתוח',
  })
}

export async function sendTestEmailDraft(
  toEmail: string,
  subject: string,
  body_html: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  if (!toEmail.trim()) return { error: 'כתובת מייל חסרה' }
  if (!subject.trim()) return { error: 'נושא המייל חסר' }
  if (!body_html.trim()) return { error: 'תוכן המייל חסר' }

  const { getAppUrl, sendEmailFromTemplate } = await import('@/lib/email')
  const appUrl = await getAppUrl()
  return sendEmailFromTemplate(toEmail, {
    id: 'draft',
    trigger_type: 'draft',
    stage_number: null,
    name: 'טיוטת טסט',
    subject,
    body_html,
    updated_at: new Date().toISOString(),
  }, {
    client_name: 'לקוח לדוגמה',
    project_name: 'פרויקט לדוגמה',
    pm_name: 'ישראל ישראלי',
    designer_name: 'שרה כהן',
    estimated_end: '1 ינואר 2025',
    portal_url: appUrl,
    task_title: 'לשלוח תמונות מוצרים',
    stage_name: 'פיתוח',
  })
}

function getNameByTrigger(triggerType: string): string {
  return EMAIL_TRIGGER_OPTIONS.find((item) => item.value === triggerType)?.label ?? triggerType
}

function ensureTemplatesCoverage(templates: EmailTemplate[]): EmailTemplate[] {
  const byTrigger = new Map(templates.map((template) => [template.trigger_type, template]))
  const fullList = [...templates]

  for (const option of EMAIL_TRIGGER_OPTIONS) {
    if (byTrigger.has(option.value)) continue

    const fallback = DEFAULTS.find((item) => item.trigger_type === option.value)
    fullList.push({
      id: `draft:${option.value}`,
      trigger_type: option.value,
      stage_number: option.stageNumber,
      name: option.label,
      subject: fallback?.subject ?? `${option.label} — נושא לדוגמה`,
      body_html: fallback?.body_html ?? `<p>שלום {{client_name}},</p><p>עדכון לגבי הפרויקט {{project_name}}.</p>`,
      updated_at: new Date(0).toISOString(),
    })
  }

  return sortEmailTemplatesByTrigger(fullList)
}
