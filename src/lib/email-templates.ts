export interface EmailVars {
  client_name: string
  project_name: string
  pm_name?: string | null
  designer_name?: string | null
  estimated_end?: string | null
  portal_url: string
  stage_name?: string
  task_title?: string
}

function formatDate(date: string | null | undefined): string {
  if (!date) return 'לא נקבע'
  return new Intl.DateTimeFormat('he-IL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(date))
}

// ─── Base layout ──────────────────────────────────────────────────────────────

function layout(content: string): string {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;direction:rtl;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <!-- Header -->
          <tr>
            <td style="background:#2563eb;border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
              <span style="font-size:28px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">MATAT</span>
              <p style="margin:4px 0 0;color:#bfdbfe;font-size:13px;">סוכנות e-commerce מקצועית</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="background:#ffffff;padding:40px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none;">
              ${content}
              <!-- Footer -->
              <hr style="border:none;border-top:1px solid #f3f4f6;margin:32px 0;" />
              <p style="font-size:12px;color:#9ca3af;margin:0;text-align:center;line-height:1.6;">
                המייל הזה נשלח אוטומטית ממערכת הפורטל של MATAT.<br/>
                לשאלות פנו אל הצוות שלנו.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function ctaButton(text: string, url: string): string {
  return `<div style="text-align:center;margin:28px 0;">
    <a href="${url}" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;display:inline-block;">
      ${text}
    </a>
  </div>`
}

function greeting(name: string): string {
  return `<p style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px;">שלום ${name},</p>`
}

// ─── Stage email templates ────────────────────────────────────────────────────

export function stage1Email(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `ברוכים הבאים ל-MATAT — הפרויקט שלכם התקבל!`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        שמחים לבשר לכם שהפרויקט <strong>${v.project_name}</strong> התקבל רשמית למערכת שלנו ואנחנו מתחילים לעבוד!
      </p>
      <div style="background:#eff6ff;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #2563eb;">
        <p style="font-size:14px;font-weight:600;color:#1e40af;margin:0 0 12px;">מה הצעדים הבאים?</p>
        <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
          <li>הצוות שלנו יצור איתכם קשר תוך 24 שעות</li>
          <li>נתאם פגישת קיק-אוף להבנת הצרכים שלכם</li>
          <li>נעביר אתכם לשלב העיצוב</li>
        </ul>
      </div>
      ${v.pm_name ? `<p style="color:#374151;font-size:15px;margin:0 0 20px;">מנהל הפרויקט שלכם הוא <strong>${v.pm_name}</strong>, שישמח לענות על כל שאלה.</p>` : ''}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        ניתן לעקוב אחר התקדמות הפרויקט בכל עת דרך הפורטל שלנו:
      </p>
      ${ctaButton('כניסה לפורטל', v.portal_url)}
    `),
  }
}

export function stage2Email(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `הפרויקט שלכם עבר לשלב העיצוב`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        חדשות טובות! הפרויקט <strong>${v.project_name}</strong> עבר לשלב העיצוב.
      </p>
      <div style="background:#faf5ff;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #7c3aed;">
        <p style="font-size:14px;font-weight:600;color:#6d28d9;margin:0 0 12px;">מה קורה בשלב הזה?</p>
        <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
          <li>המעצב/ת שלנו יצור/תצור איתכם קשר תוך 48 שעות</li>
          <li>נציג לכם עיצוב ראשוני ונאסוף פידבק</li>
          <li>לאחר אישורכם נעבור לשלב הפיתוח</li>
        </ul>
      </div>
      ${v.designer_name ? `<p style="color:#374151;font-size:15px;margin:0 0 20px;">המעצב/ת שיעבוד/תעבוד איתכם הוא/היא <strong>${v.designer_name}</strong>.</p>` : ''}
      ${ctaButton('מעבר לפורטל', v.portal_url)}
    `),
  }
}

export function stage3Email(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `התחלנו לפתח את האתר שלכם!`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        שלב הפיתוח של <strong>${v.project_name}</strong> החל! הצוות הטכני שלנו עובד עכשיו על האתר שלכם.
      </p>
      <div style="background:#f0fdf4;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #16a34a;">
        <p style="font-size:14px;font-weight:600;color:#15803d;margin:0 0 12px;">מידע חשוב</p>
        <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
          ${v.estimated_end ? `<li>צפי לסיום: <strong>${formatDate(v.estimated_end)}</strong></li>` : ''}
          <li>עדכונים שוטפים יופיעו בפורטל</li>
          <li>אם יש לנו שאלות נפנה אליכם דרך הפורטל</li>
        </ul>
      </div>
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        בדקו את הפורטל לעיון במשימות שהוגדרו עבורכם — השלמתן תאפשר לנו להמשיך בקצב:
      </p>
      ${ctaButton('לפורטל ולמשימות שלי', v.portal_url)}
    `),
  }
}

export function stage7Email(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `האתר שלכם כמעט מוכן! — ${v.project_name}`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        אנחנו בשלב הבדיקה הסופית של <strong>${v.project_name}</strong> — כמעט שם!
      </p>
      <div style="background:#fffbeb;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #d97706;">
        <p style="font-size:14px;font-weight:600;color:#b45309;margin:0 0 12px;">מה קורה עכשיו?</p>
        <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
          <li>הצוות שלנו עובר על כל פרטי האתר</li>
          <li>בדיקות תאימות מובייל ודפדפנים</li>
          <li>לאחר אישור הצוות — נקבע תאריך עלייה לאוויר</li>
        </ul>
      </div>
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        בקרוב תקבלו עדכון סופי עם מועד העלייה לאוויר. הכינו שמפניה! 🍾
      </p>
      ${ctaButton('מעבר לפורטל', v.portal_url)}
    `),
  }
}

