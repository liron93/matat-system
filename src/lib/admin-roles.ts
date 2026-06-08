export type AdminRole = 'developer' | 'team_lead' | 'pm' | 'super_admin'

export const ROLE_LABEL: Record<AdminRole, string> = {
  developer: 'מפתח',
  team_lead: 'ראש צוות',
  pm: 'מנהל פרויקט',
  super_admin: 'סופר אדמין',
}
