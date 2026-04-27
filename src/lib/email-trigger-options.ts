export interface EmailTriggerOption {
  value: string
  label: string
  description: string
  stageNumber: number | null
  variables: string[]
}

export const EMAIL_TRIGGER_OPTIONS: EmailTriggerOption[] = [
  {
    value: 'project_created',
    label: 'פרויקט חדש נוצר',
    description: 'נשלח כאשר פרויקט נפתח במערכת.',
    stageNumber: null,
    variables: ['client_name', 'project_name', 'pm_name', 'portal_url'],
  },
  {
    value: 'stage_1',
    label: 'שלב 1 - קליטת פרויקט',
    description: 'נשלח כשהפרויקט נכנס לשלב 1.',
    stageNumber: 1,
    variables: ['client_name', 'project_name', 'pm_name', 'portal_url'],
  },
  {
    value: 'stage_2',
    label: 'שלב 2 - עיצוב',
    description: 'נשלח כשהפרויקט עובר לעיצוב.',
    stageNumber: 2,
    variables: ['client_name', 'project_name', 'designer_name', 'portal_url'],
  },
  {
    value: 'stage_3',
    label: 'שלב 3 - תחילת פיתוח',
    description: 'נשלח בתחילת הפיתוח.',
    stageNumber: 3,
    variables: ['client_name', 'project_name', 'estimated_end', 'portal_url'],
  },
  {
    value: 'stage_4',
    label: 'שלב 4 - פיתוח',
    description: 'עדכון התקדמות בשלב הפיתוח.',
    stageNumber: 4,
    variables: ['client_name', 'project_name', 'estimated_end', 'stage_name', 'portal_url'],
  },
  {
    value: 'stage_5',
    label: 'שלב 5 - בדיקות QA',
    description: 'נשלח במעבר לשלב בדיקות.',
    stageNumber: 5,
    variables: ['client_name', 'project_name', 'portal_url'],
  },
  {
    value: 'stage_6',
    label: 'שלב 6 - בדיקת עיצוב',
    description: 'נשלח במעבר לבדיקת עיצוב.',
    stageNumber: 6,
    variables: ['client_name', 'project_name', 'portal_url'],
  },
  {
    value: 'stage_7',
    label: 'שלב 7 - בדיקה סופית',
    description: 'נשלח לפני עלייה לאוויר.',
    stageNumber: 7,
    variables: ['client_name', 'project_name', 'portal_url'],
  },
  {
    value: 'stage_8',
    label: 'שלב 8 - עלייה לאוויר',
    description: 'נשלח כשהאתר עולה לאוויר.',
    stageNumber: 8,
    variables: ['client_name', 'project_name', 'portal_url'],
  },
  {
    value: 'task_assigned',
    label: 'משימה חדשה ללקוח',
    description: 'נשלח כשנפתחת משימה חדשה ללקוח.',
    stageNumber: null,
    variables: ['client_name', 'project_name', 'task_title', 'portal_url'],
  },
  {
    value: 'task_reminder',
    label: 'תזכורת משימה',
    description: 'נשלח לתזכורת על משימה פתוחה.',
    stageNumber: null,
    variables: ['client_name', 'project_name', 'task_title', 'portal_url'],
  },
  {
    value: 'weekly_update',
    label: 'עדכון שבועי',
    description: 'נשלח במסגרת עדכון תקופתי ללקוח.',
    stageNumber: null,
    variables: ['client_name', 'project_name', 'stage_name', 'estimated_end', 'portal_url'],
  },
]

export function getStageNumberFromTrigger(triggerType: string): number | null {
  const option = EMAIL_TRIGGER_OPTIONS.find((item) => item.value === triggerType)
  return option?.stageNumber ?? null
}

export function sortEmailTemplatesByTrigger<T extends { stage_number: number | null; name: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const stageA = a.stage_number ?? Number.POSITIVE_INFINITY
    const stageB = b.stage_number ?? Number.POSITIVE_INFINITY

    if (stageA !== stageB) {
      return stageA - stageB
    }

    return a.name.localeCompare(b.name, 'he')
  })
}
