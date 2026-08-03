'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createAdminClient() as any

export type FigmaPageType =
  | 'homepage_desktop'
  | 'homepage_mobile'
  | 'collection'
  | 'product'
  | 'other'

export interface FigmaBlock {
  figma_node_id: string
  figma_name: string  // original name from Figma (read-only)
  label: string       // user-editable label used for Shopify section matching
}

export interface FigmaPage {
  figma_node_id: string
  figma_name: string
  type: FigmaPageType
  notes: string
  blocks?: FigmaBlock[]
}

export interface FigmaSettings {
  logo_url?: string
  header_logo_position?: string
  footer_settings?: Record<string, string>  // settingId → selected value
}

export interface FigmaDesign {
  id: string
  project_id: string
  figma_url: string | null
  sections: string[]
  notes: string | null
  pages: FigmaPage[]
  settings: FigmaSettings
  updated_at: string
}

export async function getFigmaDesign(projectId: string): Promise<FigmaDesign | null> {
  // Server Actions run even when a layout redirect() would have blocked the
  // page render, so every action needs its own authorization gate.
  if (await requireAdmin()) return null

  const { data } = await db()
    .from('figma_designs')
    .select('*')
    .eq('project_id', projectId)
    .maybeSingle()
  if (!data) return null
  return {
    ...data,
    pages: Array.isArray(data.pages) ? (data.pages as FigmaPage[]) : [],
    settings: (data.settings && typeof data.settings === 'object') ? data.settings as FigmaSettings : {},
  } as FigmaDesign
}

export async function saveFigmaDesign(
  projectId: string,
  figmaUrl: string,
  sections: string[],
  notes: string,
  pages: FigmaPage[],
  settings: FigmaSettings = {}
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError

  const { data: existing } = await db()
    .from('figma_designs')
    .select('id')
    .eq('project_id', projectId)
    .maybeSingle()

  const payload = {
    project_id: projectId,
    figma_url: figmaUrl.trim() || null,
    sections: sections.filter((s) => s.trim()),
    notes: notes.trim() || null,
    pages,
    settings,
    updated_at: new Date().toISOString(),
  }

  if (existing) {
    const { error } = await db().from('figma_designs').update(payload).eq('project_id', projectId)
    if (error) return { error: error.message }
  } else {
    const { error } = await db().from('figma_designs').insert(payload)
    if (error) return { error: error.message }
  }

  revalidatePath(`/admin/figma/${projectId}`)
  return {}
}

export async function getAllFigmaDesigns(): Promise<(FigmaDesign & { project_name: string })[]> {
  if (await requireAdmin()) return []

  const { data } = await db()
    .from('figma_designs')
    .select('*, projects(name)')
    .order('updated_at', { ascending: false })
  if (!data) return []
  return data.map((r: FigmaDesign & { projects: { name: string } }) => ({
    ...r,
    pages: Array.isArray(r.pages) ? r.pages : [],
    project_name: (r.projects as unknown as { name: string })?.name ?? '',
  }))
}
