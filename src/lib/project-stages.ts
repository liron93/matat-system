import type { Project } from '@/types/database'

export const PROJECT_STAGES = [
  { number: 1, name: 'קליטת פרויקט' },
  { number: 2, name: 'עיצוב' },
  { number: 3, name: 'התחלת פיתוח' },
  { number: 4, name: 'פיתוח' },
  { number: 5, name: 'בדיקות QA' },
  { number: 6, name: 'בדיקת עיצוב' },
  { number: 7, name: 'בדיקה סופית' },
  { number: 8, name: 'עלייה לאוויר' },
] as const

export const STAGE_NAME_MAP: Record<number, string> = Object.fromEntries(
  PROJECT_STAGES.map((stage) => [stage.number, stage.name])
)

export function getStageName(stage: number): string {
  return STAGE_NAME_MAP[stage] ?? `שלב ${stage}`
}

export function resolveStageResponsibleWorker(project: Pick<Project, 'pm_name' | 'designer_name' | 'developer_name'>, stage: number): string | null {
  if (stage === 2 || stage === 6) {
    return project.designer_name?.trim() || null
  }

  if (stage === 3 || stage === 4 || stage === 5) {
    return project.developer_name?.trim() || project.pm_name?.trim() || null
  }

  return project.pm_name?.trim() || null
}
