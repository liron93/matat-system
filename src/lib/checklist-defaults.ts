import type { ChecklistItem } from '@/types/database'

const TERMS_TEMPLATE = `תנאי שימוש ומדיניות החזרות

ברוכים הבאים לחנות [שם החנות]. השימוש באתר מהווה הסכמה לתנאים הבאים.

מדיניות החזרות: ניתן להחזיר מוצרים תוך 14 יום מיום הקבלה, בתנאי שהמוצר לא נפתח ולא נעשה בו שימוש. ההחזר יבוצע לאמצעי התשלום המקורי תוך 5-7 ימי עסקים.

אחריות: [שם החנות] אינה אחראית לנזקים עקיפים הנובעים משימוש במוצרים. כל המוצרים כפופים לאחריות היצרן בלבד.

קניין רוחני: כל התכנים, התמונות והלוגואים באתר הם רכוש [שם החנות] ואין להשתמש בהם ללא אישור בכתב.

שינויים: [שם החנות] שומרת לעצמה את הזכות לשנות תנאים אלו בכל עת. המשך השימוש באתר לאחר שינוי מהווה הסכמה לתנאים החדשים.`

const ACCESSIBILITY_TEMPLATE = `הצהרת נגישות

[שם החנות] מחויבת להנגשת השירותים הדיגיטליים שלה לכלל הציבור, לרבות אנשים עם מוגבלויות, בהתאם לתקן הישראלי 5568 ולתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013.

רמת הנגישות: אנו שואפים לעמוד ברמת נגישות AA בהתאם לתקן WCAG 2.1.

פעולות שבוצעו להנגשה:
- תמיכה בניווט מקלדת
- טקסט חלופי לתמונות
- ניגודיות צבעים תקנית
- תמיכה בקוראי מסך
- גדלי גופן ניתנים להגדלה

פרטי רכז הנגישות:
שם: [שם רכז הנגישות]
טלפון: [טלפון]
מייל: [אימייל]

הצהרה זו עודכנה בתאריך: [תאריך]`

const PRIVACY_TEMPLATE = `מדיניות פרטיות

[שם החנות] מתחייבת להגן על פרטיות לקוחותיה. מסמך זה מפרט אילו נתונים אנו אוספים וכיצד אנו משתמשים בהם.

מידע שאנו אוספים: שם, כתובת מייל, כתובת משלוח, פרטי תשלום (מוצפנים), היסטוריית הזמנות. מידע זה נדרש לצורך עיבוד ההזמנות ומתן שירות ללקוח.

שימוש במידע: המידע משמש לעיבוד הזמנות, שליחת עדכונים על הזמנה, ולצורכי שיווק (בהסכמת הלקוח בלבד). אנו לא מוכרים ולא מעבירים מידע לצד שלישי, למעט ספקי שירות הנדרשים לעיבוד ההזמנה (כגון חברות שילוח וסליקה).

זכויות הלקוח: הלקוח רשאי לבקש עיון, תיקון או מחיקה של המידע האישי שלו בכל עת, בפנייה אל [כתובת מייל שירות לקוחות].

עוגיות (Cookies): האתר משתמש בעוגיות לשיפור חוויית הגלישה ולמעקב אחר ביצועי הקמפיינים. ניתן לבטל עוגיות בהגדרות הדפדפן.`

