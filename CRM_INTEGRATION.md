# חיבור CRM ← מערכת ניהול MATAT
**מסמך טכני לחיבור בין שתי המערכות**

---

## הרעיון בקצרה

כשפותחים לקוח חדש ב-CRM — הוא שולח בקשה אחת (HTTP POST) למערכת MATAT.  
המערכת יוצרת אוטומטית:
- **לקוח** + חשבון כניסה לפורטל
- **פרויקט** בשלב 1 (קליטת פרויקט)

---

## פרטי ה-API

### כתובת
```
POST https://portal.matat.co.il/api/crm/sync
```

### אימות
כל בקשה חייבת לכלול Header עם מפתח סודי משותף:
```
Authorization: Bearer <CRM_API_SECRET>
```
> המפתח יישלח בנפרד בצורה מאובטחת (לא בקוד).

---

## מה שולחים (Request Body)

```json
{
  "client": {
    "name": "ישראל ישראלי",
    "email": "israel@example.com",
    "company_name": "חנות האופנה",
    "phone": "050-1234567"
  },
  "project": {
    "name": "חנות האופנה — Shopify",
    "pm_name": "רותם כהן",
    "start_date": "2026-06-01"
  }
}
```

### שדות חובה
| שדה | תיאור |
|-----|--------|
| `client.name` | שם איש הקשר |
| `client.email` | אימייל — ישמש לכניסה לפורטל הלקוח |
| `project.name` | שם הפרויקט |

### שדות אופציונליים
| שדה | תיאור |
|-----|--------|
| `client.company_name` | שם העסק |
| `client.phone` | טלפון |
| `project.pm_name` | שם מנהל הפרויקט |
| `project.designer_name` | שם המעצב/ת |
| `project.developer_name` | שם המפתח |
| `project.start_date` | תאריך פתיחה (YYYY-MM-DD) |
| `project.estimated_end` | תאריך צפי סיום (YYYY-MM-DD) |

---

## מה מקבלים בחזרה (Response)

### הצלחה (200)
```json
{
  "success": true,
  "client_id": "uuid-של-הלקוח-אצלנו",
  "project_id": "uuid-של-הפרויקט-אצלנו",
  "portal_url": "https://portal.matat.co.il/dashboard",
  "portal_password": "Xk7mN2pQ4rLw"
}
```

> `portal_password` מוחזר רק בפעם הראשונה (כשהלקוח נוצר). כדאי לשמור אותו ב-CRM ולשלוח ללקוח.  
> אם הלקוח כבר קיים (לפי אימייל) — הפרויקט נוסף לחשבון הקיים ואין סיסמה בתשובה.

### שגיאות אפשריות
| קוד | משמעות |
|-----|--------|
| `401` | מפתח API שגוי |
| `422` | שדות חסרים |
| `500` | שגיאה פנימית |

---

## דוגמת קוד — Next.js / Node

```typescript
async function createMatatProject(clientData: {
  name: string
  email: string
  company_name?: string
  phone?: string
  projectName: string
  pmName?: string
}) {
  const response = await fetch('https://portal.matat.co.il/api/crm/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.MATAT_CRM_SECRET}`,
    },
    body: JSON.stringify({
      client: {
        name: clientData.name,
        email: clientData.email,
        company_name: clientData.company_name,
        phone: clientData.phone,
      },
      project: {
        name: clientData.projectName,
        pm_name: clientData.pmName,
        start_date: new Date().toISOString().slice(0, 10),
      },
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(`MATAT sync failed: ${error.error}`)
  }

  return response.json()
  // { success, client_id, project_id, portal_url, portal_password? }
}
```

---

## איפה לקרוא לפונקציה

מומלץ לקרוא לפונקציה ב-CRM ברגע שסטטוס הלקוח עובר ל-**"עסקה נסגרה"** (או כל טריגר מתאים).

---

## הגדרת env var ב-CRM

יש להוסיף ל-.env של ה-CRM:
```
MATAT_CRM_SECRET=<המפתח שתקבל>
```

---

## הגדרת env var במערכת MATAT

יש להוסיף ל-.env.local של מערכת MATAT:
```
CRM_API_SECRET=<אותו מפתח>
```

> המפתח צריך להיות זהה בשני הצדדים. ניתן לייצר מפתח חזק בטרמינל:
> ```bash
> openssl rand -base64 32
> ```

---

## שאלות?

ניתן לפנות ל-Liron — המערכת מוכנה מצד MATAT, ממתינים לחיבור מצד ה-CRM.
