import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import { requireAdminResponse } from '@/lib/auth'

const BLUE = '#2563eb'

function wrap(body: string) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;direction:rtl;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <tr><td align="center">
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
    <tr><td style="background:${BLUE};border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
      <span style="font-size:28px;font-weight:800;color:#fff;">MATAT</span>
      <p style="margin:4px 0 0;color:#bfdbfe;font-size:13px;">סוכנות e-commerce מקצועית</p>
    </td></tr>
    <tr><td style="background:#fff;padding:40px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none;">
      ${body}
      <hr style="border:none;border-top:1px solid #f3f4f6;margin:32px 0;"/>
      <p style="font-size:12px;color:#9ca3af;margin:0;text-align:center;line-height:1.6;">המייל הזה נשלח אוטומטית ממערכת הפורטל של MATAT.</p>
    </td></tr>
  </table>
  </td></tr>
</table>`
}

function cta(text: string, url = '{{portal_url}}') {
  return `<div style="text-align:center;margin:28px 0;"><a href="${url}" style="background:${BLUE};color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">${text}</a></div>`
}

function greeting() {
  return `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 16px;">שלום {{client_name}},</p>`
}

function box(borderColor: string, bg: string, titleColor: string, title: string, items: string[]) {
  return `<div style="background:${bg};border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid ${borderColor};">
    <p style="font-size:14px;font-weight:600;color:${titleColor};margin:0 0 12px;">${title}</p>
    <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">${items.map(i => `<li>${i}</li>`).join('')}</ul>
  </div>`
}