export const DEFAULT_CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'default-0',
    text: 'פרטי דומיין',
    type: 'info',
    topic: 'צד לקוח',
    checked: false,
    template: null,
    task_kind: 'content',
    visibility: 'client',
    description: 'נא להזין את פרטי הדומיין \nספק דומיין, שם משתמש וסיסמא.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-2',
    text: 'הסרת סיסמת חנות',
    type: 'action',
    topic: 'לפני עלייה לאויר',
    checked: false,
    template: null,
    task_kind: 'personal',
    visibility: 'admin',
    description: 'אם החנות הייתה מוגנת בסיסמה בשלב הפיתוח - הסירו אותה לפני העלייה לאוויר.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-3',
    text: 'סליקה חיה',
    type: 'action',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'personal',
    visibility: 'client',
    description: 'ודאו שמערכת התשלומים עברה ממצב בדיקות (test) למצב ייצור (live).',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-4',
    text: 'Google Analytics',
    type: 'action',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'personal',
    visibility: 'client',
    description: 'חברו את חשבון Google Analytics לחנות כדי לעקוב אחרי תנועה ומכירות.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-5',
    text: 'פיקסלים (Facebook/TikTok)',
    type: 'action',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'personal',
    visibility: 'client',
    description: 'ודאו שהפיקסלים של Facebook ו/או TikTok פעילים ומקבלים נתונים.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-6',
    text: 'Redirects',
    type: 'info',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'personal',
    visibility: 'admin',
    description: 'אם יש כתובות ישנות שצריכות להפנות לחדשות - הגדירו redirects.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-7',
    text: 'תקנון',
    type: 'info',
    topic: null,
    checked: false,
    task_kind: 'content',
    visibility: 'client',
    automation_key: 'apply_terms_page',
    description: 'תקנון החנות מגדיר את תנאי השימוש, מדיניות החזרות והביטולים. ניתן להשתמש בתבנית שלנו ולהתאים אותה.',
    template: TERMS_TEMPLATE,
    client_content: null,
  },
  {
    id: 'default-accessibility',
    text: 'הצהרת נגישות',
    type: 'info',
    topic: null,
    checked: false,
    task_kind: 'content',
    visibility: 'client',
    automation_key: 'apply_accessibility_page',
    description: 'חובה חוקית בישראל. ניתן להשתמש בתבנית שלנו ולהתאים את הפרטים.',
    template: ACCESSIBILITY_TEMPLATE,
    client_content: null,
  },
  {
    id: 'default-8',
    text: 'מדיניות פרטיות',
    type: 'info',
    topic: null,
    checked: false,
    task_kind: 'content',
    visibility: 'client',
    automation_key: 'apply_privacy_page',
    description: 'מסמך המפרט כיצד אתם אוספים, מאחסנים ומשתמשים במידע של הלקוחות. חובה על פי חוק.',
    template: PRIVACY_TEMPLATE,
    client_content: null,
  },
  {
    id: 'default-footer-contact',
    text: 'אמצעי תקשורת — פוטר',
    type: 'info',
    topic: 'תוכן',
    checked: false,
    template: null,
    task_kind: 'content',
    visibility: 'client',
    description: 'פרטי ההתקשרות שיופיעו בפוטר האתר (טלפון, וואטסאפ, מייל, רשתות חברתיות, כתובת).',
    automation_key: 'apply_footer_contact',
    client_content: null,
  },
  {
    id: 'default-contact-page',
    text: 'אמצעי תקשורת — עמוד צור קשר',
    type: 'info',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'content',
    visibility: 'client',
    description: 'פרטי ההתקשרות שיופיעו בעמוד צור קשר, כולל שמות וקישורים לרשתות החברתיות.',
    automation_key: 'apply_contact_page',
    client_content: null,
  },
  {
    id: 'default-11',
    text: 'SEO בסיסי (title + meta)',
    type: 'action',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'personal',
    visibility: 'client',
    description: 'ודאו שלכל עמוד יש כותרת ותיאור מתאימים למנועי חיפוש.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-12',
    text: 'מהירות אתר תקינה',
    type: 'info',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'qa',
    visibility: 'admin',
    description: 'בדקו את מהירות האתר בכלי כמו Google PageSpeed Insights. ציון מעל 70 הוא יעד טוב.',
    automation_key: null,
    client_content: null,
  },
  {
    id: 'default-13',
    text: 'בדיקת מובייל',
    type: 'info',
    topic: null,
    checked: false,
    template: null,
    task_kind: 'qa',
    visibility: 'admin',
    description: 'גלשו באתר מהטלפון ווודאו שכל הדפים נראים ועובדים כמו שצריך.',
    automation_key: null,
    client_content: null,
  },
]