export function stage8Email(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `מזל טוב! האתר שלכם באוויר 🚀 — ${v.project_name}`,
    html: layout(`
      ${greeting(v.client_name)}
      <div style="text-align:center;margin:0 0 28px;">
        <span style="font-size:48px;">🚀</span>
        <h1 style="font-size:24px;font-weight:800;color:#111827;margin:8px 0 4px;">האתר שלכם חי!</h1>
        <p style="color:#6b7280;font-size:15px;margin:0;">${v.project_name} עלה לאוויר בהצלחה</p>
      </div>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px;">
        מזל טוב! <strong>${v.project_name}</strong> פעיל ומוכן לקבל לקוחות. זה הרגע שחיכינו לו!
      </p>
      <div style="background:#f0fdf4;border-radius:8px;padding:20px;margin:0 0 24px;border-right:4px solid #16a34a;">
        <p style="font-size:14px;font-weight:600;color:#15803d;margin:0 0 12px;">צ׳קליסט ליום הראשון</p>
        <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
          <li>שתפו את הלינק לאתר ברשתות החברתיות שלכם</li>
          <li>ודאו שמערכת התשלומים פעילה ועובדת</li>
          <li>בדקו שמיילים אוטומטיים (אישור הזמנה) מגיעים</li>
          <li>עקבו אחרי ה-Analytics בימים הראשונים</li>
        </ul>
      </div>
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        הצוות שלנו זמין לתמיכה. אל תהססו לפנות אלינו בכל שאלה.
      </p>
      ${ctaButton('כניסה לפורטל', v.portal_url)}
    `),
  }
}

export function taskReminderEmail(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `תזכורת: משימה ממתינה בפרויקט ${v.project_name}`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        רצינו להזכיר לכם שיש משימה פתוחה בפרויקט <strong>${v.project_name}</strong> שממתינה לטיפולכם.
      </p>
      ${v.task_title ? `
      <div style="background:#fef2f2;border-radius:8px;padding:16px 20px;margin:0 0 24px;border-right:4px solid #dc2626;">
        <p style="font-size:14px;color:#991b1b;margin:0 0 4px;font-weight:600;">משימה ממתינה:</p>
        <p style="font-size:15px;color:#111827;margin:0;font-weight:500;">${v.task_title}</p>
      </div>` : ''}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        השלמת המשימה תאפשר לצוות שלנו להמשיך בקצב. לחצו כאן לפתיחת הפורטל:
      </p>
      ${ctaButton('לטיפול במשימה', `${v.portal_url}/tasks`)}
    `),
  }
}

export function taskAssignedEmail(v: EmailVars): { subject: string; html: string } {
  return {
    subject: `משימה חדשה בפרויקט ${v.project_name}`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        נוספה משימה חדשה עבורכם בפרויקט <strong>${v.project_name}</strong>.
      </p>
      ${v.task_title ? `
      <div style="background:#eff6ff;border-radius:8px;padding:16px 20px;margin:0 0 24px;border-right:4px solid #2563eb;">
        <p style="font-size:14px;color:#1e40af;margin:0 0 4px;font-weight:600;">המשימה החדשה:</p>
        <p style="font-size:15px;color:#111827;margin:0;font-weight:500;">${v.task_title}</p>
      </div>` : ''}
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        אנא כנסו לפורטל לצפייה בפרטי המשימה ולטיפול בה:
      </p>
      ${ctaButton('צפייה במשימה', `${v.portal_url}/tasks`)}
    `),
  }
}

export function weeklyUpdateEmail(v: EmailVars & { stage_name: string }): { subject: string; html: string } {
  return {
    subject: `עדכון שבועי — ${v.project_name}`,
    html: layout(`
      ${greeting(v.client_name)}
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px;">
        הנה העדכון השבועי שלכם על פרויקט <strong>${v.project_name}</strong>.
      </p>
      <div style="background:#f9fafb;border-radius:8px;padding:20px;margin:0 0 24px;border:1px solid #e5e7eb;">
        <p style="font-size:14px;font-weight:600;color:#374151;margin:0 0 12px;">סטטוס נוכחי</p>
        <p style="font-size:15px;color:#111827;margin:0;"><strong>שלב:</strong> ${v.stage_name}</p>
        ${v.estimated_end ? `<p style="font-size:14px;color:#6b7280;margin:8px 0 0;"><strong>צפי סיום:</strong> ${formatDate(v.estimated_end)}</p>` : ''}
      </div>
      <p style="color:#374151;font-size:15px;margin:0 0 24px;">
        לצפייה בכל העדכונים והמשימות שלכם כנסו לפורטל:
      </p>
      ${ctaButton('מעבר לפורטל', v.portal_url)}
    `),
  }
}