const TEMPLATES = [
  {
    trigger_type: 'stage_1',
    stage_number: 1,
    name: 'שלב 1 — ברוכים הבאים',
    subject: 'ברוכים הבאים ל-MATAT — הפרויקט שלכם התקבל!',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">שמחים לבשר לכם שהפרויקט <strong>{{project_name}}</strong> התקבל רשמית למערכת שלנו ואנחנו מתחילים לעבוד!</p>
      ${box(BLUE,'#eff6ff','#1e40af','מה הצעדים הבאים?',['הצוות שלנו יצור איתכם קשר תוך 24 שעות','נתאם פגישת קיק-אוף להבנת הצרכים שלכם','נעביר אתכם לשלב העיצוב'])}
      <p style="color:#374151;font-size:15px;margin:0 0 20px;">מנהל הפרויקט שלכם הוא <strong>{{pm_name}}</strong>, שישמח לענות על כל שאלה.</p>
      ${cta('כניסה לפורטל')}`),
  },
  {
    trigger_type: 'stage_2',
    stage_number: 2,
    name: 'שלב 2 — עבר לעיצוב',
    subject: 'הפרויקט שלכם עבר לשלב העיצוב',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">חדשות טובות! הפרויקט <strong>{{project_name}}</strong> עבר לשלב העיצוב.</p>
      ${box('#7c3aed','#faf5ff','#6d28d9','מה קורה בשלב הזה?',['המעצב/ת שלנו יצור/תצור איתכם קשר תוך 48 שעות','נציג לכם עיצוב ראשוני ונאסוף פידבק','לאחר אישורכם נעבור לשלב הפיתוח'])}
      <p style="color:#374151;font-size:15px;margin:0 0 20px;">המעצב/ת שיעבוד/תעבוד איתכם: <strong>{{designer_name}}</strong>.</p>
      ${cta('מעבר לפורטל')}`),
  },
  {
    trigger_type: 'stage_3',
    stage_number: 3,
    name: 'שלב 3 — התחלת פיתוח',
    subject: 'התחלנו לפתח את האתר שלכם!',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">שלב הפיתוח של <strong>{{project_name}}</strong> החל! הצוות הטכני שלנו עובד עכשיו על האתר שלכם.</p>
      ${box('#16a34a','#f0fdf4','#15803d','מידע חשוב',['צפי לסיום: <strong>{{estimated_end}}</strong>','עדכונים שוטפים יופיעו בפורטל','אם יש שאלות נפנה אליכם דרך הפורטל'])}
      ${cta('לפורטל ולמשימות שלי')}`),
  },
  {
    trigger_type: 'stage_4',
    stage_number: 4,
    name: 'שלב 4 — עדכון פיתוח',
    subject: 'עדכון שבועי — {{project_name}}',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">הנה עדכון על התקדמות <strong>{{project_name}}</strong> השבוע.</p>
      ${box(BLUE,'#f9fafb','#374151','סטטוס נוכחי',['שלב: <strong>{{stage_name}}</strong>','צפי סיום: <strong>{{estimated_end}}</strong>','הצוות עובד על הפיתוח'])}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">לצפייה בעדכונים ובמשימות שלכם כנסו לפורטל:</p>
      ${cta('מעבר לפורטל')}`),
  },
  {
    trigger_type: 'stage_5',
    stage_number: 5,
    name: 'שלב 5 — בדיקות QA',
    subject: 'הפרויקט שלכם בשלב בדיקות — {{project_name}}',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">הפרויקט <strong>{{project_name}}</strong> עבר לשלב בדיקות האיכות (QA).</p>
      ${box('#0891b2','#ecfeff','#0e7490','מה קורה עכשיו?',['הצוות בודק את כל פונקציות האתר','בדיקות תאימות לדפדפנים ומובייל','לאחר הבדיקות נעבור לשלב בדיקת העיצוב'])}
      ${cta('מעבר לפורטל')}`),
  },
  {
    trigger_type: 'stage_6',
    stage_number: 6,
    name: 'שלב 6 — בדיקת עיצוב',
    subject: 'בדיקת עיצוב אחרונה — {{project_name}}',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">הפרויקט <strong>{{project_name}}</strong> נמצא בשלב בדיקת העיצוב הסופית.</p>
      ${box('#0d9488','#f0fdfa','#0f766e','מה קורה עכשיו?',['המעצב/ת עוברים על כל עמודי האתר','וידוא התאמה מושלמת לעיצוב המאושר','בקרוב נעבור לבדיקה הסופית'])}
      ${cta('מעבר לפורטל')}`),
  },
  {
    trigger_type: 'stage_7',
    stage_number: 7,
    name: 'שלב 7 — בדיקה סופית',
    subject: 'האתר שלכם כמעט מוכן! — {{project_name}}',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">אנחנו בשלב הבדיקה הסופית של <strong>{{project_name}}</strong> — כמעט שם!</p>
      ${box('#d97706','#fffbeb','#b45309','מה קורה עכשיו?',['הצוות עובר על כל פרטי האתר','בדיקות תאימות מובייל ודפדפנים','לאחר אישור הצוות — נקבע תאריך עלייה לאוויר'])}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">בקרוב תקבלו עדכון סופי עם מועד העלייה לאוויר. הכינו שמפניה! 🍾</p>
      ${cta('מעבר לפורטל')}`),
  },
  {
    trigger_type: 'stage_8',
    stage_number: 8,
    name: 'שלב 8 — עלייה לאוויר',
    subject: 'מזל טוב! האתר שלכם באוויר 🚀 — {{project_name}}',
    body_html: wrap(`${greeting()}
      <div style="text-align:center;margin:0 0 28px;"><span style="font-size:48px;">🚀</span>
        <h1 style="font-size:24px;font-weight:800;color:#111827;margin:8px 0 4px;">האתר שלכם חי!</h1>
        <p style="color:#6b7280;font-size:15px;margin:0;">{{project_name}} עלה לאוויר בהצלחה</p>
      </div>
      ${box('#16a34a','#f0fdf4','#15803d','צ׳קליסט ליום הראשון',['שתפו את הלינק לאתר ברשתות החברתיות','ודאו שמערכת התשלומים פעילה','בדקו שמיילים אוטומטיים מגיעים','עקבו אחרי ה-Analytics בימים הראשונים'])}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">הצוות שלנו זמין לתמיכה. אל תהססו לפנות אלינו בכל שאלה.</p>
      ${cta('כניסה לפורטל')}`),
  },
  {
    trigger_type: 'project_created',
    stage_number: null,
    name: 'פרויקט חדש נוצר',
    subject: 'פרויקט חדש נפתח עבורכם ב-MATAT',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">שמחים להודיע על פתיחת הפרויקט <strong>{{project_name}}</strong> במערכת הפורטל שלנו!</p>
      ${box(BLUE,'#eff6ff','#1e40af','פרטי הפרויקט שלכם',['שם הפרויקט: <strong>{{project_name}}</strong>','מנהל הפרויקט: <strong>{{pm_name}}</strong>','כניסה לפורטל: {{portal_url}}'])}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">היכנסו לפורטל כדי לעקוב אחר התקדמות הפרויקט שלכם:</p>
      ${cta('כניסה לפורטל')}`),
  },
  {
    trigger_type: 'task_assigned',
    stage_number: null,
    name: 'משימה חדשה ללקוח',
    subject: 'משימה חדשה בפרויקט {{project_name}}',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">נוספה משימה חדשה עבורכם בפרויקט <strong>{{project_name}}</strong>.</p>
      <div style="background:#eff6ff;border-radius:8px;padding:16px 20px;margin:0 0 24px;border-right:4px solid ${BLUE};">
        <p style="font-size:14px;color:#1e40af;margin:0 0 4px;font-weight:600;">המשימה החדשה:</p>
        <p style="font-size:15px;color:#111827;margin:0;font-weight:500;">{{task_title}}</p>
      </div>
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">אנא כנסו לפורטל לצפייה בפרטי המשימה ולטיפול בה:</p>
      ${cta('צפייה במשימה', '{{portal_url}}/tasks')}`),
  },
  {
    trigger_type: 'task_reminder',
    stage_number: null,
    name: 'תזכורת משימה — איחור',
    subject: 'תזכורת: משימה ממתינה בפרויקט {{project_name}}',
    body_html: wrap(`${greeting()}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">רצינו להזכיר לכם שיש משימה פתוחה בפרויקט <strong>{{project_name}}</strong> שממתינה לטיפולכם.</p>
      <div style="background:#fef2f2;border-radius:8px;padding:16px 20px;margin:0 0 24px;border-right:4px solid #dc2626;">
        <p style="font-size:14px;color:#991b1b;margin:0 0 4px;font-weight:600;">משימה ממתינה:</p>
        <p style="font-size:15px;color:#111827;margin:0;font-weight:500;">{{task_title}}</p>
      </div>
      ${cta('לטיפול במשימה', '{{portal_url}}/tasks')}`),
  },
]

export async function GET() {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const admin = createAdminClient()

  // Check if already seeded
  const { data: existing } = await admin
    .from('email_templates')
    .select('id')
    .limit(1)

  if (existing && existing.length > 0) {
    return NextResponse.json({ ok: false, message: 'Already seeded. Add ?force=1 to re-seed.' })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin as any).from('email_templates').insert(TEMPLATES)
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, count: TEMPLATES.length, message: `Seeded ${TEMPLATES.length} email templates.` })
}
