import { createAdminClient } from '@/lib/supabase/admin'
import { getFigmaDesign } from '@/app/actions/figma'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { FigmaClient } from './FigmaClient'
import type { Project } from '@/types/database'

export default async function FigmaProjectPage({
  params,
}: {
  params: { projectId: string }
}) {
  const admin = createAdminClient()
  const { data: projectRaw } = await admin
    .from('projects')
    .select('id, name, client_name')
    .eq('id', params.projectId)
    .maybeSingle()

  const project = projectRaw as Pick<Project, 'id' | 'name' | 'client_name'> | null
  if (!project) notFound()

  const design = await getFigmaDesign(params.projectId)

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/figma" className="text-sm text-gray-500 hover:text-gray-700 mb-3 inline-block">
          ← חזרה לרשימה
        </Link>
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{project.client_name} — עיצוב Figma</p>
          </div>
        </div>
      </div>

      <FigmaClient
        projectId={params.projectId}
        projectName={project.name}
        savedFigmaUrl={design?.figma_url ?? null}
      />
    </div>
  )
}
